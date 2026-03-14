"""
Security Service Module
Handles authentication, encryption, session management, and audit logging
"""
import bcrypt
import pyotp
import qrcode
import secrets
import hashlib
import base64
import io
import os
import re
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List, Tuple
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from jose import jwt, JWTError
import logging
import uuid
from functools import wraps
from fastapi import HTTPException, Request, status
from motor.motor_asyncio import AsyncIOMotorDatabase

logger = logging.getLogger(__name__)

# Environment variables for security
JWT_SECRET = os.environ.get("JWT_SECRET", secrets.token_urlsafe(32))
JWT_ALGORITHM = "HS256"
SESSION_EXPIRE_MINUTES = 30
MAX_CONCURRENT_SESSIONS = 2
ENCRYPTION_KEY = os.environ.get("ENCRYPTION_KEY", Fernet.generate_key().decode())

# Rate limiting configuration
MAX_FAILED_ATTEMPTS_LOCKOUT = 5
MAX_FAILED_ATTEMPTS_ACCOUNT_LOCK = 10
LOCKOUT_DURATION_MINUTES = 15

# Document link expiration
DOCUMENT_LINK_EXPIRY_DAYS = 14

# File upload config
ALLOWED_FILE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.pdf', '.doc', '.docx', '.xlsx', '.xls'}
MAX_FILE_SIZE_MB = 25
MAGIC_BYTES = {
    b'\xff\xd8\xff': 'image/jpeg',
    b'\x89PNG\r\n\x1a\n': 'image/png',
    b'%PDF': 'application/pdf',
    b'PK\x03\x04': 'application/vnd.openxmlformats',  # docx, xlsx
    b'\xd0\xcf\x11\xe0': 'application/msword',  # doc, xls
}

# Initialize Fernet cipher for field encryption
try:
    _cipher = Fernet(ENCRYPTION_KEY.encode() if isinstance(ENCRYPTION_KEY, str) else ENCRYPTION_KEY)
except Exception:
    # Generate a new key if invalid
    ENCRYPTION_KEY = Fernet.generate_key()
    _cipher = Fernet(ENCRYPTION_KEY)


class SecurityService:
    """Main security service class"""
    
    def __init__(self, db: AsyncIOMotorDatabase = None):
        self.db = db
    
    def set_db(self, db: AsyncIOMotorDatabase):
        self.db = db
    
    # ==================== PASSWORD HASHING ====================
    
    @staticmethod
    def hash_password(password: str) -> str:
        """Hash password using bcrypt"""
        salt = bcrypt.gensalt(rounds=12)
        hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
        return hashed.decode('utf-8')
    
    @staticmethod
    def verify_password(password: str, hashed: str) -> bool:
        """Verify password against bcrypt hash"""
        try:
            return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
        except Exception:
            return False
    
    @staticmethod
    def validate_password_strength(password: str) -> Tuple[bool, str]:
        """
        Validate password meets requirements:
        - At least 12 characters
        - Contains uppercase, lowercase, number, special char
        """
        if len(password) < 12:
            return False, "Password must be at least 12 characters"
        if not re.search(r'[A-Z]', password):
            return False, "Password must contain an uppercase letter"
        if not re.search(r'[a-z]', password):
            return False, "Password must contain a lowercase letter"
        if not re.search(r'\d', password):
            return False, "Password must contain a number"
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
            return False, "Password must contain a special character"
        return True, "Password meets requirements"
    
    # ==================== 2FA / TOTP ====================
    
    @staticmethod
    def generate_totp_secret() -> str:
        """Generate a new TOTP secret"""
        return pyotp.random_base32()
    
    @staticmethod
    def get_totp_uri(secret: str, email: str, issuer: str = "Firestone Roofing CRM") -> str:
        """Get TOTP provisioning URI for QR code"""
        totp = pyotp.TOTP(secret)
        return totp.provisioning_uri(name=email, issuer_name=issuer)
    
    @staticmethod
    def generate_totp_qr(secret: str, email: str) -> str:
        """Generate QR code for TOTP setup, returns base64 image"""
        uri = SecurityService.get_totp_uri(secret, email)
        qr = qrcode.QRCode(version=1, box_size=10, border=5)
        qr.add_data(uri)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        
        buffer = io.BytesIO()
        img.save(buffer, format='PNG')
        buffer.seek(0)
        return base64.b64encode(buffer.getvalue()).decode('utf-8')
    
    @staticmethod
    def verify_totp(secret: str, code: str) -> bool:
        """Verify TOTP code"""
        try:
            totp = pyotp.TOTP(secret)
            return totp.verify(code, valid_window=1)
        except Exception:
            return False
    
    # ==================== JWT SESSION TOKENS ====================
    
    @staticmethod
    def create_session_token(user_id: str, role: str, session_id: str = None) -> str:
        """Create JWT session token"""
        session_id = session_id or str(uuid.uuid4())
        expire = datetime.now(timezone.utc) + timedelta(minutes=SESSION_EXPIRE_MINUTES)
        
        payload = {
            "sub": user_id,
            "role": role,
            "session_id": session_id,
            "exp": expire,
            "iat": datetime.now(timezone.utc),
            "type": "session"
        }
        
        return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    
    @staticmethod
    def decode_session_token(token: str) -> Optional[Dict]:
        """Decode and validate JWT token"""
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
            return payload
        except JWTError as e:
            logger.warning(f"JWT decode error: {e}")
            return None
    
    # ==================== FIELD ENCRYPTION ====================
    
    @staticmethod
    def encrypt_field(value: str) -> str:
        """Encrypt sensitive field value"""
        if not value:
            return value
        try:
            encrypted = _cipher.encrypt(value.encode('utf-8'))
            return encrypted.decode('utf-8')
        except Exception as e:
            logger.error(f"Encryption error: {e}")
            return value
    
    @staticmethod
    def decrypt_field(encrypted_value: str) -> str:
        """Decrypt sensitive field value"""
        if not encrypted_value:
            return encrypted_value
        try:
            decrypted = _cipher.decrypt(encrypted_value.encode('utf-8'))
            return decrypted.decode('utf-8')
        except Exception as e:
            logger.error(f"Decryption error: {e}")
            return encrypted_value
    
    # ==================== SECURE DOCUMENT LINKS ====================
    
    @staticmethod
    def generate_document_token() -> str:
        """Generate secure UUID v4 token for document access"""
        return str(uuid.uuid4())
    
    @staticmethod
    def create_document_link(document_id: str, expires_days: int = DOCUMENT_LINK_EXPIRY_DAYS) -> Dict:
        """Create secure document access link"""
        token = SecurityService.generate_document_token()
        expires_at = datetime.now(timezone.utc) + timedelta(days=expires_days)
        
        return {
            "token": token,
            "document_id": document_id,
            "expires_at": expires_at.isoformat(),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
    
    # ==================== FILE UPLOAD VALIDATION ====================
    
    @staticmethod
    def validate_file_upload(filename: str, content: bytes) -> Tuple[bool, str]:
        """
        Validate file upload:
        - Check extension whitelist
        - Validate magic bytes
        - Check file size
        """
        # Check extension
        ext = os.path.splitext(filename.lower())[1]
        if ext not in ALLOWED_FILE_EXTENSIONS:
            return False, f"File type {ext} not allowed"
        
        # Check file size
        size_mb = len(content) / (1024 * 1024)
        if size_mb > MAX_FILE_SIZE_MB:
            return False, f"File size {size_mb:.1f}MB exceeds {MAX_FILE_SIZE_MB}MB limit"
        
        # Check magic bytes
        valid_magic = False
        for magic, mime in MAGIC_BYTES.items():
            if content.startswith(magic):
                valid_magic = True
                break
        
        if not valid_magic:
            return False, "Invalid file format (magic bytes check failed)"
        
        return True, "File validated"
    
    @staticmethod
    def generate_safe_filename(original_filename: str) -> str:
        """Generate safe filename with UUID prefix"""
        ext = os.path.splitext(original_filename.lower())[1]
        safe_name = f"{uuid.uuid4()}{ext}"
        return safe_name
    
    # ==================== INPUT SANITIZATION ====================
    
    @staticmethod
    def sanitize_input(value: str) -> str:
        """Sanitize input to prevent XSS"""
        if not value:
            return value
        
        # Remove potentially dangerous characters
        dangerous_chars = ['<', '>', '"', "'", '&', '\\', '\x00']
        for char in dangerous_chars:
            value = value.replace(char, '')
        
        # Remove script tags and event handlers
        value = re.sub(r'<script[^>]*>.*?</script>', '', value, flags=re.IGNORECASE | re.DOTALL)
        value = re.sub(r'on\w+\s*=', '', value, flags=re.IGNORECASE)
        
        return value.strip()
    
    # ==================== RATE LIMITING ====================
    
    async def check_rate_limit(self, identifier: str, ip_address: str) -> Tuple[bool, str]:
        """
        Check if login is rate limited
        Returns (allowed, message)
        """
        if self.db is None:
            return True, "OK"
        
        # Get recent failed attempts
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=LOCKOUT_DURATION_MINUTES)
        
        failed_attempts = await self.db.login_attempts.count_documents({
            "$or": [
                {"identifier": identifier},
                {"ip_address": ip_address}
            ],
            "success": False,
            "timestamp": {"$gte": cutoff}
        })
        
        if failed_attempts >= MAX_FAILED_ATTEMPTS_ACCOUNT_LOCK:
            return False, "Account locked due to too many failed attempts. Contact admin."
        
        if failed_attempts >= MAX_FAILED_ATTEMPTS_LOCKOUT:
            return False, f"Too many failed attempts. Try again in {LOCKOUT_DURATION_MINUTES} minutes."
        
        return True, "OK"
    
    async def record_login_attempt(self, identifier: str, ip_address: str, success: bool, user_agent: str = None):
        """Record login attempt for audit and rate limiting"""
        if self.db is None:
            return
        
        await self.db.login_attempts.insert_one({
            "identifier": identifier,
            "ip_address": ip_address,
            "success": success,
            "user_agent": user_agent,
            "timestamp": datetime.now(timezone.utc)
        })
    
    # ==================== SESSION MANAGEMENT ====================
    
    async def create_session(self, user_id: str, role: str, ip_address: str, user_agent: str = None) -> str:
        """Create a new session, enforcing max concurrent sessions"""
        if self.db is None:
            return SecurityService.create_session_token(user_id, role)
        
        session_id = str(uuid.uuid4())
        
        # Count existing sessions
        active_sessions = await self.db.sessions.count_documents({
            "user_id": user_id,
            "is_active": True,
            "expires_at": {"$gt": datetime.now(timezone.utc)}
        })
        
        # If at max, revoke oldest session
        if active_sessions >= MAX_CONCURRENT_SESSIONS:
            oldest = await self.db.sessions.find_one(
                {"user_id": user_id, "is_active": True},
                sort=[("created_at", 1)]
            )
            if oldest:
                await self.db.sessions.update_one(
                    {"_id": oldest["_id"]},
                    {"$set": {"is_active": False, "revoked_at": datetime.now(timezone.utc), "revoke_reason": "max_sessions"}}
                )
        
        # Create new session
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=SESSION_EXPIRE_MINUTES)
        
        await self.db.sessions.insert_one({
            "session_id": session_id,
            "user_id": user_id,
            "role": role,
            "ip_address": ip_address,
            "user_agent": user_agent,
            "is_active": True,
            "created_at": datetime.now(timezone.utc),
            "last_activity": datetime.now(timezone.utc),
            "expires_at": expires_at
        })
        
        return SecurityService.create_session_token(user_id, role, session_id)
    
    async def validate_session(self, token: str) -> Optional[Dict]:
        """Validate session token and update last activity"""
        payload = SecurityService.decode_session_token(token)
        if not payload:
            return None
        
        if self.db is None:
            return payload
        
        session = await self.db.sessions.find_one({
            "session_id": payload.get("session_id"),
            "is_active": True
        })
        
        if not session:
            return None
        
        # Check expiry
        if session.get("expires_at") and session["expires_at"] < datetime.now(timezone.utc):
            await self.revoke_session(payload.get("session_id"), "expired")
            return None
        
        # Update last activity and extend expiry
        new_expires = datetime.now(timezone.utc) + timedelta(minutes=SESSION_EXPIRE_MINUTES)
        await self.db.sessions.update_one(
            {"session_id": payload.get("session_id")},
            {"$set": {"last_activity": datetime.now(timezone.utc), "expires_at": new_expires}}
        )
        
        return payload
    
    async def revoke_session(self, session_id: str, reason: str = "logout"):
        """Revoke a specific session"""
        if self.db is None:
            return
        
        await self.db.sessions.update_one(
            {"session_id": session_id},
            {"$set": {"is_active": False, "revoked_at": datetime.now(timezone.utc), "revoke_reason": reason}}
        )
    
    async def revoke_all_user_sessions(self, user_id: str, reason: str = "logout_all"):
        """Revoke all sessions for a user"""
        if self.db is None:
            return
        
        await self.db.sessions.update_many(
            {"user_id": user_id, "is_active": True},
            {"$set": {"is_active": False, "revoked_at": datetime.now(timezone.utc), "revoke_reason": reason}}
        )
    
    # ==================== AUDIT LOGGING ====================
    
    async def log_audit(self, action: str, user_id: str, details: Dict = None, 
                        ip_address: str = None, record_type: str = None, record_id: str = None):
        """
        Log audit event
        Actions: login, logout, create, update, delete, view, export, role_change, 
                 lead_reassign, status_change, document_view, etc.
        """
        if self.db is None:
            logger.info(f"AUDIT: {action} by {user_id} - {details}")
            return
        
        audit_entry = {
            "timestamp": datetime.now(timezone.utc),
            "action": action,
            "user_id": user_id,
            "ip_address": ip_address,
            "record_type": record_type,
            "record_id": record_id,
            "details": details or {},
            "created_at": datetime.now(timezone.utc)
        }
        
        # Insert into append-only audit log collection
        await self.db.audit_logs.insert_one(audit_entry)
    
    async def get_audit_logs(self, filters: Dict = None, limit: int = 100, skip: int = 0) -> List[Dict]:
        """Retrieve audit logs with filtering"""
        if self.db is None:
            return []
        
        query = filters or {}
        cursor = self.db.audit_logs.find(query, {"_id": 0}).sort("timestamp", -1).skip(skip).limit(limit)
        return await cursor.to_list(length=limit)


# Role definitions with permissions
ROLE_PERMISSIONS = {
    "admin": {
        "level": 100,
        "can_view_all_data": True,
        "can_manage_users": True,
        "can_view_audit_logs": True,
        "can_export_data": True,
        "can_delete": True,
        "can_reassign_leads": True,
        "can_view_financial": True,
        "can_view_insurance": True,
        "requires_2fa": True,
        "description": "Full system access"
    },
    "sales_manager": {
        "level": 75,
        "can_view_all_data": True,
        "can_manage_users": False,
        "can_view_audit_logs": False,
        "can_export_data": True,
        "can_delete": False,
        "can_reassign_leads": True,
        "can_view_financial": True,
        "can_view_insurance": True,
        "requires_2fa": False,
        "description": "Team management and oversight"
    },
    "rep": {
        "level": 50,
        "can_view_all_data": False,
        "can_manage_users": False,
        "can_view_audit_logs": False,
        "can_export_data": False,
        "can_delete": False,
        "can_reassign_leads": False,
        "can_view_financial": False,
        "can_view_insurance": False,
        "requires_2fa": False,
        "description": "Sales representative - own data only"
    },
    "crew_lead": {
        "level": 25,
        "can_view_all_data": False,
        "can_manage_users": False,
        "can_view_audit_logs": False,
        "can_export_data": False,
        "can_delete": False,
        "can_reassign_leads": False,
        "can_view_financial": False,
        "can_view_insurance": False,
        "can_update_job_status": True,
        "can_upload_photos": True,
        "requires_2fa": False,
        "description": "Crew lead - work orders only"
    }
}


def check_permission(role: str, permission: str) -> bool:
    """Check if role has specific permission"""
    role_perms = ROLE_PERMISSIONS.get(role, {})
    return role_perms.get(permission, False)


def get_role_level(role: str) -> int:
    """Get numeric level for role comparison"""
    return ROLE_PERMISSIONS.get(role, {}).get("level", 0)


# Global security service instance
security_service = SecurityService()


def init_security_service(db: AsyncIOMotorDatabase):
    """Initialize security service with database"""
    security_service.set_db(db)
    return security_service
