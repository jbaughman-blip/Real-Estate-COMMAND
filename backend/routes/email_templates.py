"""
Email Templates Routes
Manage email templates for common communications
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/email-templates", tags=["Email Templates"])

# Database reference
db = None

def set_db(database):
    global db
    db = database


# Default templates
DEFAULT_TEMPLATES = [
    {
        "id": "follow_up_quote",
        "name": "Quote Follow-Up",
        "category": "sales",
        "subject": "Following Up on Your Roofing Quote - {customer_name}",
        "body": """Hi {customer_name},

I hope this email finds you well! I wanted to follow up on the roofing quote we discussed.

Here's a quick summary:
- Estimate: {estimate_amount}
- Scope: {scope}

I'm available to answer any questions you might have or schedule a time to discuss next steps.

Would you have time for a quick call this week?

Best regards,
{rep_name}
Firestone Roofing
{rep_phone}""",
        "variables": ["customer_name", "estimate_amount", "scope", "rep_name", "rep_phone"],
        "is_default": True
    },
    {
        "id": "appointment_confirmation",
        "name": "Appointment Confirmation",
        "category": "scheduling",
        "subject": "Appointment Confirmed - {date} at {time}",
        "body": """Hi {customer_name},

This is a confirmation for your upcoming appointment:

Date: {date}
Time: {time}
Address: {address}

What to expect:
- A thorough roof inspection
- Detailed explanation of any findings
- No-obligation estimate if repairs are needed

If you need to reschedule, please let me know at least 24 hours in advance.

See you soon!

{rep_name}
Firestone Roofing
{rep_phone}""",
        "variables": ["customer_name", "date", "time", "address", "rep_name", "rep_phone"],
        "is_default": True
    },
    {
        "id": "thank_you_signed",
        "name": "Thank You - Contract Signed",
        "category": "sales",
        "subject": "Thank You for Choosing Firestone Roofing!",
        "body": """Hi {customer_name},

Thank you for choosing Firestone Roofing for your {project_type} project!

We're excited to work with you. Here's what happens next:

1. Our project coordinator will reach out within 24-48 hours
2. We'll schedule your installation date
3. You'll receive a detailed timeline and preparation instructions

Your Project Details:
- Contract Amount: {contract_amount}
- Project Type: {project_type}
- Estimated Start: {start_date}

If you have any questions in the meantime, don't hesitate to reach out.

Welcome to the Firestone family!

{rep_name}
Firestone Roofing
{rep_phone}""",
        "variables": ["customer_name", "project_type", "contract_amount", "start_date", "rep_name", "rep_phone"],
        "is_default": True
    },
    {
        "id": "no_response_followup",
        "name": "No Response Follow-Up",
        "category": "sales",
        "subject": "Still interested in your roofing project?",
        "body": """Hi {customer_name},

I wanted to reach out one more time regarding your roofing project.

I understand life gets busy, so I wanted to make sure you had all the information you need to make a decision.

Quick reminder of what we discussed:
- Your roof showed signs of {issue_summary}
- Estimated repair/replacement: {estimate_amount}
- We can usually schedule within {timeline}

If your situation has changed or you have questions, I'm happy to chat. If you've decided to go in a different direction, no worries at all - I appreciate your time!

Best,
{rep_name}
{rep_phone}""",
        "variables": ["customer_name", "issue_summary", "estimate_amount", "timeline", "rep_name", "rep_phone"],
        "is_default": True
    },
    {
        "id": "insurance_claim_update",
        "name": "Insurance Claim Update",
        "category": "insurance",
        "subject": "Update on Your Insurance Claim - {claim_number}",
        "body": """Hi {customer_name},

I wanted to give you an update on your insurance claim:

Claim Number: {claim_number}
Insurance Company: {insurance_company}
Status: {claim_status}

{status_details}

Next Steps:
{next_steps}

If you have any questions or need me to contact your insurance company on your behalf, let me know.

{rep_name}
Firestone Roofing
{rep_phone}""",
        "variables": ["customer_name", "claim_number", "insurance_company", "claim_status", "status_details", "next_steps", "rep_name", "rep_phone"],
        "is_default": True
    },
    {
        "id": "installation_scheduled",
        "name": "Installation Scheduled",
        "category": "scheduling",
        "subject": "Your Roof Installation is Scheduled! - {install_date}",
        "body": """Hi {customer_name},

Great news! Your roof installation has been scheduled:

Installation Date: {install_date}
Estimated Duration: {duration}
Crew Lead: {crew_lead}

Before Installation Day:
- Please move vehicles from the driveway
- Secure any loose items in your yard
- Let us know if you have pets that need to be secured

Day of Installation:
- Our crew will arrive around 7:00 AM
- We'll knock on your door when we arrive
- You don't need to be home, but we'll keep you updated via text

Questions? Give me a call anytime.

{rep_name}
Firestone Roofing
{rep_phone}""",
        "variables": ["customer_name", "install_date", "duration", "crew_lead", "rep_name", "rep_phone"],
        "is_default": True
    },
    {
        "id": "job_complete_review",
        "name": "Job Complete - Review Request",
        "category": "post_sale",
        "subject": "How did we do? Your feedback matters!",
        "body": """Hi {customer_name},

Your roof project is complete! We hope you're thrilled with your new roof.

If you have a moment, we'd really appreciate your feedback:

Leave a Google Review: {google_review_link}
Leave a Facebook Review: {facebook_review_link}

Your review helps other homeowners find quality roofing services, and it means the world to our team.

As a thank you, we're entering everyone who leaves a review into our monthly $100 gift card drawing!

If you have any concerns about the work, please reach out to me directly - I want to make sure you're 100% satisfied.

Thank you for choosing Firestone Roofing!

{rep_name}
{rep_phone}""",
        "variables": ["customer_name", "google_review_link", "facebook_review_link", "rep_name", "rep_phone"],
        "is_default": True
    },
    {
        "id": "referral_thank_you",
        "name": "Referral Thank You",
        "category": "post_sale",
        "subject": "Thank You for the Referral!",
        "body": """Hi {customer_name},

I just wanted to reach out and say THANK YOU for referring {referred_name} to us!

Referrals from happy customers like you are the best compliment we can receive. We'll take great care of them, just like we did for you.

As a token of our appreciation, you'll receive a {referral_bonus} once their project is complete!

If you know anyone else who might need roofing services, we'd love to help them too.

Thanks again!

{rep_name}
Firestone Roofing
{rep_phone}""",
        "variables": ["customer_name", "referred_name", "referral_bonus", "rep_name", "rep_phone"],
        "is_default": True
    },
    # Insurance Carrier Templates
    {
        "id": "claim_status_followup",
        "name": "Claim Status Follow-Up",
        "category": "insurance",
        "subject": "Claim Status Inquiry - {customer_name} - Claim #{claim_number}",
        "body": """Dear {adjuster_name},

I hope this message finds you well. I am writing to inquire about the current status of the insurance claim referenced above.

Claim Details:
- Policyholder: {customer_name}
- Claim Number: {claim_number}
- Date of Loss: {date_of_loss}
- Property Address: {property_address}

We submitted the required documentation on {submission_date} and wanted to follow up on the claim's progress. If there are any additional documents or information needed to expedite the review process, please do not hesitate to let me know.

I am available at your earliest convenience to discuss any questions or concerns you may have.

Thank you for your time and attention to this matter.

Best regards,
{rep_name}
{company_name}
{rep_phone}
{rep_email}""",
        "variables": ["adjuster_name", "customer_name", "claim_number", "date_of_loss", "property_address", "submission_date", "rep_name", "company_name", "rep_phone", "rep_email"],
        "is_default": True
    },
    {
        "id": "supplement_request",
        "name": "Supplement Request",
        "category": "insurance",
        "subject": "Supplement Request - {customer_name} - Claim #{claim_number}",
        "body": """Dear {adjuster_name},

I hope this email finds you well. I am writing to submit a supplement request for the above-referenced claim.

Claim Information:
- Policyholder: {customer_name}
- Claim Number: {claim_number}
- Property Address: {property_address}

During our detailed inspection and the course of repairs, we have identified additional damages that were not included in the original scope of work. These items are necessary to restore the property to its pre-loss condition.

Additional Items Identified:
{supplement_items}

Total Supplement Amount: {supplement_amount}

I have attached supporting documentation including photographs and measurements for your review. We respectfully request your consideration of this supplement to ensure the homeowner receives the coverage they are entitled to under their policy.

Please feel free to contact me if you would like to schedule an on-site meeting or require any additional information.

Thank you for your prompt attention to this matter.

Best regards,
{rep_name}
{company_name}
{rep_phone}
{rep_email}""",
        "variables": ["adjuster_name", "customer_name", "claim_number", "property_address", "supplement_items", "supplement_amount", "rep_name", "company_name", "rep_phone", "rep_email"],
        "is_default": True
    },
    {
        "id": "scope_of_work_submission",
        "name": "Scope of Work Submission",
        "category": "insurance",
        "subject": "Scope of Work Submission - {customer_name} - Claim #{claim_number}",
        "body": """Dear {adjuster_name},

I hope this message finds you well. Please find attached the complete scope of work for the above-referenced property damage claim.

Claim Details:
- Policyholder: {customer_name}
- Claim Number: {claim_number}
- Property Address: {property_address}
- Date of Inspection: {inspection_date}

Scope Summary:
{scope_summary}

Estimated Total: {estimate_total}

The attached documentation includes:
- Detailed line-item estimate
- Photo documentation of all damages
- Measurements and diagrams
- Material specifications

We have prepared this scope in accordance with industry standards and local building codes. All work outlined is necessary to restore the property to its pre-loss condition.

Please review the attached materials at your convenience. I am available to discuss any questions or to schedule an on-site meeting if needed.

Thank you for your time and consideration.

Best regards,
{rep_name}
{company_name}
{rep_phone}
{rep_email}""",
        "variables": ["adjuster_name", "customer_name", "claim_number", "property_address", "inspection_date", "scope_summary", "estimate_total", "rep_name", "company_name", "rep_phone", "rep_email"],
        "is_default": True
    },
    {
        "id": "certificate_of_completion",
        "name": "Certificate of Completion",
        "category": "insurance",
        "subject": "Certificate of Completion - {customer_name} - Claim #{claim_number}",
        "body": """Dear {adjuster_name},

I am pleased to inform you that all work has been successfully completed for the above-referenced claim.

Project Completion Details:
- Policyholder: {customer_name}
- Claim Number: {claim_number}
- Property Address: {property_address}
- Completion Date: {completion_date}

Work Completed:
{work_summary}

Final Invoice Amount: {final_amount}

The attached documentation includes:
- Certificate of Completion (signed by homeowner)
- Final inspection photographs
- Warranty documentation
- Final invoice

The homeowner has inspected and approved all completed work. The property has been restored to its pre-loss condition in accordance with the approved scope.

Please process the final payment at your earliest convenience. If you require any additional documentation or have any questions, please do not hesitate to contact me.

Thank you for your partnership throughout this project.

Best regards,
{rep_name}
{company_name}
{rep_phone}
{rep_email}""",
        "variables": ["adjuster_name", "customer_name", "claim_number", "property_address", "completion_date", "work_summary", "final_amount", "rep_name", "company_name", "rep_phone", "rep_email"],
        "is_default": True
    },
    {
        "id": "welcome_new_customer",
        "name": "Welcome Email - New Customer",
        "category": "sales",
        "subject": "Welcome to {company_name} - We're Excited to Work With You!",
        "body": """Dear {customer_name},

Thank you for choosing {company_name} for your roofing needs! We are truly honored to have the opportunity to serve you and your family.

My name is {rep_name}, and I will be your dedicated point of contact throughout your project. I want to personally welcome you and let you know that we are committed to providing you with exceptional service and quality workmanship.

Here's what you can expect from us:

1. Clear Communication - I will keep you informed at every step of the process
2. Quality Materials - We use only the highest quality roofing materials
3. Expert Installation - Our skilled crews take pride in their craftsmanship
4. Warranty Protection - Your investment is protected by our comprehensive warranty

Your Next Steps:
{next_steps}

If you have any questions at any time, please don't hesitate to reach out. You can contact me directly at {rep_phone} or reply to this email.

Thank you again for trusting us with your home. We look forward to exceeding your expectations!

Warm regards,
{rep_name}
{company_name}
{rep_phone}
{rep_email}""",
        "variables": ["customer_name", "company_name", "rep_name", "next_steps", "rep_phone", "rep_email"],
        "is_default": True
    }
]


class EmailTemplateCreate(BaseModel):
    name: str
    category: str  # sales, scheduling, insurance, post_sale, custom
    subject: str
    body: str
    variables: List[str] = []


class EmailTemplateUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    subject: Optional[str] = None
    body: Optional[str] = None
    variables: Optional[List[str]] = None


# ==================== ENDPOINTS ====================

@router.get("/")
async def get_templates(category: Optional[str] = None):
    """Get all email templates"""
    if db is None:
        # Return default templates if no DB
        templates = DEFAULT_TEMPLATES
        if category:
            templates = [t for t in templates if t["category"] == category]
        return {"templates": templates}
    
    # Get custom templates from DB
    query = {}
    if category:
        query["category"] = category
    
    custom_templates = await db.email_templates.find(query, {"_id": 0}).to_list(length=100)
    
    # Merge with defaults (custom templates override defaults with same ID)
    custom_ids = {t["id"] for t in custom_templates}
    templates = [t for t in DEFAULT_TEMPLATES if t["id"] not in custom_ids]
    templates.extend(custom_templates)
    
    if category:
        templates = [t for t in templates if t.get("category") == category]
    
    # Sort by category then name
    templates.sort(key=lambda x: (x.get("category", ""), x.get("name", "")))
    
    return {"templates": templates}


@router.get("/categories")
async def get_categories():
    """Get available template categories"""
    return {
        "categories": [
            {"id": "sales", "name": "Sales", "description": "Follow-ups, quotes, proposals"},
            {"id": "scheduling", "name": "Scheduling", "description": "Appointments, installations"},
            {"id": "insurance", "name": "Insurance", "description": "Claims, adjusters, documentation"},
            {"id": "post_sale", "name": "Post-Sale", "description": "Thank you, reviews, referrals"},
            {"id": "custom", "name": "Custom", "description": "Your custom templates"}
        ]
    }


@router.get("/{template_id}")
async def get_template(template_id: str):
    """Get a specific template by ID"""
    if db is None:
        template = next((t for t in DEFAULT_TEMPLATES if t["id"] == template_id), None)
        if not template:
            raise HTTPException(status_code=404, detail="Template not found")
        return template
    
    # Check custom templates first
    template = await db.email_templates.find_one({"id": template_id}, {"_id": 0})
    
    # Fall back to defaults
    if not template:
        template = next((t for t in DEFAULT_TEMPLATES if t["id"] == template_id), None)
    
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    return template


@router.post("/")
async def create_template(data: EmailTemplateCreate):
    """Create a new custom email template"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    # Generate ID from name
    template_id = data.name.lower().replace(" ", "_").replace("-", "_")
    
    # Check if ID already exists
    existing = await db.email_templates.find_one({"id": template_id})
    if existing:
        raise HTTPException(status_code=400, detail="Template with this name already exists")
    
    template = {
        "id": template_id,
        "name": data.name,
        "category": data.category,
        "subject": data.subject,
        "body": data.body,
        "variables": data.variables,
        "is_default": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.email_templates.insert_one(template)
    
    # Remove _id for response
    template.pop("_id", None)
    
    return {"success": True, "template": template}


@router.put("/{template_id}")
async def update_template(template_id: str, data: EmailTemplateUpdate):
    """Update an existing template (creates custom version of default if needed)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    # Check if it's a default template being customized
    default_template = next((t for t in DEFAULT_TEMPLATES if t["id"] == template_id), None)
    existing = await db.email_templates.find_one({"id": template_id})
    
    if not existing and not default_template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    if existing:
        # Update existing custom template
        await db.email_templates.update_one(
            {"id": template_id},
            {"$set": update_data}
        )
    else:
        # Create custom version of default template
        template = {**default_template, **update_data}
        template["is_default"] = False
        template["created_at"] = datetime.now(timezone.utc).isoformat()
        await db.email_templates.insert_one(template)
    
    # Get updated template
    updated = await db.email_templates.find_one({"id": template_id}, {"_id": 0})
    
    return {"success": True, "template": updated}


@router.delete("/{template_id}")
async def delete_template(template_id: str):
    """Delete a custom template (cannot delete default templates)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    # Check if it's a default template
    is_default = any(t["id"] == template_id for t in DEFAULT_TEMPLATES)
    if is_default:
        # Just remove the custom version, revert to default
        result = await db.email_templates.delete_one({"id": template_id})
        if result.deleted_count > 0:
            return {"success": True, "message": "Custom version deleted, reverted to default"}
        else:
            raise HTTPException(status_code=400, detail="Cannot delete default templates")
    
    result = await db.email_templates.delete_one({"id": template_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Template not found")
    
    return {"success": True, "message": "Template deleted"}


@router.post("/render")
async def render_template(template_id: str, variables: dict):
    """Render a template with provided variables"""
    # Get template
    template = None
    if db is not None:
        template = await db.email_templates.find_one({"id": template_id}, {"_id": 0})
    
    if not template:
        template = next((t for t in DEFAULT_TEMPLATES if t["id"] == template_id), None)
    
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    try:
        rendered_subject = template["subject"]
        rendered_body = template["body"]
        
        for key, value in variables.items():
            placeholder = "{" + key + "}"
            rendered_subject = rendered_subject.replace(placeholder, str(value or ""))
            rendered_body = rendered_body.replace(placeholder, str(value or ""))
        
        return {
            "subject": rendered_subject,
            "body": rendered_body,
            "template_id": template_id,
            "template_name": template["name"]
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error rendering template: {str(e)}")
