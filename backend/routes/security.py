"""
Security Routes
Handles authentication, 2FA, sessions, and security admin functions
"""
from fastapi import APIRouter, HTTPException, Request, Depends, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional, List
from datetime import datetime, timezone, timedelta
import logging
import re
from bson import ObjectId

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/security", tags=["Security"])

# Database reference - set by server.py
db = None
security_service = None

def set_db(database):
    global db
    db = database

def set_security_service(service):
    global security_service
    security_service = service


# ==================== PYDANTIC MODELS ====================

class UserRegistration(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=12)
    name: str
    role: str = "rep"
    pin: str = Field(..., min_length=4, max_length=4)
    
    @field_validator('password')
    @classmethod
    def validate_password(cls, v):
        if len(v) < 12:
            raise ValueError('Password must be at least 12 characters')
        if not re.search(r'[A-Z]', v):
            raise ValueError('Password must contain uppercase letter')
        if not re.search(r'[a-z]', v):
            raise ValueError('Password must contain lowercase letter')
        if not re.search(r'\d', v):
            raise ValueError('Password must contain a number')
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', v):
            raise ValueError('Password must contain a special character')
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class PinLogin(BaseModel):
    user_id: str
    pin: str


class TwoFactorSetup(BaseModel):
    user_id: str


class TwoFactorVerify(BaseModel):
    user_id: str
    code: str


class PasswordChange(BaseModel):
    user_id: str
    current_password: str
    new_password: str = Field(..., min_length=12)


class UserDeactivation(BaseModel):
    user_id: str
    reassign_to_id: Optional[str] = None
    reason: str


class RoleChange(BaseModel):
    user_id: str
    new_role: str


class AuditLogQuery(BaseModel):
    action: Optional[str] = None
    user_id: Optional[str] = None
    record_type: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    limit: int = 100
    skip: int = 0


# ==================== HELPER FUNCTIONS ====================

def get_client_ip(request: Request) -> str:
    """Get client IP from request"""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def get_current_user(authorization: str = Header(None)) -> dict:
    """Dependency to get current authenticated user"""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    token = authorization.replace("Bearer ", "")
    payload = await security_service.validate_session(token)
    
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    
    return payload


async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Dependency to require admin role"""
    if current_user.get("role") not in ["admin", "owner"]:
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


# ==================== AUTHENTICATION ENDPOINTS ====================

@router.post("/register")
async def register_user(data: UserRegistration, request: Request):
    """Register a new user with email/password"""
    ip = get_client_ip(request)
    
    # Check if email exists
    existing = await db.users.find_one({"email": data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    password_hash = security_service.hash_password(data.password)
    pin_hash = security_service.hash_password(data.pin)
    
    # Create user
    user_id = str(ObjectId())
    user = {
        "id": user_id,
        "email": data.email.lower(),
        "password_hash": password_hash,
        "pin_hash": pin_hash,
        "name": data.name,
        "role": data.role,
        "is_active": True,
        "requires_2fa": data.role == "admin",
        "totp_enabled": False,
        "totp_secret": None,
        "failed_login_attempts": 0,
        "locked_until": None,
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.users.insert_one(user)
    
    # Also create rep record for compatibility
    rep = {
        "id": user_id,
        "name": data.name,
        "email": data.email.lower(),
        "role": data.role,
        "pin_hash": pin_hash,
        "is_active": True
    }
    await db.reps.insert_one(rep)
    
    # Audit log
    await security_service.log_audit(
        action="user_registered",
        user_id=user_id,
        ip_address=ip,
        details={"email": data.email, "role": data.role}
    )
    
    return {
        "success": True,
        "user_id": user_id,
        "message": "User registered successfully"
    }


@router.post("/login")
async def login(data: UserLogin, request: Request):
    """Login with email and password"""
    ip = get_client_ip(request)
    user_agent = request.headers.get("user-agent", "")
    email = data.email.lower()
    
    # Check rate limit
    allowed, message = await security_service.check_rate_limit(email, ip)
    if not allowed:
        await security_service.log_audit(
            action="login_blocked",
            user_id=email,
            ip_address=ip,
            details={"reason": message}
        )
        raise HTTPException(status_code=429, detail=message)
    
    # Find user
    user = await db.users.find_one({"email": email})
    if not user:
        await security_service.record_login_attempt(email, ip, False, user_agent)
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Check if account is locked
    if user.get("locked_until") and user["locked_until"] > datetime.now(timezone.utc):
        raise HTTPException(status_code=403, detail="Account is locked. Contact administrator.")
    
    # Check if active
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated")
    
    # Verify password
    if not security_service.verify_password(data.password, user.get("password_hash", "")):
        await security_service.record_login_attempt(email, ip, False, user_agent)
        
        # Increment failed attempts
        failed = user.get("failed_login_attempts", 0) + 1
        update = {"failed_login_attempts": failed}
        
        if failed >= 10:
            update["locked_until"] = datetime.now(timezone.utc) + timedelta(days=365)  # Locked until admin unlocks
        
        await db.users.update_one({"_id": user["_id"]}, {"$set": update})
        
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Check if 2FA is required
    if user.get("totp_enabled") or user.get("requires_2fa"):
        # Return partial auth requiring 2FA
        return {
            "success": True,
            "requires_2fa": True,
            "user_id": user["id"],
            "message": "2FA verification required"
        }
    
    # Reset failed attempts
    await db.users.update_one({"_id": user["_id"]}, {"$set": {"failed_login_attempts": 0}})
    
    # Create session
    token = await security_service.create_session(user["id"], user["role"], ip, user_agent)
    
    # Record successful login
    await security_service.record_login_attempt(email, ip, True, user_agent)
    await security_service.log_audit(
        action="login_success",
        user_id=user["id"],
        ip_address=ip,
        details={"method": "email_password"}
    )
    
    return {
        "success": True,
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    }


@router.post("/login/pin")
async def login_with_pin(data: PinLogin, request: Request):
    """Login with PIN (for quick access after initial auth)"""
    ip = get_client_ip(request)
    user_agent = request.headers.get("user-agent", "")
    
    # Find user (check both users and reps collections)
    user = await db.users.find_one({"id": data.user_id})
    if not user:
        # Try reps collection
        rep = await db.reps.find_one({"id": data.user_id})
        if rep:
            user = {
                "id": rep["id"],
                "name": rep["name"],
                "role": rep.get("role", "rep"),
                "pin_hash": rep.get("pin_hash"),
                "is_active": rep.get("is_active", True)
            }
    
    if not user:
        await security_service.record_login_attempt(data.user_id, ip, False, user_agent)
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Check if active
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated")
    
    # Verify PIN
    pin_hash = user.get("pin_hash")
    if pin_hash:
        if not security_service.verify_password(data.pin, pin_hash):
            await security_service.record_login_attempt(data.user_id, ip, False, user_agent)
            raise HTTPException(status_code=401, detail="Invalid PIN")
    else:
        # Legacy PIN check (unhashed)
        rep = await db.reps.find_one({"id": data.user_id})
        if rep and rep.get("pin") != data.pin:
            await security_service.record_login_attempt(data.user_id, ip, False, user_agent)
            raise HTTPException(status_code=401, detail="Invalid PIN")
    
    # Create session
    token = await security_service.create_session(user["id"], user.get("role", "rep"), ip, user_agent)
    
    await security_service.record_login_attempt(data.user_id, ip, True, user_agent)
    await security_service.log_audit(
        action="login_success",
        user_id=user["id"],
        ip_address=ip,
        details={"method": "pin"}
    )
    
    return {
        "success": True,
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "role": user.get("role", "rep")
        }
    }


@router.post("/logout")
async def logout(request: Request, current_user: dict = Depends(get_current_user)):
    """Logout and revoke current session"""
    ip = get_client_ip(request)
    
    session_id = current_user.get("session_id")
    if session_id:
        await security_service.revoke_session(session_id, "user_logout")
    
    await security_service.log_audit(
        action="logout",
        user_id=current_user.get("sub"),
        ip_address=ip
    )
    
    return {"success": True, "message": "Logged out successfully"}


@router.post("/logout/all")
async def logout_all_sessions(request: Request, current_user: dict = Depends(get_current_user)):
    """Logout from all sessions"""
    ip = get_client_ip(request)
    user_id = current_user.get("sub")
    
    await security_service.revoke_all_user_sessions(user_id, "user_logout_all")
    
    await security_service.log_audit(
        action="logout_all_sessions",
        user_id=user_id,
        ip_address=ip
    )
    
    return {"success": True, "message": "All sessions revoked"}


# ==================== 2FA ENDPOINTS ====================

@router.post("/2fa/setup")
async def setup_2fa(data: TwoFactorSetup, request: Request):
    """Initialize 2FA setup - returns QR code"""
    ip = get_client_ip(request)
    
    user = await db.users.find_one({"id": data.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Generate TOTP secret
    secret = security_service.generate_totp_secret()
    
    # Store secret (not yet verified)
    await db.users.update_one(
        {"id": data.user_id},
        {"$set": {"totp_secret_pending": secret}}
    )
    
    # Generate QR code
    qr_base64 = security_service.generate_totp_qr(secret, user.get("email", user["name"]))
    
    await security_service.log_audit(
        action="2fa_setup_initiated",
        user_id=data.user_id,
        ip_address=ip
    )
    
    return {
        "success": True,
        "qr_code": f"data:image/png;base64,{qr_base64}",
        "secret": secret,  # For manual entry
        "message": "Scan QR code with authenticator app, then verify"
    }


@router.post("/2fa/verify")
async def verify_2fa(data: TwoFactorVerify, request: Request):
    """Verify 2FA code and complete setup or login"""
    ip = get_client_ip(request)
    user_agent = request.headers.get("user-agent", "")
    
    user = await db.users.find_one({"id": data.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get secret (pending or active)
    secret = user.get("totp_secret_pending") or user.get("totp_secret")
    if not secret:
        raise HTTPException(status_code=400, detail="2FA not set up")
    
    # Verify code
    if not security_service.verify_totp(secret, data.code):
        raise HTTPException(status_code=401, detail="Invalid 2FA code")
    
    # If this is setup verification, activate 2FA
    if user.get("totp_secret_pending"):
        await db.users.update_one(
            {"id": data.user_id},
            {
                "$set": {"totp_secret": secret, "totp_enabled": True},
                "$unset": {"totp_secret_pending": ""}
            }
        )
        
        await security_service.log_audit(
            action="2fa_enabled",
            user_id=data.user_id,
            ip_address=ip
        )
        
        return {"success": True, "message": "2FA enabled successfully"}
    
    # This is login verification - create session
    token = await security_service.create_session(user["id"], user["role"], ip, user_agent)
    
    await security_service.record_login_attempt(user.get("email", data.user_id), ip, True, user_agent)
    await security_service.log_audit(
        action="login_success",
        user_id=user["id"],
        ip_address=ip,
        details={"method": "email_password_2fa"}
    )
    
    return {
        "success": True,
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user.get("email"),
            "role": user["role"]
        }
    }


@router.post("/2fa/disable")
async def disable_2fa(data: TwoFactorVerify, request: Request, current_user: dict = Depends(get_current_user)):
    """Disable 2FA (requires current 2FA code)"""
    ip = get_client_ip(request)
    
    user = await db.users.find_one({"id": data.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check permission (user can disable own, admin can disable any)
    if current_user.get("sub") != data.user_id and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Permission denied")
    
    # If admin disabling requires 2FA, prevent disable
    if user.get("requires_2fa") and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="2FA is required for this account")
    
    # Verify current code
    secret = user.get("totp_secret")
    if secret and not security_service.verify_totp(secret, data.code):
        raise HTTPException(status_code=401, detail="Invalid 2FA code")
    
    await db.users.update_one(
        {"id": data.user_id},
        {"$set": {"totp_enabled": False}, "$unset": {"totp_secret": ""}}
    )
    
    await security_service.log_audit(
        action="2fa_disabled",
        user_id=data.user_id,
        ip_address=ip,
        details={"disabled_by": current_user.get("sub")}
    )
    
    return {"success": True, "message": "2FA disabled"}


# ==================== PASSWORD MANAGEMENT ====================

@router.post("/password/change")
async def change_password(data: PasswordChange, request: Request, current_user: dict = Depends(get_current_user)):
    """Change user password"""
    ip = get_client_ip(request)
    
    # Check permission
    if current_user.get("sub") != data.user_id and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Permission denied")
    
    user = await db.users.find_one({"id": data.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Verify current password (unless admin)
    if current_user.get("sub") == data.user_id:
        if not security_service.verify_password(data.current_password, user.get("password_hash", "")):
            raise HTTPException(status_code=401, detail="Current password is incorrect")
    
    # Validate new password
    valid, msg = security_service.validate_password_strength(data.new_password)
    if not valid:
        raise HTTPException(status_code=400, detail=msg)
    
    # Hash and update
    new_hash = security_service.hash_password(data.new_password)
    await db.users.update_one(
        {"id": data.user_id},
        {"$set": {"password_hash": new_hash, "updated_at": datetime.now(timezone.utc)}}
    )
    
    # Revoke all sessions for security
    await security_service.revoke_all_user_sessions(data.user_id, "password_changed")
    
    await security_service.log_audit(
        action="password_changed",
        user_id=data.user_id,
        ip_address=ip,
        details={"changed_by": current_user.get("sub")}
    )
    
    return {"success": True, "message": "Password changed. Please log in again."}


# ==================== USER MANAGEMENT (ADMIN) ====================

@router.get("/users")
async def list_users(request: Request, current_user: dict = Depends(require_admin)):
    """List all users (admin only)"""
    users = await db.users.find({}, {"_id": 0, "password_hash": 0, "pin_hash": 0, "totp_secret": 0}).to_list(length=1000)
    return {"users": users}


@router.post("/users/deactivate")
async def deactivate_user(data: UserDeactivation, request: Request, current_user: dict = Depends(require_admin)):
    """Deactivate a user account (offboarding)"""
    ip = get_client_ip(request)
    admin_id = current_user.get("sub")
    
    user = await db.users.find_one({"id": data.user_id})
    if not user:
        # Try reps collection
        user = await db.reps.find_one({"id": data.user_id})
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Immediately revoke all sessions
    await security_service.revoke_all_user_sessions(data.user_id, "account_deactivated")
    
    # Deactivate in both collections
    await db.users.update_one(
        {"id": data.user_id},
        {"$set": {
            "is_active": False,
            "deactivated_at": datetime.now(timezone.utc),
            "deactivated_by": admin_id,
            "deactivation_reason": data.reason
        }}
    )
    
    await db.reps.update_one(
        {"id": data.user_id},
        {"$set": {
            "is_active": False,
            "deactivated_at": datetime.now(timezone.utc),
            "deactivated_by": admin_id
        }}
    )
    
    # Reassign leads if specified
    if data.reassign_to_id:
        # Reassign contacts
        result = await db.contacts.update_many(
            {"assigned_to": data.user_id},
            {"$set": {
                "assigned_to": data.reassign_to_id,
                "reassigned_at": datetime.now(timezone.utc),
                "reassigned_reason": f"User offboarded: {data.reason}"
            }}
        )
        
        # Reassign carousel leads
        await db.carousel_assignments.update_many(
            {"assigned_to_id": data.user_id},
            {"$set": {"assigned_to_id": data.reassign_to_id}}
        )
        
        await security_service.log_audit(
            action="leads_reassigned",
            user_id=admin_id,
            ip_address=ip,
            details={
                "from_user": data.user_id,
                "to_user": data.reassign_to_id,
                "count": result.modified_count,
                "reason": "offboarding"
            }
        )
    
    await security_service.log_audit(
        action="user_deactivated",
        user_id=admin_id,
        ip_address=ip,
        record_type="user",
        record_id=data.user_id,
        details={"reason": data.reason, "reassign_to": data.reassign_to_id}
    )
    
    return {"success": True, "message": "User deactivated"}


@router.post("/users/reactivate")
async def reactivate_user(user_id: str, request: Request, current_user: dict = Depends(require_admin)):
    """Reactivate a deactivated user"""
    ip = get_client_ip(request)
    admin_id = current_user.get("sub")
    
    await db.users.update_one(
        {"id": user_id},
        {
            "$set": {
                "is_active": True,
                "reactivated_at": datetime.now(timezone.utc),
                "reactivated_by": admin_id,
                "failed_login_attempts": 0,
                "locked_until": None
            }
        }
    )
    
    await db.reps.update_one(
        {"id": user_id},
        {"$set": {"is_active": True}}
    )
    
    await security_service.log_audit(
        action="user_reactivated",
        user_id=admin_id,
        ip_address=ip,
        record_type="user",
        record_id=user_id
    )
    
    return {"success": True, "message": "User reactivated"}


@router.post("/users/unlock")
async def unlock_user(user_id: str, request: Request, current_user: dict = Depends(require_admin)):
    """Unlock a locked user account"""
    ip = get_client_ip(request)
    
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"failed_login_attempts": 0, "locked_until": None}}
    )
    
    await security_service.log_audit(
        action="user_unlocked",
        user_id=current_user.get("sub"),
        ip_address=ip,
        record_type="user",
        record_id=user_id
    )
    
    return {"success": True, "message": "User account unlocked"}


@router.post("/users/role")
async def change_user_role(data: RoleChange, request: Request, current_user: dict = Depends(require_admin)):
    """Change a user's role"""
    ip = get_client_ip(request)
    
    valid_roles = ["admin", "sales_manager", "rep", "crew_lead"]
    if data.new_role not in valid_roles:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of: {valid_roles}")
    
    old_user = await db.users.find_one({"id": data.user_id})
    old_role = old_user.get("role") if old_user else "unknown"
    
    # Update requires_2fa for admin role
    requires_2fa = data.new_role == "admin"
    
    await db.users.update_one(
        {"id": data.user_id},
        {"$set": {"role": data.new_role, "requires_2fa": requires_2fa, "updated_at": datetime.now(timezone.utc)}}
    )
    
    await db.reps.update_one(
        {"id": data.user_id},
        {"$set": {"role": data.new_role}}
    )
    
    await security_service.log_audit(
        action="role_changed",
        user_id=current_user.get("sub"),
        ip_address=ip,
        record_type="user",
        record_id=data.user_id,
        details={"old_role": old_role, "new_role": data.new_role}
    )
    
    return {"success": True, "message": f"Role changed to {data.new_role}"}


# ==================== AUDIT LOGS ====================

@router.get("/audit-logs")
async def get_audit_logs(
    action: Optional[str] = None,
    user_id: Optional[str] = None,
    record_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    limit: int = 100,
    skip: int = 0,
    request: Request = None,
    current_user: dict = Depends(require_admin)
):
    """Get audit logs (admin only)"""
    query = {}
    
    if action:
        query["action"] = action
    if user_id:
        query["user_id"] = user_id
    if record_type:
        query["record_type"] = record_type
    if start_date:
        query["timestamp"] = {"$gte": datetime.fromisoformat(start_date)}
    if end_date:
        if "timestamp" not in query:
            query["timestamp"] = {}
        query["timestamp"]["$lte"] = datetime.fromisoformat(end_date)
    
    logs = await security_service.get_audit_logs(query, limit, skip)
    total = await db.audit_logs.count_documents(query)
    
    return {
        "logs": logs,
        "total": total,
        "limit": limit,
        "skip": skip
    }


@router.get("/sessions")
async def get_active_sessions(
    user_id: Optional[str] = None,
    request: Request = None,
    current_user: dict = Depends(require_admin)
):
    """Get active sessions (admin only)"""
    query = {"is_active": True}
    if user_id:
        query["user_id"] = user_id
    
    sessions = await db.sessions.find(query, {"_id": 0}).sort("last_activity", -1).to_list(length=1000)
    return {"sessions": sessions}


@router.delete("/sessions/{session_id}")
async def revoke_session_admin(session_id: str, request: Request, current_user: dict = Depends(require_admin)):
    """Revoke a specific session (admin only)"""
    ip = get_client_ip(request)
    
    await security_service.revoke_session(session_id, "admin_revoked")
    
    await security_service.log_audit(
        action="session_revoked",
        user_id=current_user.get("sub"),
        ip_address=ip,
        details={"session_id": session_id}
    )
    
    return {"success": True, "message": "Session revoked"}


# ==================== LOGIN ATTEMPTS ====================

@router.get("/login-attempts")
async def get_login_attempts(
    identifier: Optional[str] = None,
    success: Optional[bool] = None,
    limit: int = 100,
    request: Request = None,
    current_user: dict = Depends(require_admin)
):
    """Get login attempts (admin only)"""
    query = {}
    if identifier:
        query["identifier"] = identifier
    if success is not None:
        query["success"] = success
    
    attempts = await db.login_attempts.find(query, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(length=limit)
    return {"attempts": attempts}
