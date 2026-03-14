"""Digital Proposal System - Backend Routes"""
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone, timedelta
import uuid
import secrets
import os
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/proposals", tags=["proposals"])

# Will be set by main server
db = None

def set_db(database):
    global db
    db = database


# ==================== MODELS ====================

class PackageOption(BaseModel):
    id: str
    name: str
    tier: str  # good, better, best
    shingle_type: str
    price_per_sqft: float
    description: str
    features: List[str]
    warranty_years: int


class UpgradeOption(BaseModel):
    id: str
    name: str
    price: float
    price_type: str = "flat"  # flat or per_sqft
    description: str


class RoofDiagramData(BaseModel):
    canvas_data: Optional[str] = None  # Base64 canvas image
    components: List[Dict[str, Any]] = []
    notes: Optional[str] = None


class ProposalCreate(BaseModel):
    contact_id: str
    rep_id: str
    rep_name: str
    # Customer info
    customer_name: str
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_address: str
    # Project details
    project_description: Optional[str] = None
    roof_sqft: float = 0
    # Packages and pricing
    packages: List[Dict[str, Any]] = []
    selected_package_id: Optional[str] = None
    upgrades: List[Dict[str, Any]] = []
    selected_upgrade_ids: List[str] = []
    # Roof diagram
    roof_diagram: Optional[Dict[str, Any]] = None
    # Pricing
    base_price: float = 0
    upgrades_total: float = 0
    total_price: float = 0
    # Terms
    terms_text: Optional[str] = None
    # Expiration
    expires_days: int = 14


class ProposalUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_address: Optional[str] = None
    project_description: Optional[str] = None
    roof_sqft: Optional[float] = None
    packages: Optional[List[Dict[str, Any]]] = None
    selected_package_id: Optional[str] = None
    upgrades: Optional[List[Dict[str, Any]]] = None
    selected_upgrade_ids: Optional[List[str]] = None
    roof_diagram: Optional[Dict[str, Any]] = None
    base_price: Optional[float] = None
    upgrades_total: Optional[float] = None
    total_price: Optional[float] = None
    terms_text: Optional[str] = None
    expires_days: Optional[int] = None
    status: Optional[str] = None


class CustomerSelection(BaseModel):
    selected_package_id: str
    selected_upgrade_ids: List[str] = []


class SignatureSubmission(BaseModel):
    signature_data: str  # Base64 canvas image
    signer_name: str
    accepted_terms: bool = True


# ==================== DEFAULT CONFIG ====================

DEFAULT_PACKAGES = [
    {
        "id": "pkg_good",
        "name": "Essential Protection",
        "tier": "good",
        "shingle_type": "GAF Timberline NS",
        "price_per_sqft": 4.50,
        "description": "Quality protection with proven durability",
        "features": [
            "GAF Timberline NS Shingles",
            "15-year workmanship warranty",
            "Standard underlayment",
            "Basic ventilation check",
            "Standard flashing"
        ],
        "warranty_years": 15
    },
    {
        "id": "pkg_better",
        "name": "Enhanced Protection",
        "tier": "better",
        "shingle_type": "GAF Timberline HDZ",
        "price_per_sqft": 5.75,
        "description": "Superior protection with enhanced features",
        "features": [
            "GAF Timberline HDZ Shingles",
            "25-year workmanship warranty",
            "Synthetic underlayment",
            "Improved ventilation",
            "Premium flashing package",
            "Ice & water shield at eaves"
        ],
        "warranty_years": 25
    },
    {
        "id": "pkg_best",
        "name": "The Cadillac",
        "tier": "best",
        "shingle_type": "GAF Timberline UHDZ",
        "price_per_sqft": 7.25,
        "description": "Ultimate protection with premium materials and Silver Pledge warranty included",
        "features": [
            "GAF Timberline UHDZ Shingles",
            "GAF Silver Pledge Warranty INCLUDED",
            "50-year workmanship warranty",
            "Premium synthetic underlayment",
            "Complete ventilation upgrade",
            "Premium flashing + boot covers",
            "Full ice & water shield",
            "Ridge vent upgrade",
            "Lifetime shingle warranty"
        ],
        "warranty_years": 50
    }
]

DEFAULT_UPGRADES = [
    {
        "id": "upg_silver_pledge",
        "name": "GAF Silver Pledge Warranty",
        "price": 500,
        "price_type": "flat",
        "description": "Enhanced warranty protection with GAF Silver Pledge coverage"
    },
    {
        "id": "upg_gutter_guards",
        "name": "Gutter Guards",
        "price": 12,
        "price_type": "per_linear_ft",
        "description": "Premium aluminum gutter guards to prevent debris buildup"
    },
    {
        "id": "upg_ice_shield",
        "name": "Premium Ice & Water Shield",
        "price": 2.50,
        "price_type": "per_sqft",
        "description": "Full roof ice & water shield coverage for maximum protection"
    },
    {
        "id": "upg_gutter_replace",
        "name": "Gutter Replacement + Guards",
        "price": 0,
        "price_type": "calculator",
        "description": "Complete gutter system replacement with guards included"
    }
]

DEFAULT_TERMS = """
ROOFING CONTRACT TERMS AND CONDITIONS

1. SCOPE OF WORK: Contractor agrees to perform the roofing work as described in this proposal.

2. MATERIALS: All materials will be as specified in the selected package unless otherwise agreed in writing.

3. WARRANTY: Workmanship warranty as specified in selected package. Manufacturer warranties apply to materials.

4. PAYMENT TERMS: Deposit due upon signing. Balance due upon completion.

5. PERMITS: Contractor will obtain all necessary permits. Permit costs included in price.

6. TIMELINE: Work to begin within 2-4 weeks of signed contract, weather permitting.

7. INSURANCE: Contractor maintains full liability and workers compensation insurance.

8. CHANGE ORDERS: Any changes to scope must be agreed in writing and may affect pricing.

9. CANCELLATION: Customer may cancel within 3 business days of signing for full refund.

10. ACCEPTANCE: By signing below, customer accepts all terms and authorizes work to proceed.
"""


# ==================== ROUTES ====================

@router.get("/config")
async def get_proposal_config():
    """Get proposal configuration (packages, upgrades, terms)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Check for custom config
    config = await db.proposal_config.find_one({"type": "default"}, {"_id": 0})
    
    if not config:
        return {
            "packages": DEFAULT_PACKAGES,
            "upgrades": DEFAULT_UPGRADES,
            "terms": DEFAULT_TERMS
        }
    
    return config


@router.put("/config")
async def update_proposal_config(config: Dict[str, Any]):
    """Update proposal configuration (admin only)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    config["type"] = "default"
    config["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.proposal_config.update_one(
        {"type": "default"},
        {"$set": config},
        upsert=True
    )
    
    return {"success": True}


@router.post("")
async def create_proposal(proposal: ProposalCreate):
    """Create a new proposal"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Generate secure access token
    access_token = secrets.token_urlsafe(32)
    proposal_id = str(uuid.uuid4())
    
    # Calculate expiration
    expires_at = datetime.now(timezone.utc) + timedelta(days=proposal.expires_days)
    
    # Use default packages/upgrades if not provided
    packages = proposal.packages if proposal.packages else DEFAULT_PACKAGES
    upgrades = proposal.upgrades if proposal.upgrades else DEFAULT_UPGRADES
    terms = proposal.terms_text if proposal.terms_text else DEFAULT_TERMS
    
    doc = {
        "id": proposal_id,
        "access_token": access_token,
        "contact_id": proposal.contact_id,
        "rep_id": proposal.rep_id,
        "rep_name": proposal.rep_name,
        # Customer info
        "customer_name": proposal.customer_name,
        "customer_email": proposal.customer_email,
        "customer_phone": proposal.customer_phone,
        "customer_address": proposal.customer_address,
        # Project
        "project_description": proposal.project_description,
        "roof_sqft": proposal.roof_sqft,
        # Options
        "packages": packages,
        "selected_package_id": proposal.selected_package_id,
        "upgrades": upgrades,
        "selected_upgrade_ids": proposal.selected_upgrade_ids,
        # Diagram
        "roof_diagram": proposal.roof_diagram,
        # Pricing
        "base_price": proposal.base_price,
        "upgrades_total": proposal.upgrades_total,
        "total_price": proposal.total_price,
        # Terms
        "terms_text": terms,
        # Status tracking
        "status": "draft",  # draft, sent, viewed, signed, paid
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": expires_at.isoformat(),
        "sent_at": None,
        "viewed_at": None,
        "signed_at": None,
        "paid_at": None,
        # Signature
        "signature_data": None,
        "signer_name": None,
        # Payment
        "payment_id": None,
        "payment_amount": None
    }
    
    await db.proposals.insert_one(doc)
    
    return {
        "success": True,
        "proposal": {k: v for k, v in doc.items() if k != "_id"},
        "access_url": f"/proposal/{proposal_id}?token={access_token}"
    }


@router.get("")
async def list_proposals(rep_id: Optional[str] = None, contact_id: Optional[str] = None, status: Optional[str] = None, skip: int = 0, limit: int = 50):
    """List proposals with optional filters"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    query = {}
    if rep_id:
        query["rep_id"] = rep_id
    if contact_id:
        query["contact_id"] = contact_id
    if status:
        query["status"] = status
    
    # Add pagination
    limit = min(limit, 100)  # Cap at 100 max
    proposals = await db.proposals.find(query, {"_id": 0, "access_token": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return proposals


@router.get("/{proposal_id}")
async def get_proposal(proposal_id: str, token: Optional[str] = None, internal: bool = False):
    """Get a proposal by ID"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    # Check access
    if not internal:
        if token != proposal.get("access_token"):
            raise HTTPException(status_code=403, detail="Invalid access token")
        
        # Check expiration
        expires_at = datetime.fromisoformat(proposal["expires_at"].replace("Z", "+00:00"))
        if datetime.now(timezone.utc) > expires_at:
            raise HTTPException(status_code=410, detail="This proposal has expired")
        
        # Mark as viewed if first time
        if proposal["status"] == "sent":
            await db.proposals.update_one(
                {"id": proposal_id},
                {"$set": {"status": "viewed", "viewed_at": datetime.now(timezone.utc).isoformat()}}
            )
            proposal["status"] = "viewed"
        
        # Remove sensitive data for customer view
        del proposal["access_token"]
    
    return proposal


@router.put("/{proposal_id}")
async def update_proposal(proposal_id: str, update: ProposalUpdate):
    """Update a proposal"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.proposals.update_one(
        {"id": proposal_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    return {"success": True}


@router.delete("/{proposal_id}")
async def delete_proposal(proposal_id: str):
    """Delete a proposal"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    result = await db.proposals.delete_one({"id": proposal_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    return {"success": True}


@router.post("/{proposal_id}/send")
async def send_proposal(proposal_id: str, send_email: bool = True, send_sms: bool = False):
    """Send proposal link to customer via email and/or SMS"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    access_token = proposal["access_token"]
    frontend_url = os.environ.get("REACT_APP_BACKEND_URL", "").replace("/api", "")
    proposal_url = f"{frontend_url}/proposal/{proposal_id}?token={access_token}"
    
    results = {"email_sent": False, "sms_sent": False, "url": proposal_url}
    
    # Send email
    if send_email and proposal.get("customer_email"):
        try:
            # Check for Gmail connection
            users = await db.users.find({}, {"_id": 0}).to_list(10)
            user_with_gmail = next((u for u in users if u.get("gmail_connected")), None)
            
            if user_with_gmail and user_with_gmail.get("gmail_refresh_token"):
                from emergentintegrations.llm_integration.google_integrations import send_email as gmail_send
                from emergentintegrations.llm_integration.google_integrations import EmergentGoogleConfig
                
                EMERGENT_API_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
                
                config = EmergentGoogleConfig(
                    emergent_api_key=EMERGENT_API_KEY,
                    app_name="firestone-restorations-sales"
                )
                
                subject = "Your Roofing Proposal from Firestone Restorations"
                body = f"""
Hello {proposal['customer_name']},

Thank you for choosing Firestone Restorations for your roofing needs!

We've prepared a detailed proposal for your review. You can view and sign it online at:

{proposal_url}

This proposal includes:
• Multiple package options to fit your budget
• Detailed specifications and warranties
• Interactive roof diagram
• Easy online signature and payment

This link will expire in {proposal.get('expires_days', 14)} days.

If you have any questions, please don't hesitate to contact us.

Best regards,
{proposal.get('rep_name', 'The Firestone Restorations Team')}
Firestone Restorations
                """.strip()
                
                await gmail_send(
                    config=config,
                    refresh_token=user_with_gmail.get("gmail_refresh_token"),
                    to=proposal["customer_email"],
                    subject=subject,
                    body=body
                )
                results["email_sent"] = True
        except Exception as e:
            logger.error(f"Error sending email: {e}")
    
    # Send SMS
    if send_sms and proposal.get("customer_phone"):
        try:
            sms_message = f"Hi {proposal['customer_name']}! Your roofing proposal from Firestone Restorations is ready. View & sign here: {proposal_url}"
            
            # Use SMS route
            from routes.sms import send_sms as sms_send, SMSRequest
            sms_result = await sms_send(SMSRequest(
                to_phone=proposal["customer_phone"],
                message=sms_message,
                contact_id=proposal.get("contact_id")
            ))
            results["sms_sent"] = sms_result.get("success", False)
            results["sms_mocked"] = sms_result.get("mocked", True)
        except Exception as e:
            logger.error(f"Error sending SMS: {e}")
    
    # Update status to sent
    await db.proposals.update_one(
        {"id": proposal_id},
        {"$set": {"status": "sent", "sent_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return results


@router.post("/{proposal_id}/select")
async def customer_select_package(proposal_id: str, selection: CustomerSelection, token: str):
    """Customer selects package and upgrades"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    # Calculate new totals
    packages = proposal.get("packages", [])
    upgrades = proposal.get("upgrades", [])
    roof_sqft = proposal.get("roof_sqft", 0)
    
    selected_package = next((p for p in packages if p["id"] == selection.selected_package_id), None)
    if not selected_package:
        raise HTTPException(status_code=400, detail="Invalid package selection")
    
    base_price = selected_package["price_per_sqft"] * roof_sqft
    
    upgrades_total = 0
    for upg_id in selection.selected_upgrade_ids:
        upgrade = next((u for u in upgrades if u["id"] == upg_id), None)
        if upgrade:
            if upgrade["price_type"] == "flat":
                upgrades_total += upgrade["price"]
            elif upgrade["price_type"] == "per_sqft":
                upgrades_total += upgrade["price"] * roof_sqft
    
    total_price = base_price + upgrades_total
    
    await db.proposals.update_one(
        {"id": proposal_id},
        {"$set": {
            "selected_package_id": selection.selected_package_id,
            "selected_upgrade_ids": selection.selected_upgrade_ids,
            "base_price": base_price,
            "upgrades_total": upgrades_total,
            "total_price": total_price
        }}
    )
    
    return {
        "success": True,
        "base_price": base_price,
        "upgrades_total": upgrades_total,
        "total_price": total_price
    }


@router.post("/{proposal_id}/sign")
async def sign_proposal(proposal_id: str, signature: SignatureSubmission, token: str):
    """Customer signs the proposal"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    if not signature.accepted_terms:
        raise HTTPException(status_code=400, detail="Terms must be accepted")
    
    await db.proposals.update_one(
        {"id": proposal_id},
        {"$set": {
            "status": "signed",
            "signed_at": datetime.now(timezone.utc).isoformat(),
            "signature_data": signature.signature_data,
            "signer_name": signature.signer_name
        }}
    )
    
    return {"success": True, "message": "Proposal signed successfully"}


class PaymentRequest(BaseModel):
    deposit_percentage: float = 50.0  # Default 50% deposit


@router.post("/{proposal_id}/payment")
async def process_proposal_payment(proposal_id: str, token: str, payment_data: Optional[PaymentRequest] = None):
    """Create Stripe checkout for proposal payment"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    if proposal["status"] != "signed":
        raise HTTPException(status_code=400, detail="Proposal must be signed before payment")
    
    # Use existing Stripe integration
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest
        
        STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY', '')
        frontend_url = os.environ.get('FRONTEND_URL', '')
        
        if not STRIPE_API_KEY:
            raise HTTPException(status_code=500, detail="Stripe not configured")
        
        # Create deposit amount
        deposit_pct = payment_data.deposit_percentage if payment_data else 50.0
        total_price = proposal.get("total_price", 0)
        deposit_amount = total_price * (deposit_pct / 100)
        
        # Round to 2 decimal places
        deposit_amount = round(deposit_amount, 2)
        
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=f"{frontend_url}/api/webhook/stripe")
        
        # Build success/cancel URLs with proposal context
        success_url = f"{frontend_url}/proposal/{proposal_id}?token={proposal.get('access_token')}&payment=success&session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = f"{frontend_url}/proposal/{proposal_id}?token={proposal.get('access_token')}&payment=cancelled"
        
        checkout_request = CheckoutSessionRequest(
            amount=deposit_amount,
            currency="usd",
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={
                "proposal_id": proposal_id,
                "customer_name": proposal["customer_name"],
                "customer_email": proposal.get("customer_email", ""),
                "type": "proposal_deposit"
            }
        )
        
        session = await stripe_checkout.create_checkout_session(checkout_request)
        
        # Store session info in proposal
        await db.proposals.update_one(
            {"id": proposal_id},
            {"$set": {
                "payment_session_id": session.session_id,
                "deposit_amount": deposit_amount,
                "deposit_percentage": deposit_pct
            }}
        )
        
        return {
            "success": True,
            "checkout_url": session.url,
            "session_id": session.session_id,
            "deposit_amount": deposit_amount,
            "total_amount": total_price
        }
        
    except Exception as e:
        logger.error(f"Error creating checkout: {e}")
        raise HTTPException(status_code=500, detail=f"Payment error: {str(e)}")


@router.post("/{proposal_id}/payment-complete")
async def complete_proposal_payment(proposal_id: str, payment_id: str, amount: float):
    """Mark proposal as paid (called after Stripe webhook)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    await db.proposals.update_one(
        {"id": proposal_id},
        {"$set": {
            "status": "paid",
            "paid_at": datetime.now(timezone.utc).isoformat(),
            "payment_id": payment_id,
            "payment_amount": amount
        }}
    )
    
    return {"success": True}


@router.post("/{proposal_id}/verify-payment")
async def verify_proposal_payment(proposal_id: str, session_id: str, token: str):
    """Verify payment status after Stripe redirect"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout
        
        STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY', '')
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url="")
        
        status = await stripe_checkout.get_checkout_status(session_id)
        
        if status.payment_status == "paid":
            # Update proposal as paid
            await db.proposals.update_one(
                {"id": proposal_id},
                {"$set": {
                    "status": "paid",
                    "paid_at": datetime.now(timezone.utc).isoformat(),
                    "payment_session_id": session_id,
                    "payment_amount": proposal.get("deposit_amount", 0)
                }}
            )
            
            return {
                "success": True,
                "status": "paid",
                "message": "Payment verified successfully"
            }
        else:
            return {
                "success": False,
                "status": status.payment_status,
                "message": "Payment not completed"
            }
            
    except Exception as e:
        logger.error(f"Error verifying payment: {e}")
        return {
            "success": False,
            "status": "error",
            "message": str(e)
        }


class PayLaterRequest(BaseModel):
    send_payment_link: bool = True
    deposit_percentage: float = 50.0


@router.post("/{proposal_id}/pay-later")
async def pay_later(proposal_id: str, token: str, data: PayLaterRequest = None):
    """Mark proposal for pay later and optionally send payment link"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    if proposal.get("status") != "signed":
        raise HTTPException(status_code=400, detail="Proposal must be signed first")
    
    # Calculate deposit amount
    deposit_pct = data.deposit_percentage if data else 50.0
    total = proposal.get("total_price", 0)
    deposit_amount = total * (deposit_pct / 100)
    
    # Generate payment link
    frontend_url = os.environ.get("REACT_APP_BACKEND_URL", "")
    payment_link = f"{frontend_url}/proposal/{proposal_id}?token={proposal.get('access_token')}"
    
    # Update proposal status
    await db.proposals.update_one(
        {"id": proposal_id},
        {"$set": {
            "payment_status": "pending",
            "deposit_amount": deposit_amount,
            "deposit_percentage": deposit_pct,
            "payment_link": payment_link,
            "pay_later_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Update contact status in CRM
    contact_id = proposal.get("contact_id")
    if contact_id:
        await db.contacts.update_one(
            {"id": contact_id},
            {"$set": {
                "payment_status": "pending",
                "pipeline_stage": "Scheduled"
            }}
        )
    
    # Send payment link via SMS/Email if customer contact info available
    customer_phone = proposal.get("customer_phone")
    customer_name = proposal.get("customer_name", "Valued Customer")
    
    if data and data.send_payment_link:
        # Send SMS if phone available
        if customer_phone:
            try:
                from emergentintegrations.llm.twilio import TwilioIntegration
                twilio = TwilioIntegration(
                    account_sid=os.environ.get("TWILIO_ACCOUNT_SID", ""),
                    auth_token=os.environ.get("TWILIO_AUTH_TOKEN", ""),
                    from_phone=os.environ.get("TWILIO_PHONE_NUMBER", "")
                )
                msg = f"Hi {customer_name.split()[0]}! Your roofing proposal is ready for payment. Pay your ${deposit_amount:,.2f} deposit here: {payment_link}"
                await twilio.send_sms_async(to_phone=customer_phone, message=msg)
                logger.info(f"Payment link SMS sent to {customer_phone}")
            except Exception as e:
                logger.error(f"Failed to send SMS: {e}")
    
    return {
        "success": True,
        "payment_status": "pending",
        "payment_link": payment_link,
        "deposit_amount": deposit_amount
    }


@router.post("/{proposal_id}/save-to-crm")
async def save_proposal_to_crm(proposal_id: str, token: str):
    """Save signed proposal PDF to CRM documents"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    contact_id = proposal.get("contact_id")
    if not contact_id:
        raise HTTPException(status_code=400, detail="No contact associated with this proposal")
    
    # Create document record
    frontend_url = os.environ.get("REACT_APP_BACKEND_URL", "")
    pdf_url = f"{frontend_url}/api/proposals/{proposal_id}/pdf?token={token}"
    
    doc = {
        "id": str(uuid.uuid4()),
        "name": f"Signed Proposal - {proposal.get('customer_name', 'Customer')}",
        "type": "proposal",
        "url": pdf_url,
        "proposal_id": proposal_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "signed": True,
        "signer_name": proposal.get("signer_name"),
        "signed_at": proposal.get("signed_at")
    }
    
    # Add to contact's documents array
    await db.contacts.update_one(
        {"id": contact_id},
        {"$push": {"documents": doc}}
    )
    
    logger.info(f"Saved proposal {proposal_id} to CRM documents for contact {contact_id}")
    
    return {"success": True, "document_id": doc["id"]}


@router.get("/{proposal_id}/rep")
async def get_proposal_rep(proposal_id: str, token: str):
    """Get the sales rep information for a proposal"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    rep_id = proposal.get("rep_id")
    if not rep_id:
        return {
            "name": proposal.get("rep_name", "Your Representative"),
            "title": "Roofing Specialist",
            "phone": "",
            "email": "",
            "imageUrl": ""
        }
    
    # Find rep in users collection
    rep = await db.users.find_one({"id": rep_id}, {"_id": 0})
    if not rep:
        return {
            "name": proposal.get("rep_name", "Your Representative"),
            "title": "Roofing Specialist",
            "phone": "",
            "email": "",
            "imageUrl": ""
        }
    
    return {
        "name": rep.get("name", proposal.get("rep_name", "")),
        "title": rep.get("title", "Roofing Specialist"),
        "phone": rep.get("phone", ""),
        "email": rep.get("email", ""),
        "imageUrl": rep.get("imageUrl", ""),
        "about": rep.get("about", "")
    }


@router.get("/{proposal_id}/pdf")
async def generate_proposal_pdf(proposal_id: str, token: Optional[str] = None):
    """Generate PDF of signed proposal"""
    from fastapi.responses import StreamingResponse
    from reportlab.lib.pagesizes import letter
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image as RLImage
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
    import io
    import base64
    
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    proposal = await db.proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    # Validate access token if provided
    if token and token != proposal.get("access_token"):
        raise HTTPException(status_code=403, detail="Invalid access token")
    
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, 
        pagesize=letter, 
        topMargin=0.5*inch, 
        bottomMargin=0.5*inch,
        leftMargin=0.75*inch,
        rightMargin=0.75*inch
    )
    
    elements = []
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'CustomTitle', 
        parent=styles['Heading1'], 
        fontSize=28, 
        textColor=colors.HexColor('#E8563A'),
        alignment=TA_CENTER,
        spaceAfter=6
    )
    subtitle_style = ParagraphStyle(
        'CustomSubtitle', 
        parent=styles['Normal'], 
        fontSize=12, 
        textColor=colors.HexColor('#666666'),
        alignment=TA_CENTER,
        spaceAfter=20
    )
    heading_style = ParagraphStyle(
        'CustomHeading', 
        parent=styles['Heading2'], 
        fontSize=14, 
        textColor=colors.HexColor('#333333'),
        spaceBefore=15,
        spaceAfter=8
    )
    normal_style = ParagraphStyle(
        'CustomNormal', 
        parent=styles['Normal'], 
        fontSize=10, 
        textColor=colors.HexColor('#444444'),
        spaceAfter=4
    )
    bold_style = ParagraphStyle(
        'CustomBold', 
        parent=styles['Normal'], 
        fontSize=10, 
        textColor=colors.HexColor('#333333'),
        fontName='Helvetica-Bold'
    )
    
    # ===== HEADER WITH LOGO =====
    # Try to add logo from frontend public folder
    logo_path = "/app/frontend/public/firestone-logo-full.png"
    try:
        import os
        if os.path.exists(logo_path):
            logo = RLImage(logo_path, width=2*inch, height=0.6*inch)
            logo.hAlign = 'CENTER'
            elements.append(logo)
            elements.append(Spacer(1, 0.1*inch))
    except Exception as e:
        logger.warning(f"Could not load logo for PDF: {e}")
    
    elements.append(Paragraph("FIRESTONE RESTORATIONS", title_style))
    elements.append(Paragraph("Professional Roofing Services | NE Ohio", subtitle_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # ===== PROPOSAL INFO =====
    proposal_number = proposal['id'][:8].upper()
    created_date = proposal.get('created_at', '')[:10] if proposal.get('created_at') else 'N/A'
    expires_date = proposal.get('expires_at', '')[:10] if proposal.get('expires_at') else 'N/A'
    
    info_data = [
        ["PROPOSAL #:", proposal_number, "STATUS:", proposal.get('status', 'draft').upper()],
        ["DATE:", created_date, "VALID UNTIL:", expires_date],
        ["REPRESENTATIVE:", proposal.get('rep_name', 'N/A'), "", ""]
    ]
    
    info_table = Table(info_data, colWidths=[1.2*inch, 2*inch, 1.2*inch, 2*inch])
    info_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (2, 0), (2, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.HexColor('#444444')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(info_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # ===== CUSTOMER INFO =====
    elements.append(Paragraph("CUSTOMER INFORMATION", heading_style))
    
    customer_data = [
        ["Name:", proposal.get('customer_name', 'N/A')],
        ["Address:", proposal.get('customer_address', 'N/A')],
        ["Email:", proposal.get('customer_email', 'N/A')],
        ["Phone:", proposal.get('customer_phone', 'N/A')],
    ]
    
    customer_table = Table(customer_data, colWidths=[1*inch, 5.5*inch])
    customer_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.HexColor('#333333')),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    elements.append(customer_table)
    elements.append(Spacer(1, 0.2*inch))
    
    # ===== PROJECT DETAILS =====
    elements.append(Paragraph("PROJECT DETAILS", heading_style))
    elements.append(Paragraph(f"<b>Roof Size:</b> {proposal.get('roof_sqft', 0):,.0f} square feet", normal_style))
    
    if proposal.get('project_description'):
        elements.append(Paragraph(f"<b>Description:</b> {proposal['project_description']}", normal_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # ===== SELECTED PACKAGE =====
    selected_pkg_id = proposal.get('selected_package_id')
    packages = proposal.get('packages', [])
    selected_package = None
    
    for pkg in packages:
        if pkg.get('id') == selected_pkg_id:
            selected_package = pkg
            break
    
    if selected_package:
        elements.append(Paragraph("SELECTED PACKAGE", heading_style))
        
        # Package header with price
        pkg_price = selected_package.get('price_per_sqft', 0) * proposal.get('roof_sqft', 0)
        pkg_header = [
            [
                Paragraph(f"<b>{selected_package.get('name', 'Package')}</b>", bold_style),
                Paragraph(f"<b>${pkg_price:,.2f}</b>", ParagraphStyle('Price', parent=bold_style, alignment=TA_RIGHT))
            ],
            [
                Paragraph(f"{selected_package.get('shingle_type', '')} | {selected_package.get('warranty_years', 0)}-Year Warranty", normal_style),
                Paragraph(f"${selected_package.get('price_per_sqft', 0):.2f}/sq ft", ParagraphStyle('PriceSmall', parent=normal_style, alignment=TA_RIGHT))
            ]
        ]
        
        pkg_table = Table(pkg_header, colWidths=[4.5*inch, 2*inch])
        pkg_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F5F5F5')),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ]))
        elements.append(pkg_table)
        
        # Package features
        features = selected_package.get('features', [])
        if features:
            elements.append(Spacer(1, 0.1*inch))
            elements.append(Paragraph("<b>Includes:</b>", normal_style))
            for feature in features:
                elements.append(Paragraph(f"  • {feature}", normal_style))
        
        elements.append(Spacer(1, 0.2*inch))
    
    # ===== SELECTED UPGRADES =====
    selected_upgrade_ids = proposal.get('selected_upgrade_ids', [])
    upgrades = proposal.get('upgrades', [])
    selected_upgrades = [u for u in upgrades if u.get('id') in selected_upgrade_ids]
    
    if selected_upgrades:
        elements.append(Paragraph("SELECTED UPGRADES", heading_style))
        
        upgrade_data = [["Upgrade", "Price"]]
        for upgrade in selected_upgrades:
            price_type = upgrade.get('price_type', 'flat')
            if price_type == 'flat':
                price_str = f"${upgrade.get('price', 0):,.2f}"
            elif price_type == 'per_sqft':
                total = upgrade.get('price', 0) * proposal.get('roof_sqft', 0)
                price_str = f"${total:,.2f}"
            else:
                price_str = "Included"
            
            upgrade_data.append([upgrade.get('name', ''), price_str])
        
        upgrade_table = Table(upgrade_data, colWidths=[4.5*inch, 2*inch])
        upgrade_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E8563A')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#DDDDDD')),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(upgrade_table)
        elements.append(Spacer(1, 0.2*inch))
    
    # ===== PRICING SUMMARY =====
    elements.append(Paragraph("PRICING SUMMARY", heading_style))
    
    base_price = proposal.get('base_price', 0)
    upgrades_total = proposal.get('upgrades_total', 0)
    total_price = proposal.get('total_price', 0)
    
    pricing_data = [
        ["Base Package:", f"${base_price:,.2f}"],
        ["Upgrades:", f"${upgrades_total:,.2f}"],
        ["", ""],
        ["TOTAL:", f"${total_price:,.2f}"]
    ]
    
    pricing_table = Table(pricing_data, colWidths=[4.5*inch, 2*inch])
    pricing_table.setStyle(TableStyle([
        ('FONTSIZE', (0, 0), (-1, -1), 11),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, -1), (-1, -1), 14),
        ('TEXTCOLOR', (0, -1), (-1, -1), colors.HexColor('#E8563A')),
        ('LINEABOVE', (0, -1), (-1, -1), 1, colors.HexColor('#333333')),
        ('TOPPADDING', (0, -1), (-1, -1), 8),
    ]))
    elements.append(pricing_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # ===== TERMS & CONDITIONS =====
    elements.append(Paragraph("TERMS & CONDITIONS", heading_style))
    
    terms_text = proposal.get('terms_text', DEFAULT_TERMS)
    # Split terms into paragraphs
    for para in terms_text.strip().split('\n\n'):
        if para.strip():
            elements.append(Paragraph(para.strip(), ParagraphStyle(
                'Terms', 
                parent=normal_style, 
                fontSize=8, 
                textColor=colors.HexColor('#666666'),
                spaceAfter=4
            )))
    
    elements.append(Spacer(1, 0.3*inch))
    
    # ===== SIGNATURE SECTION =====
    elements.append(Paragraph("SIGNATURE", heading_style))
    
    if proposal.get('signature_data') and proposal.get('status') in ['signed', 'paid']:
        # Signed proposal
        elements.append(Paragraph(f"<b>Signed by:</b> {proposal.get('signer_name', 'Customer')}", normal_style))
        signed_date = proposal.get('signed_at', '')[:10] if proposal.get('signed_at') else 'N/A'
        elements.append(Paragraph(f"<b>Date Signed:</b> {signed_date}", normal_style))
        
        # Try to embed signature image
        try:
            sig_data = proposal.get('signature_data', '')
            if sig_data and ',' in sig_data:
                sig_data = sig_data.split(',')[1]
            if sig_data:
                sig_bytes = base64.b64decode(sig_data)
                sig_buffer = io.BytesIO(sig_bytes)
                sig_img = RLImage(sig_buffer, width=2.5*inch, height=0.75*inch)
                elements.append(Spacer(1, 0.1*inch))
                elements.append(sig_img)
        except Exception as e:
            logger.warning(f"Could not embed signature image: {e}")
            elements.append(Paragraph("[Signature on file]", normal_style))
    else:
        # Unsigned - show signature line
        elements.append(Spacer(1, 0.3*inch))
        elements.append(Paragraph("_" * 50, normal_style))
        elements.append(Paragraph("Customer Signature                                                            Date", ParagraphStyle(
            'SigLabel', 
            parent=normal_style, 
            fontSize=8, 
            textColor=colors.HexColor('#888888')
        )))
    
    # ===== PAYMENT STATUS =====
    if proposal.get('status') == 'paid':
        elements.append(Spacer(1, 0.2*inch))
        elements.append(Paragraph("PAYMENT RECEIVED", ParagraphStyle(
            'Paid',
            parent=heading_style,
            textColor=colors.HexColor('#22C55E'),
            alignment=TA_CENTER
        )))
        paid_date = proposal.get('paid_at', '')[:10] if proposal.get('paid_at') else 'N/A'
        payment_amount = proposal.get('payment_amount', 0)
        elements.append(Paragraph(f"Amount: ${payment_amount:,.2f} | Date: {paid_date}", ParagraphStyle(
            'PaidDetails',
            parent=normal_style,
            alignment=TA_CENTER
        )))
    
    # ===== FOOTER =====
    elements.append(Spacer(1, 0.5*inch))
    elements.append(Paragraph(
        "Thank you for choosing Firestone Restorations!",
        ParagraphStyle('Footer', parent=normal_style, alignment=TA_CENTER, textColor=colors.HexColor('#888888'))
    ))
    elements.append(Paragraph(
        "Questions? Contact us at (330) 555-ROOF | info@firestonerestorations.com",
        ParagraphStyle('FooterContact', parent=normal_style, fontSize=8, alignment=TA_CENTER, textColor=colors.HexColor('#888888'))
    ))
    
    # Build PDF
    doc.build(elements)
    buffer.seek(0)
    
    # Generate filename
    customer_name_safe = "".join(c for c in proposal.get('customer_name', 'customer') if c.isalnum() or c in ' -_').strip().replace(' ', '_')
    filename = f"Proposal_{proposal_number}_{customer_name_safe}.pdf"
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
