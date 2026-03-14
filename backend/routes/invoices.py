"""
Xactimate Invoice Templates Routes
Generate professional insurance claim and customer invoices with Xactimate line items
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone
from bson import ObjectId
import os
import json

router = APIRouter(prefix="/api/invoices", tags=["invoices"])

# Get database from server.py
def get_db():
    from server import db
    return db

# Import Xactimate codes from supplements
from routes.supplements import XACTIMATE_CODES

# ==================== MODELS ====================

class InvoiceLineItem(BaseModel):
    xactimate_code: str
    description: str
    quantity: float
    unit: str
    unit_price: float
    total: float
    category: Optional[str] = ""

class InvoiceCreate(BaseModel):
    job_id: str
    invoice_type: str  # "insurance" or "customer"
    line_items: List[InvoiceLineItem]
    # Claim info
    claim_number: Optional[str] = ""
    policy_number: Optional[str] = ""
    date_of_loss: Optional[str] = ""
    # Depreciation
    include_depreciation: bool = False
    depreciation_amount: float = 0
    # Notes
    notes: Optional[str] = ""
    terms: Optional[str] = ""

class InvoiceResponse(BaseModel):
    invoice_id: str
    invoice_number: str
    total_amount: float
    created_at: str

class SignatureData(BaseModel):
    signer_name: str
    signature_data: str  # Base64 encoded signature image or typed name
    signed_at: str

# ==================== INVOICE NUMBER GENERATION ====================

async def generate_invoice_number(invoice_type: str, db) -> str:
    """Generate unique invoice number"""
    year = datetime.now().year
    prefix = "INS" if invoice_type == "insurance" else "CUS"
    
    # Get count for this year
    count = await db.invoices.count_documents({
        "invoice_number": {"$regex": f"^{prefix}-{year}"}
    })
    
    return f"{prefix}-{year}-{str(count + 1).zfill(5)}"

# ==================== INVOICE TEMPLATES ====================

def generate_insurance_invoice_html(invoice: dict, job: dict) -> str:
    """Generate HTML for insurance claim invoice"""
    
    line_items_html = ""
    subtotal = 0
    
    for item in invoice.get("line_items", []):
        # Handle both legacy format and new format
        xact_code = item.get('xactimate_code', item.get('code', 'N/A'))
        unit = item.get('unit', '')
        quantity = item.get('quantity', 1)
        unit_price = item.get('unit_price', 0)
        total = item.get('total', quantity * unit_price)
        description = item.get('description', 'Item')
        
        line_items_html += f"""
        <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e5e5e5; font-family: monospace; font-size: 12px;">{xact_code}</td>
            <td style="padding: 8px; border-bottom: 1px solid #e5e5e5;">{description}</td>
            <td style="padding: 8px; border-bottom: 1px solid #e5e5e5; text-align: center;">{quantity} {unit}</td>
            <td style="padding: 8px; border-bottom: 1px solid #e5e5e5; text-align: right;">${unit_price:.2f}</td>
            <td style="padding: 8px; border-bottom: 1px solid #e5e5e5; text-align: right; font-weight: 600;">${total:.2f}</td>
        </tr>
        """
        subtotal += total
    
    # Use invoice total if available (for legacy invoices), otherwise calculated subtotal
    subtotal = invoice.get("subtotal", subtotal) or subtotal
    depreciation = invoice.get("depreciation_amount", 0)
    rcv = subtotal
    acv = subtotal - depreciation
    
    depreciation_section = ""
    if invoice.get("include_depreciation") and depreciation > 0:
        depreciation_section = f"""
        <tr>
            <td colspan="4" style="padding: 8px; text-align: right; color: #666;">Less Depreciation:</td>
            <td style="padding: 8px; text-align: right; color: #dc2626;">-${depreciation:.2f}</td>
        </tr>
        <tr>
            <td colspan="4" style="padding: 8px; text-align: right; font-weight: 600;">Actual Cash Value (ACV):</td>
            <td style="padding: 8px; text-align: right; font-weight: 600;">${acv:.2f}</td>
        </tr>
        """
    
    signature_section = ""
    if invoice.get("signature"):
        sig = invoice["signature"]
        signature_section = f"""
        <div style="margin-top: 40px; padding-top: 20px; border-top: 2px solid #e5e5e5;">
            <h3 style="margin-bottom: 15px; color: #333;">Authorization</h3>
            <div style="display: flex; justify-content: space-between;">
                <div>
                    <p style="margin: 0; color: #666; font-size: 12px;">Authorized By:</p>
                    <p style="margin: 5px 0; font-size: 18px; font-style: italic; font-family: cursive;">{sig.get('signer_name', '')}</p>
                    <div style="border-top: 1px solid #333; width: 200px; margin-top: 5px;"></div>
                </div>
                <div>
                    <p style="margin: 0; color: #666; font-size: 12px;">Date:</p>
                    <p style="margin: 5px 0;">{sig.get('signed_at', '')[:10]}</p>
                </div>
            </div>
        </div>
        """
    
    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Insurance Claim Invoice - {invoice.get('invoice_number', '')}</title>
    </head>
    <body style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; color: #333;">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 3px solid #E8563A;">
            <div>
                <h1 style="margin: 0; color: #E8563A; font-size: 28px;">FIRESTONE RESTORATIONS</h1>
                <p style="margin: 5px 0 0 0; color: #666; font-size: 14px;">Professional Roofing Services</p>
                <p style="margin: 5px 0 0 0; color: #666; font-size: 12px;">License #: ROC-12345</p>
            </div>
            <div style="text-align: right;">
                <h2 style="margin: 0; color: #333; font-size: 24px;">INSURANCE INVOICE</h2>
                <p style="margin: 5px 0; font-size: 14px;"><strong>Invoice #:</strong> {invoice.get('invoice_number', '')}</p>
                <p style="margin: 5px 0; font-size: 14px;"><strong>Date:</strong> {datetime.now().strftime('%B %d, %Y')}</p>
            </div>
        </div>
        
        <!-- Claim & Property Info -->
        <div style="display: flex; gap: 40px; margin-bottom: 30px;">
            <div style="flex: 1; background: #f8f8f8; padding: 15px; border-radius: 8px;">
                <h3 style="margin: 0 0 10px 0; color: #E8563A; font-size: 14px; text-transform: uppercase;">Claim Information</h3>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Claim #:</strong> {invoice.get('claim_number', 'N/A')}</p>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Policy #:</strong> {invoice.get('policy_number', 'N/A')}</p>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Date of Loss:</strong> {invoice.get('date_of_loss', 'N/A')}</p>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Insurance Co:</strong> {job.get('insurance_company', 'N/A')}</p>
            </div>
            <div style="flex: 1; background: #f8f8f8; padding: 15px; border-radius: 8px;">
                <h3 style="margin: 0 0 10px 0; color: #E8563A; font-size: 14px; text-transform: uppercase;">Property Information</h3>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Insured:</strong> {job.get('name', 'N/A')}</p>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Property:</strong> {job.get('address', 'N/A')}</p>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Phone:</strong> {job.get('phone', 'N/A')}</p>
                <p style="margin: 5px 0; font-size: 13px;"><strong>Email:</strong> {job.get('email', 'N/A')}</p>
            </div>
        </div>
        
        <!-- Line Items Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <thead>
                <tr style="background: #E8563A; color: white;">
                    <th style="padding: 12px 8px; text-align: left; font-size: 12px;">CODE</th>
                    <th style="padding: 12px 8px; text-align: left; font-size: 12px;">DESCRIPTION</th>
                    <th style="padding: 12px 8px; text-align: center; font-size: 12px;">QTY</th>
                    <th style="padding: 12px 8px; text-align: right; font-size: 12px;">UNIT PRICE</th>
                    <th style="padding: 12px 8px; text-align: right; font-size: 12px;">AMOUNT</th>
                </tr>
            </thead>
            <tbody>
                {line_items_html}
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="4" style="padding: 12px 8px; text-align: right; font-weight: 600; border-top: 2px solid #333;">Replacement Cost Value (RCV):</td>
                    <td style="padding: 12px 8px; text-align: right; font-weight: 600; border-top: 2px solid #333; font-size: 18px;">${rcv:.2f}</td>
                </tr>
                {depreciation_section}
            </tfoot>
        </table>
        
        <!-- Notes -->
        {f'<div style="margin-top: 20px; padding: 15px; background: #f8f8f8; border-radius: 8px;"><h4 style="margin: 0 0 10px 0;">Notes:</h4><p style="margin: 0; white-space: pre-wrap;">{invoice.get("notes", "")}</p></div>' if invoice.get("notes") else ''}
        
        <!-- Signature Section -->
        {signature_section}
        
        <!-- Footer -->
        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e5e5; text-align: center; color: #666; font-size: 12px;">
            <p style="margin: 5px 0;">Firestone Restorations | (555) 123-4567 | claims@firestoneroofing.com</p>
            <p style="margin: 5px 0;">All work performed in accordance with manufacturer specifications and local building codes.</p>
        </div>
    </body>
    </html>
    """
    
    return html

def generate_customer_invoice_html(invoice: dict, job: dict) -> str:
    """Generate HTML for customer invoice"""
    
    line_items_html = ""
    subtotal = 0
    
    for item in invoice.get("line_items", []):
        # Handle both legacy format (no unit field, no total field) and new format
        unit = item.get('unit', '')
        quantity = item.get('quantity', 1)
        unit_price = item.get('unit_price', 0)
        total = item.get('total', quantity * unit_price)
        description = item.get('description', 'Item')
        
        line_items_html += f"""
        <tr>
            <td style="padding: 10px; border-bottom: 1px solid #e5e5e5;">{description}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e5e5e5; text-align: center;">{quantity} {unit}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e5e5e5; text-align: right;">${unit_price:.2f}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e5e5e5; text-align: right; font-weight: 600;">${total:.2f}</td>
        </tr>
        """
        subtotal += total
    
    # Use invoice total if available (for legacy invoices), otherwise calculated subtotal
    subtotal = invoice.get("subtotal", subtotal) or subtotal
    amount_paid = job.get("amount_paid", 0)
    balance_due = subtotal - amount_paid
    
    signature_section = ""
    if invoice.get("signature"):
        sig = invoice["signature"]
        signature_section = f"""
        <div style="margin-top: 40px; padding-top: 20px; border-top: 2px solid #e5e5e5;">
            <h3 style="margin-bottom: 15px; color: #333;">Customer Acceptance</h3>
            <div style="display: flex; justify-content: space-between;">
                <div>
                    <p style="margin: 0; color: #666; font-size: 12px;">Customer Signature:</p>
                    <p style="margin: 5px 0; font-size: 18px; font-style: italic; font-family: cursive;">{sig.get('signer_name', '')}</p>
                    <div style="border-top: 1px solid #333; width: 200px; margin-top: 5px;"></div>
                </div>
                <div>
                    <p style="margin: 0; color: #666; font-size: 12px;">Date:</p>
                    <p style="margin: 5px 0;">{sig.get('signed_at', '')[:10]}</p>
                </div>
            </div>
        </div>
        """
    
    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Customer Invoice - {invoice.get('invoice_number', '')}</title>
    </head>
    <body style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; color: #333;">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 3px solid #E8563A;">
            <div>
                <h1 style="margin: 0; color: #E8563A; font-size: 28px;">FIRESTONE RESTORATIONS</h1>
                <p style="margin: 5px 0 0 0; color: #666; font-size: 14px;">Professional Roofing Services</p>
                <p style="margin: 5px 0 0 0; color: #666; font-size: 12px;">(555) 123-4567 | info@firestoneroofing.com</p>
            </div>
            <div style="text-align: right;">
                <h2 style="margin: 0; color: #333; font-size: 24px;">INVOICE</h2>
                <p style="margin: 5px 0; font-size: 14px;"><strong>Invoice #:</strong> {invoice.get('invoice_number', '')}</p>
                <p style="margin: 5px 0; font-size: 14px;"><strong>Date:</strong> {datetime.now().strftime('%B %d, %Y')}</p>
            </div>
        </div>
        
        <!-- Bill To -->
        <div style="margin-bottom: 30px; background: #f8f8f8; padding: 15px; border-radius: 8px;">
            <h3 style="margin: 0 0 10px 0; color: #E8563A; font-size: 14px; text-transform: uppercase;">Bill To</h3>
            <p style="margin: 5px 0; font-size: 16px; font-weight: 600;">{job.get('name', 'N/A')}</p>
            <p style="margin: 5px 0; font-size: 14px;">{job.get('address', 'N/A')}</p>
            <p style="margin: 5px 0; font-size: 14px;">{job.get('phone', '')} | {job.get('email', '')}</p>
        </div>
        
        <!-- Line Items Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <thead>
                <tr style="background: #E8563A; color: white;">
                    <th style="padding: 12px 10px; text-align: left;">DESCRIPTION</th>
                    <th style="padding: 12px 10px; text-align: center;">QTY</th>
                    <th style="padding: 12px 10px; text-align: right;">RATE</th>
                    <th style="padding: 12px 10px; text-align: right;">AMOUNT</th>
                </tr>
            </thead>
            <tbody>
                {line_items_html}
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="3" style="padding: 10px; text-align: right; font-weight: 600;">Subtotal:</td>
                    <td style="padding: 10px; text-align: right; font-weight: 600;">${subtotal:.2f}</td>
                </tr>
                <tr>
                    <td colspan="3" style="padding: 10px; text-align: right; color: #16a34a;">Amount Paid:</td>
                    <td style="padding: 10px; text-align: right; color: #16a34a;">-${amount_paid:.2f}</td>
                </tr>
                <tr style="background: #f8f8f8;">
                    <td colspan="3" style="padding: 12px 10px; text-align: right; font-weight: 700; font-size: 18px;">Balance Due:</td>
                    <td style="padding: 12px 10px; text-align: right; font-weight: 700; font-size: 18px; color: {'#dc2626' if balance_due > 0 else '#16a34a'};">${balance_due:.2f}</td>
                </tr>
            </tfoot>
        </table>
        
        <!-- Payment Terms -->
        <div style="margin-top: 20px; padding: 15px; background: #f0f9ff; border-left: 4px solid #0284c7; border-radius: 4px;">
            <h4 style="margin: 0 0 10px 0; color: #0284c7;">Payment Terms</h4>
            <p style="margin: 0; font-size: 13px;">{invoice.get('terms', 'Payment due upon receipt. We accept cash, check, and all major credit cards.')}</p>
        </div>
        
        <!-- Notes -->
        {f'<div style="margin-top: 20px; padding: 15px; background: #f8f8f8; border-radius: 8px;"><h4 style="margin: 0 0 10px 0;">Notes:</h4><p style="margin: 0; white-space: pre-wrap;">{invoice.get("notes", "")}</p></div>' if invoice.get("notes") else ''}
        
        <!-- Signature Section -->
        {signature_section}
        
        <!-- Footer -->
        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e5e5; text-align: center; color: #666; font-size: 12px;">
            <p style="margin: 5px 0;">Thank you for choosing Firestone Restorations!</p>
            <p style="margin: 5px 0;">Questions? Contact us at (555) 123-4567 or billing@firestoneroofing.com</p>
        </div>
    </body>
    </html>
    """
    
    return html

# ==================== API ENDPOINTS ====================

@router.post("/create")
async def create_invoice(data: InvoiceCreate):
    """Create a new invoice"""
    db = get_db()
    
    # Get job data
    job = await db.contacts.find_one({"_id": ObjectId(data.job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Generate invoice number
    invoice_number = await generate_invoice_number(data.invoice_type, db)
    
    # Calculate total
    total_amount = sum(item.total for item in data.line_items)
    
    # Create invoice document
    invoice_doc = {
        "invoice_number": invoice_number,
        "invoice_type": data.invoice_type,
        "job_id": data.job_id,
        "line_items": [item.dict() for item in data.line_items],
        "claim_number": data.claim_number,
        "policy_number": data.policy_number,
        "date_of_loss": data.date_of_loss,
        "include_depreciation": data.include_depreciation,
        "depreciation_amount": data.depreciation_amount,
        "notes": data.notes,
        "terms": data.terms,
        "total_amount": total_amount,
        "status": "draft",
        "signature": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": None  # TODO: Add user context
    }
    
    result = await db.invoices.insert_one(invoice_doc)
    
    return {
        "invoice_id": str(result.inserted_id),
        "invoice_number": invoice_number,
        "total_amount": total_amount,
        "created_at": invoice_doc["created_at"]
    }

@router.get("/{invoice_id}")
async def get_invoice(invoice_id: str):
    """Get invoice details"""
    db = get_db()
    
    invoice = await db.invoices.find_one({"_id": ObjectId(invoice_id)})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    invoice["id"] = str(invoice["_id"])
    del invoice["_id"]
    
    return invoice

@router.get("/job/{job_id}")
async def get_job_invoices(job_id: str):
    """Get all invoices for a job"""
    db = get_db()
    
    invoices = await db.invoices.find(
        {"job_id": job_id},
        {"_id": 1, "invoice_number": 1, "invoice_type": 1, "total_amount": 1, "status": 1, "created_at": 1}
    ).sort("created_at", -1).to_list(length=None)
    
    for inv in invoices:
        inv["id"] = str(inv["_id"])
        del inv["_id"]
    
    return {"invoices": invoices}

@router.post("/{invoice_id}/sign")
async def sign_invoice(invoice_id: str, signature: SignatureData):
    """Add digital signature to invoice"""
    db = get_db()
    
    result = await db.invoices.update_one(
        {"_id": ObjectId(invoice_id)},
        {
            "$set": {
                "signature": signature.dict(),
                "status": "signed",
                "signed_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    return {"success": True, "message": "Invoice signed successfully"}

@router.get("/{invoice_id}/html")
async def get_invoice_html(invoice_id: str):
    """Get invoice as HTML (for preview/PDF generation)"""
    db = get_db()
    
    try:
        invoice = await db.invoices.find_one({"_id": ObjectId(invoice_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid invoice ID format")
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    # Handle different invoice formats (legacy vs new)
    job = {}
    job_id = invoice.get("job_id") or invoice.get("contact_id")
    if job_id:
        try:
            # Try UUID format first (contacts use UUID)
            job = await db.contacts.find_one({"id": job_id})
            if not job:
                # Try ObjectId format
                job = await db.contacts.find_one({"_id": ObjectId(job_id)})
        except Exception:
            pass
    
    if not job:
        # Create job-like object from invoice data for legacy invoices
        job = {
            "name": invoice.get("customer_name", "Unknown"),
            "address": invoice.get("customer_address", ""),
            "phone": invoice.get("customer_phone", ""),
            "email": invoice.get("customer_email", "")
        }
    
    # Default to customer invoice type if not specified
    invoice_type = invoice.get("invoice_type", "customer")
    if invoice_type == "insurance":
        html = generate_insurance_invoice_html(invoice, job)
    else:
        html = generate_customer_invoice_html(invoice, job)
    
    return {"html": html}

@router.post("/{invoice_id}/send")
async def send_invoice_email(invoice_id: str, email_to: str, background_tasks: BackgroundTasks):
    """Send invoice via email"""
    db = get_db()
    
    invoice = await db.invoices.find_one({"_id": ObjectId(invoice_id)})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    # Get job for logging context
    job = await db.contacts.find_one({"_id": ObjectId(invoice["job_id"])})
    job_name = job.get("name", "Unknown") if job else "Unknown"
    
    # Log the email attempt
    await db.invoice_emails.insert_one({
        "invoice_id": invoice_id,
        "email_to": email_to,
        "invoice_type": invoice["invoice_type"],
        "invoice_number": invoice["invoice_number"],
        "job_name": job_name,
        "sent_at": datetime.now(timezone.utc).isoformat(),
        "status": "queued"
    })
    
    # TODO: Integrate with email service
    return {
        "success": True,
        "message": f"Invoice {invoice['invoice_number']} queued for delivery to {email_to}"
    }

@router.put("/{invoice_id}/status")
async def update_invoice_status(invoice_id: str, status: str):
    """Update invoice status"""
    db = get_db()
    
    valid_statuses = ["draft", "sent", "signed", "paid", "void"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    result = await db.invoices.update_one(
        {"_id": ObjectId(invoice_id)},
        {"$set": {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    return {"success": True, "status": status}

@router.get("/codes/lookup/{code}")
async def lookup_xactimate_code(code: str):
    """Look up Xactimate code details"""
    code_upper = code.upper()
    
    if code_upper in XACTIMATE_CODES:
        data = XACTIMATE_CODES[code_upper]
        return {
            "found": True,
            "code": code_upper,
            "description": data["description"],
            "unit": data["unit"],
            "base_price": data["base_price"],
            "category": data["category"]
        }
    
    return {"found": False, "code": code_upper}

@router.get("/codes/search")
async def search_codes_for_invoice(q: str = "", category: str = "", limit: int = 20):
    """Search Xactimate codes for invoice line items"""
    results = []
    
    for code, data in XACTIMATE_CODES.items():
        if q.lower() in code.lower() or q.lower() in data["description"].lower():
            if not category or data["category"].lower() == category.lower():
                results.append({
                    "code": code,
                    "description": data["description"],
                    "unit": data["unit"],
                    "base_price": data["base_price"],
                    "category": data["category"]
                })
                
                if len(results) >= limit:
                    break
    
    return {"results": results, "total": len(results)}

# ==================== INVOICE HISTORY & AGING REPORTS ====================

@router.get("/history/all")
async def get_all_invoices(
    status: Optional[str] = None,
    invoice_type: Optional[str] = None,
    limit: int = 100,
    skip: int = 0
):
    """Get all invoices with optional filtering"""
    db = get_db()
    
    query = {}
    if status:
        query["status"] = status
    if invoice_type:
        query["invoice_type"] = invoice_type
    
    invoices = await db.invoices.find(
        query,
        {"_id": 1, "invoice_number": 1, "invoice_type": 1, "job_id": 1, 
         "total_amount": 1, "status": 1, "created_at": 1, "signed_at": 1,
         "claim_number": 1, "include_depreciation": 1, "depreciation_amount": 1}
    ).sort("created_at", -1).skip(skip).limit(limit).to_list(length=limit)
    
    # Enrich with job data
    for inv in invoices:
        inv["id"] = str(inv["_id"])
        del inv["_id"]
        
        # Get job info
        job = await db.contacts.find_one({"_id": ObjectId(inv["job_id"])})
        if job:
            inv["customer_name"] = job.get("name", "Unknown")
            inv["address"] = job.get("address", "")
            inv["amount_paid"] = job.get("amount_paid", 0)
        else:
            inv["customer_name"] = "Unknown"
            inv["address"] = ""
            inv["amount_paid"] = 0
        
        # Calculate days outstanding
        created = datetime.fromisoformat(inv["created_at"].replace("Z", "+00:00"))
        days_old = (datetime.now(timezone.utc) - created).days
        inv["days_outstanding"] = days_old
        
        # Calculate aging bucket
        if days_old <= 30:
            inv["aging_bucket"] = "0-30"
        elif days_old <= 60:
            inv["aging_bucket"] = "31-60"
        elif days_old <= 90:
            inv["aging_bucket"] = "61-90"
        else:
            inv["aging_bucket"] = "90+"
    
    total_count = await db.invoices.count_documents(query)
    
    return {
        "invoices": invoices,
        "total": total_count,
        "limit": limit,
        "skip": skip
    }

@router.get("/history/aging-report")
async def get_aging_report():
    """Get aging report summary for all outstanding invoices"""
    db = get_db()
    
    # Get all non-paid, non-void invoices
    invoices = await db.invoices.find(
        {"status": {"$nin": ["paid", "void"]}},
        {"_id": 1, "total_amount": 1, "created_at": 1, "status": 1, "job_id": 1}
    ).to_list(length=None)
    
    # Initialize aging buckets
    aging = {
        "0-30": {"count": 0, "amount": 0, "invoices": []},
        "31-60": {"count": 0, "amount": 0, "invoices": []},
        "61-90": {"count": 0, "amount": 0, "invoices": []},
        "90+": {"count": 0, "amount": 0, "invoices": []}
    }
    
    total_outstanding = 0
    
    for inv in invoices:
        created = datetime.fromisoformat(inv["created_at"].replace("Z", "+00:00"))
        days_old = (datetime.now(timezone.utc) - created).days
        amount = inv.get("total_amount", 0)
        total_outstanding += amount
        
        # Get customer name
        job = await db.contacts.find_one({"_id": ObjectId(inv["job_id"])})
        customer_name = job.get("name", "Unknown") if job else "Unknown"
        
        inv_summary = {
            "id": str(inv["_id"]),
            "amount": amount,
            "days_old": days_old,
            "customer_name": customer_name,
            "status": inv.get("status", "draft")
        }
        
        if days_old <= 30:
            aging["0-30"]["count"] += 1
            aging["0-30"]["amount"] += amount
            aging["0-30"]["invoices"].append(inv_summary)
        elif days_old <= 60:
            aging["31-60"]["count"] += 1
            aging["31-60"]["amount"] += amount
            aging["31-60"]["invoices"].append(inv_summary)
        elif days_old <= 90:
            aging["61-90"]["count"] += 1
            aging["61-90"]["amount"] += amount
            aging["61-90"]["invoices"].append(inv_summary)
        else:
            aging["90+"]["count"] += 1
            aging["90+"]["amount"] += amount
            aging["90+"]["invoices"].append(inv_summary)
    
    return {
        "aging": aging,
        "total_outstanding": total_outstanding,
        "total_invoices": len(invoices),
        "generated_at": datetime.now(timezone.utc).isoformat()
    }

@router.get("/history/summary")
async def get_invoice_summary():
    """Get invoice summary stats"""
    db = get_db()
    
    # Count by status
    statuses = ["draft", "sent", "signed", "paid", "void"]
    by_status = {}
    for status in statuses:
        count = await db.invoices.count_documents({"status": status})
        total = 0
        invoices = await db.invoices.find({"status": status}, {"total_amount": 1}).to_list(length=None)
        for inv in invoices:
            total += inv.get("total_amount", 0)
        by_status[status] = {"count": count, "total": total}
    
    # Count by type
    by_type = {
        "insurance": await db.invoices.count_documents({"invoice_type": "insurance"}),
        "customer": await db.invoices.count_documents({"invoice_type": "customer"})
    }
    
    # This month stats
    start_of_month = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    this_month_invoices = await db.invoices.find({
        "created_at": {"$gte": start_of_month.isoformat()}
    }).to_list(length=None)
    this_month_total = sum(inv.get("total_amount", 0) for inv in this_month_invoices)
    this_month_paid = sum(
        inv.get("total_amount", 0) 
        for inv in this_month_invoices 
        if inv.get("status") == "paid"
    )
    
    return {
        "by_status": by_status,
        "by_type": by_type,
        "this_month": {
            "count": len(this_month_invoices),
            "total": this_month_total,
            "paid": this_month_paid
        },
        "total_invoices": await db.invoices.count_documents({})
    }

@router.post("/{invoice_id}/mark-paid")
async def mark_invoice_paid(invoice_id: str, amount_paid: Optional[float] = None):
    """Mark an invoice as paid"""
    db = get_db()
    
    try:
        invoice = await db.invoices.find_one({"_id": ObjectId(invoice_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid invoice ID format")
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    # Update invoice status
    await db.invoices.update_one(
        {"_id": ObjectId(invoice_id)},
        {
            "$set": {
                "status": "paid",
                "paid_at": datetime.now(timezone.utc).isoformat(),
                "amount_paid": amount_paid or invoice.get("total_amount", 0)
            }
        }
    )
    
    # Update job's amount_paid if provided
    if amount_paid and invoice.get("job_id"):
        await db.contacts.update_one(
            {"_id": ObjectId(invoice["job_id"])},
            {"$inc": {"amount_paid": amount_paid}}
        )
    
    return {"success": True, "message": "Invoice marked as paid"}

@router.post("/{invoice_id}/resend")
async def resend_invoice(invoice_id: str, email_to: str, background_tasks: BackgroundTasks):
    """Resend an existing invoice"""
    db = get_db()
    
    invoice = await db.invoices.find_one({"_id": ObjectId(invoice_id)})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    # Log resend attempt
    await db.invoice_emails.insert_one({
        "invoice_id": invoice_id,
        "email_to": email_to,
        "invoice_number": invoice.get("invoice_number"),
        "action": "resend",
        "sent_at": datetime.now(timezone.utc).isoformat(),
        "status": "queued"
    })
    
    # Update invoice status if it was draft
    if invoice.get("status") == "draft":
        await db.invoices.update_one(
            {"_id": ObjectId(invoice_id)},
            {"$set": {"status": "sent", "sent_at": datetime.now(timezone.utc).isoformat()}}
        )
    
    return {"success": True, "message": f"Invoice resent to {email_to}"}
