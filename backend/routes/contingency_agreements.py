"""Digital Contingency Agreement routes for insurance claim authorization"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
import uuid
import secrets
import os
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/contingency-agreements", tags=["contingency-agreements"])

db = None

def set_db(database):
    global db
    db = database


# ==================== MODELS ====================

class ContingencyAgreementCreate(BaseModel):
    contact_id: str
    rep_id: str
    rep_name: str
    # Homeowner info (pre-filled from job card)
    homeowner_name: str
    property_address: str
    homeowner_phone: Optional[str] = None
    homeowner_email: Optional[str] = None
    # Insurance info (filled by rep)
    insurance_company: str
    policy_number: str
    claim_number: str = "TBD"
    date_of_loss: str
    # Agreement config
    cancellation_fee: float = 500.00
    expires_days: int = 14


class ContingencyAgreementUpdate(BaseModel):
    insurance_company: Optional[str] = None
    policy_number: Optional[str] = None
    claim_number: Optional[str] = None
    date_of_loss: Optional[str] = None
    cancellation_fee: Optional[float] = None
    status: Optional[str] = None


class SignatureSubmission(BaseModel):
    signer_name: str
    checkbox_read_agreement: bool
    checkbox_cancellation_right: bool
    checkbox_authorize_representation: bool


# ==================== HELPER FUNCTIONS ====================

def calculate_cancellation_deadline(signature_date: datetime) -> datetime:
    """Calculate 3 business days from signature date"""
    deadline = signature_date
    business_days = 0
    while business_days < 3:
        deadline += timedelta(days=1)
        # Skip weekends (Saturday=5, Sunday=6)
        if deadline.weekday() < 5:
            business_days += 1
    return deadline


def generate_agreement_text(agreement: dict) -> str:
    """Generate the full agreement text with all clauses"""
    cancellation_fee = agreement.get("cancellation_fee", 500.00)
    
    return f"""
CONTINGENCY AGREEMENT FOR INSURANCE CLAIM SERVICES

This Agreement is entered into between Firestone Restorations ("Company") and the property owner ("Homeowner") identified below.

HOMEOWNER INFORMATION:
Name: {agreement.get('homeowner_name', '')}
Property Address: {agreement.get('property_address', '')}
Phone: {agreement.get('homeowner_phone', 'Not provided')}
Email: {agreement.get('homeowner_email', 'Not provided')}

INSURANCE INFORMATION:
Insurance Company: {agreement.get('insurance_company', '')}
Policy Number: {agreement.get('policy_number', '')}
Claim Number: {agreement.get('claim_number', 'TBD')}
Date of Loss: {agreement.get('date_of_loss', '')}

TERMS AND CONDITIONS:

1. AUTHORIZATION TO INSPECT AND DOCUMENT
Homeowner hereby authorizes Firestone Restorations to inspect the property located at the above address and document any damage related to the insurance claim. This includes taking photographs, measurements, and other documentation necessary to support the claim.

2. AUTHORIZATION TO REPRESENT WITH INSURANCE COMPANY
Homeowner authorizes Firestone Restorations to communicate with the insurance company on their behalf regarding the claim. This includes but is not limited to: meeting with adjusters, providing documentation, discussing scope of work, and negotiating claim settlements.

3. CONTINGENCY CLAUSE
This agreement operates on a contingency basis. If the insurance claim is denied and no coverage is provided, the Homeowner owes nothing to Firestone Restorations for inspection, documentation, or representation services.

4. COMMITMENT TO HIRE
Upon approval of the insurance claim, Homeowner agrees to hire Firestone Restorations to complete the repair work at the insurance company's approved price. Firestone Restorations agrees to complete all work according to the approved scope.

5. DEDUCTIBLE RESPONSIBILITY
Homeowner understands and agrees that they are responsible for paying their insurance deductible directly to Firestone Restorations. The deductible amount will be due upon completion of the project.

6. NO DEDUCTIBLE WAIVER
Firestone Restorations does not waive, absorb, or pay insurance deductibles. Any offer to waive a deductible may constitute insurance fraud under state law.

7. SUPPLEMENT FILING
Firestone Restorations agrees to file any necessary supplements with the insurance company at no additional charge to the Homeowner if additional damage is discovered during the repair process.

8. EXCLUSIVITY
During the term of this agreement and while the claim is active, Homeowner agrees to work exclusively with Firestone Restorations on the insured repairs covered by this claim. Homeowner will not solicit or accept bids from other contractors for the same scope of work.

9. CANCELLATION RIGHT
Homeowner has the right to cancel this agreement within THREE (3) BUSINESS DAYS of signing by providing written notice to Firestone Restorations. Written notice must be delivered via email to service@firestonerestorations.com or by certified mail.

10. CANCELLATION FEE
If Homeowner cancels this agreement after the 3-business-day cancellation period, or hires another contractor after Firestone Restorations has begun work on the claim, Homeowner agrees to pay a cancellation fee of ${cancellation_fee:.2f} to compensate for time, labor, and resources expended.

By signing below, Homeowner acknowledges that they have read, understand, and agree to all terms and conditions of this Contingency Agreement.
"""


# ==================== ROUTES ====================

@router.post("")
async def create_agreement(data: ContingencyAgreementCreate):
    """Create a new contingency agreement and generate signing link, then send via SMS and email"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Generate unique token for signing link
    token = secrets.token_urlsafe(32)
    
    # Calculate expiration date
    expires_at = datetime.now(timezone.utc) + timedelta(days=data.expires_days)
    
    agreement = {
        "id": str(uuid.uuid4()),
        "token": token,
        "contact_id": data.contact_id,
        "rep_id": data.rep_id,
        "rep_name": data.rep_name,
        # Homeowner info
        "homeowner_name": data.homeowner_name,
        "property_address": data.property_address,
        "homeowner_phone": data.homeowner_phone,
        "homeowner_email": data.homeowner_email,
        # Insurance info
        "insurance_company": data.insurance_company,
        "policy_number": data.policy_number,
        "claim_number": data.claim_number,
        "date_of_loss": data.date_of_loss,
        # Agreement config
        "cancellation_fee": data.cancellation_fee,
        # Status tracking
        "status": "sent",  # sent, viewed, signed, expired, voided
        "sent_at": datetime.now(timezone.utc).isoformat(),
        "viewed_at": None,
        "signed_at": None,
        "voided_at": None,
        "expires_at": expires_at.isoformat(),
        # Signature data
        "signer_name": None,
        "signature_date": None,
        "cancellation_deadline": None,
        "checkboxes": {
            "read_agreement": False,
            "cancellation_right": False,
            "authorize_representation": False
        },
        # PDF
        "pdf_url": None,
        # Delivery tracking
        "sms_sent": False,
        "email_sent": False,
        # Timestamps
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    # Generate agreement text
    agreement["agreement_text"] = generate_agreement_text(agreement)
    
    await db.contingency_agreements.insert_one(agreement)
    
    # Get the frontend URL from environment or construct it
    frontend_url = os.environ.get("FRONTEND_URL", "https://agent-marketplace-37.preview.emergentagent.com")
    signing_url = f"{frontend_url}/sign-agreement/{token}"
    
    # Send SMS if phone number provided
    sms_sent = False
    if data.homeowner_phone:
        try:
            # Get Twilio credentials from company settings
            company_settings = await db.company_settings.find_one({}, {"_id": 0})
            twilio_sid = company_settings.get("api_keys", {}).get("twilio_sid") if company_settings else None
            twilio_token = company_settings.get("api_keys", {}).get("twilio_token") if company_settings else None
            twilio_phone = company_settings.get("api_keys", {}).get("twilio_phone") if company_settings else None
            
            if twilio_sid and twilio_token and twilio_phone:
                from twilio.rest import Client
                client = Client(twilio_sid, twilio_token)
                
                sms_message = f"Hi {data.homeowner_name}, Firestone Restorations has sent you an insurance contingency agreement to sign. Please review and sign here: {signing_url} - This link expires in 14 days."
                
                message = client.messages.create(
                    body=sms_message,
                    from_=twilio_phone,
                    to=data.homeowner_phone
                )
                sms_sent = True
                logger.info(f"SMS sent to {data.homeowner_phone}: {message.sid}")
        except Exception as e:
            logger.error(f"Failed to send SMS: {e}")
    
    # Send Email if email provided
    email_sent = False
    if data.homeowner_email:
        try:
            # Store email record for sending (would integrate with email service)
            email_record = {
                "id": str(uuid.uuid4()),
                "to": data.homeowner_email,
                "subject": f"Firestone Restorations - Contingency Agreement for {data.property_address}",
                "body": f"""
Dear {data.homeowner_name},

Firestone Restorations has prepared a contingency agreement for your insurance claim at {data.property_address}.

Insurance Company: {data.insurance_company}
Claim Number: {data.claim_number}

Please click the link below to review and sign the agreement:
{signing_url}

This link will expire in 14 days.

If you have any questions, please contact your sales representative {data.rep_name}.

Best regards,
Firestone Restorations
                """,
                "type": "contingency_agreement",
                "agreement_id": agreement["id"],
                "status": "pending",
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.email_queue.insert_one(email_record)
            email_sent = True
            logger.info(f"Email queued for {data.homeowner_email}")
        except Exception as e:
            logger.error(f"Failed to queue email: {e}")
    
    # Update agreement with delivery status
    await db.contingency_agreements.update_one(
        {"id": agreement["id"]},
        {"$set": {"sms_sent": sms_sent, "email_sent": email_sent}}
    )
    
    # Return without _id
    agreement.pop("_id", None)
    
    return {
        "success": True,
        "agreement": agreement,
        "signing_url": f"/sign-agreement/{token}",
        "full_signing_url": signing_url,
        "sms_sent": sms_sent,
        "email_sent": email_sent,
        "message": f"Agreement created and sent via {'SMS and Email' if sms_sent and email_sent else 'SMS' if sms_sent else 'Email' if email_sent else 'link only (no contact info)'}"
    }


@router.get("/by-token/{token}")
async def get_agreement_by_token(token: str):
    """Get agreement by signing token (for public signing page)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    agreement = await db.contingency_agreements.find_one({"token": token}, {"_id": 0})
    
    if not agreement:
        raise HTTPException(status_code=404, detail="Agreement not found")
    
    # Check if expired
    expires_at = datetime.fromisoformat(agreement["expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) > expires_at and agreement["status"] not in ["signed", "voided"]:
        # Update status to expired
        await db.contingency_agreements.update_one(
            {"token": token},
            {"$set": {"status": "expired", "updated_at": datetime.now(timezone.utc).isoformat()}}
        )
        agreement["status"] = "expired"
    
    # If already signed, return limited info
    if agreement["status"] == "signed":
        return {
            "status": "signed",
            "signer_name": agreement["signer_name"],
            "signature_date": agreement["signature_date"],
            "pdf_url": agreement.get("pdf_url"),
            "message": "This agreement has already been signed."
        }
    
    # If voided
    if agreement["status"] == "voided":
        return {
            "status": "voided",
            "message": "This agreement has been voided and is no longer valid."
        }
    
    # If expired
    if agreement["status"] == "expired":
        return {
            "status": "expired",
            "message": "This agreement link has expired. Please contact your sales representative for a new link."
        }
    
    # Mark as viewed if first view
    if agreement["status"] == "sent":
        await db.contingency_agreements.update_one(
            {"token": token},
            {"$set": {
                "status": "viewed",
                "viewed_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        agreement["status"] = "viewed"
        agreement["viewed_at"] = datetime.now(timezone.utc).isoformat()
    
    return agreement


@router.post("/by-token/{token}/sign")
async def sign_agreement(token: str, signature: SignatureSubmission):
    """Sign the contingency agreement"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    agreement = await db.contingency_agreements.find_one({"token": token}, {"_id": 0})
    
    if not agreement:
        raise HTTPException(status_code=404, detail="Agreement not found")
    
    if agreement["status"] == "signed":
        raise HTTPException(status_code=400, detail="Agreement already signed")
    
    if agreement["status"] in ["voided", "expired"]:
        raise HTTPException(status_code=400, detail=f"Agreement is {agreement['status']}")
    
    # Validate all checkboxes are checked
    if not all([signature.checkbox_read_agreement, signature.checkbox_cancellation_right, signature.checkbox_authorize_representation]):
        raise HTTPException(status_code=400, detail="All checkboxes must be checked")
    
    # Calculate cancellation deadline (3 business days)
    signature_date = datetime.now(timezone.utc)
    cancellation_deadline = calculate_cancellation_deadline(signature_date)
    
    # Update agreement
    update_data = {
        "status": "signed",
        "signed_at": signature_date.isoformat(),
        "signer_name": signature.signer_name,
        "signature_date": signature_date.strftime("%Y-%m-%d"),
        "cancellation_deadline": cancellation_deadline.isoformat(),
        "checkboxes": {
            "read_agreement": signature.checkbox_read_agreement,
            "cancellation_right": signature.checkbox_cancellation_right,
            "authorize_representation": signature.checkbox_authorize_representation
        },
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.contingency_agreements.update_one(
        {"token": token},
        {"$set": update_data}
    )
    
    # Update job card pipeline stage to "Agreement Signed"
    await db.contacts.update_one(
        {"id": agreement["contact_id"]},
        {"$set": {
            "pipeline_stage": "Agreement Signed",
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Create notification for the rep
    notification = {
        "id": str(uuid.uuid4()),
        "rep_id": agreement["rep_id"],
        "title": "Contingency Agreement Signed!",
        "message": f"{agreement['homeowner_name']} has signed the contingency agreement for {agreement['property_address']}",
        "type": "success",
        "priority": "high",
        "action_url": f"/crm?contact={agreement['contact_id']}",
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notification)
    
    # Store document record in job card
    doc_record = {
        "id": str(uuid.uuid4()),
        "contact_id": agreement["contact_id"],
        "doc_type": "contingency_agreement",
        "file_name": f"Contingency_Agreement_{agreement['homeowner_name'].replace(' ', '_')}.pdf",
        "agreement_id": agreement["id"],
        "signed_at": signature_date.isoformat(),
        "signer_name": signature.signer_name,
        "rep_id": agreement["rep_id"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.documents.insert_one(doc_record)
    
    return {
        "success": True,
        "message": "Agreement signed successfully",
        "cancellation_deadline": cancellation_deadline.isoformat(),
        "signer_name": signature.signer_name,
        "signature_date": signature_date.strftime("%Y-%m-%d")
    }


@router.get("/contact/{contact_id}")
async def get_agreements_for_contact(contact_id: str):
    """Get all contingency agreements for a contact/job"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    agreements = await db.contingency_agreements.find(
        {"contact_id": contact_id},
        {"_id": 0, "agreement_text": 0}
    ).sort("created_at", -1).to_list(100)
    
    return {"agreements": agreements}


@router.get("/{agreement_id}")
async def get_agreement(agreement_id: str):
    """Get a specific agreement by ID"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    agreement = await db.contingency_agreements.find_one(
        {"id": agreement_id},
        {"_id": 0}
    )
    
    if not agreement:
        raise HTTPException(status_code=404, detail="Agreement not found")
    
    return agreement


@router.put("/{agreement_id}/void")
async def void_agreement(agreement_id: str):
    """Void an unsigned agreement"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    agreement = await db.contingency_agreements.find_one({"id": agreement_id})
    
    if not agreement:
        raise HTTPException(status_code=404, detail="Agreement not found")
    
    if agreement["status"] == "signed":
        raise HTTPException(status_code=400, detail="Cannot void a signed agreement")
    
    await db.contingency_agreements.update_one(
        {"id": agreement_id},
        {"$set": {
            "status": "voided",
            "voided_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {"success": True, "message": "Agreement voided"}


@router.post("/{agreement_id}/resend")
async def resend_agreement(agreement_id: str):
    """Resend an agreement with a new token and extended expiration"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    agreement = await db.contingency_agreements.find_one({"id": agreement_id})
    
    if not agreement:
        raise HTTPException(status_code=404, detail="Agreement not found")
    
    if agreement["status"] == "signed":
        raise HTTPException(status_code=400, detail="Cannot resend a signed agreement")
    
    # Generate new token and expiration
    new_token = secrets.token_urlsafe(32)
    new_expires_at = datetime.now(timezone.utc) + timedelta(days=14)
    
    await db.contingency_agreements.update_one(
        {"id": agreement_id},
        {"$set": {
            "token": new_token,
            "status": "sent",
            "sent_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": new_expires_at.isoformat(),
            "viewed_at": None,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {
        "success": True,
        "message": "Agreement resent with new link",
        "signing_url": f"/sign-agreement/{new_token}",
        "token": new_token
    }


@router.get("/rep/{rep_id}")
async def get_rep_agreements(rep_id: str, status: Optional[str] = None):
    """Get all agreements for a rep, optionally filtered by status"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    query = {"rep_id": rep_id}
    if status:
        query["status"] = status
    
    agreements = await db.contingency_agreements.find(
        query,
        {"_id": 0, "agreement_text": 0}
    ).sort("created_at", -1).to_list(100)
    
    return {"agreements": agreements}
