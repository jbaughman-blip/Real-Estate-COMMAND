"""
Smart Supplement Automation Routes
Compares insurance carrier approved scope against field conditions and generates supplement requests
Uses Claude AI for intelligent comparison with RCO codes, IRC codes, and property claim law references
"""
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os
import json
import base64
import re
from io import BytesIO

router = APIRouter(prefix="/api/supplements", tags=["supplements"])

# Get database from server.py
def get_db():
    from server import db
    return db

# ==================== XACTIMATE LINE ITEMS DATABASE ====================

# Common roofing Xactimate codes with RCO/IRC justifications
XACTIMATE_CODES = {
    # Roofing
    "RFG200": {"description": "Remove roofing - Composition shingle", "unit": "SQ", "base_price": 45.00, "category": "Roofing"},
    "RFG202": {"description": "Roofing - 3 tab 25 year shingle", "unit": "SQ", "base_price": 185.00, "category": "Roofing"},
    "RFG204": {"description": "Roofing - Architectural/laminated shingle", "unit": "SQ", "base_price": 225.00, "category": "Roofing"},
    "RFG206": {"description": "Roofing - Premium architectural shingle", "unit": "SQ", "base_price": 285.00, "category": "Roofing"},
    "RFG208": {"description": "Ridge cap - Laminated shingle", "unit": "LF", "base_price": 4.50, "category": "Roofing"},
    "RFG210": {"description": "Starter strip", "unit": "LF", "base_price": 2.75, "category": "Roofing"},
    "RFG212": {"description": "Hip & ridge ventilation", "unit": "LF", "base_price": 8.50, "category": "Roofing"},
    "RFG214": {"description": "Ice & water shield", "unit": "SQ", "base_price": 125.00, "category": "Roofing"},
    "RFG216": {"description": "Synthetic underlayment", "unit": "SQ", "base_price": 35.00, "category": "Roofing"},
    "RFG218": {"description": "Felt underlayment - 15#", "unit": "SQ", "base_price": 18.00, "category": "Roofing"},
    "RFG220": {"description": "Drip edge - Aluminum", "unit": "LF", "base_price": 3.25, "category": "Roofing"},
    "RFG222": {"description": "Pipe jack/boot - Replacement", "unit": "EA", "base_price": 45.00, "category": "Roofing"},
    "RFG224": {"description": "Step flashing", "unit": "EA", "base_price": 8.50, "category": "Roofing"},
    "RFG226": {"description": "Valley metal", "unit": "LF", "base_price": 12.00, "category": "Roofing"},
    "RFG228": {"description": "Chimney flashing - Complete", "unit": "EA", "base_price": 350.00, "category": "Roofing"},
    "RFG230": {"description": "Skylight flashing kit", "unit": "EA", "base_price": 185.00, "category": "Roofing"},
    
    # Decking/Sheathing
    "DRY200": {"description": "Plywood - CDX 1/2\"", "unit": "SF", "base_price": 2.85, "category": "Decking"},
    "DRY202": {"description": "Plywood - CDX 5/8\"", "unit": "SF", "base_price": 3.25, "category": "Decking"},
    "DRY204": {"description": "Plywood - CDX 3/4\"", "unit": "SF", "base_price": 3.75, "category": "Decking"},
    "DRY206": {"description": "OSB sheathing - 7/16\"", "unit": "SF", "base_price": 2.25, "category": "Decking"},
    "DRY208": {"description": "OSB sheathing - 1/2\"", "unit": "SF", "base_price": 2.50, "category": "Decking"},
    "DRY210": {"description": "Fascia board - 1x6", "unit": "LF", "base_price": 4.50, "category": "Decking"},
    "DRY212": {"description": "Fascia board - 1x8", "unit": "LF", "base_price": 5.50, "category": "Decking"},
    "DRY214": {"description": "Soffit - Vinyl", "unit": "SF", "base_price": 8.50, "category": "Decking"},
    "DRY220": {"description": "Rotten wood replacement", "unit": "SF", "base_price": 12.00, "category": "Decking"},
    
    # Ventilation
    "VNT200": {"description": "Ridge vent - Shingle over", "unit": "LF", "base_price": 12.00, "category": "Ventilation"},
    "VNT202": {"description": "Roof louver - Aluminum", "unit": "EA", "base_price": 65.00, "category": "Ventilation"},
    "VNT204": {"description": "Power attic ventilator", "unit": "EA", "base_price": 285.00, "category": "Ventilation"},
    "VNT206": {"description": "Soffit vent - Continuous", "unit": "LF", "base_price": 6.50, "category": "Ventilation"},
    "VNT208": {"description": "Turbine vent", "unit": "EA", "base_price": 125.00, "category": "Ventilation"},
    
    # Gutters
    "GTR200": {"description": "Gutter - Aluminum 5\"", "unit": "LF", "base_price": 8.50, "category": "Gutters"},
    "GTR202": {"description": "Gutter - Aluminum 6\"", "unit": "LF", "base_price": 10.50, "category": "Gutters"},
    "GTR204": {"description": "Downspout - Aluminum 2x3", "unit": "LF", "base_price": 6.00, "category": "Gutters"},
    "GTR206": {"description": "Downspout - Aluminum 3x4", "unit": "LF", "base_price": 7.50, "category": "Gutters"},
    "GTR208": {"description": "Gutter guard - Mesh", "unit": "LF", "base_price": 8.00, "category": "Gutters"},
    
    # Labor/Access
    "LAB200": {"description": "Steep roof charge (7/12-9/12)", "unit": "SQ", "base_price": 35.00, "category": "Labor"},
    "LAB202": {"description": "Steep roof charge (10/12-12/12)", "unit": "SQ", "base_price": 65.00, "category": "Labor"},
    "LAB204": {"description": "High work charge (2-3 story)", "unit": "SQ", "base_price": 45.00, "category": "Labor"},
    "LAB206": {"description": "Access charge - Limited", "unit": "EA", "base_price": 250.00, "category": "Labor"},
    "LAB208": {"description": "Detach & reset - Solar panels", "unit": "EA", "base_price": 450.00, "category": "Labor"},
    "LAB210": {"description": "Debris removal & haul off", "unit": "EA", "base_price": 350.00, "category": "Labor"},
}

# RCO & IRC Code References for justifications
CODE_REFERENCES = {
    "ice_water_shield": {
        "codes": ["IRC R905.1.2", "RCO 2018 R905.2.7.1"],
        "justification": "Ice barrier membrane required in areas with historic January mean temperature of 25°F or less, and at all valleys, around roof penetrations, and eave edges."
    },
    "underlayment": {
        "codes": ["IRC R905.1.1", "RCO R905.2.7"],
        "justification": "Underlayment shall be applied to the entire roof deck per manufacturer specifications and local building codes."
    },
    "drip_edge": {
        "codes": ["IRC R905.2.8.5", "NRCA Guidelines"],
        "justification": "Drip edges shall be provided at eaves and gables to direct water away from fascias and into gutters."
    },
    "ventilation": {
        "codes": ["IRC R806.1", "RCO R806.2"],
        "justification": "Minimum 1 SF of net free ventilating area per 150 SF of attic floor space required. Balanced intake and exhaust ventilation mandatory."
    },
    "decking": {
        "codes": ["IRC R803.1", "RCO R803.2.1"],
        "justification": "Roof sheathing shall conform to requirements of IRC Table R503.2.1.1. Damaged or rotten decking must be replaced to maintain structural integrity."
    },
    "flashing": {
        "codes": ["IRC R905.2.8", "RCO R905.2.8.3"],
        "justification": "Flashings shall be installed at wall and roof intersections, wherever there is a change in roof slope or direction, and around roof openings."
    },
    "steep_charge": {
        "codes": ["OSHA 1926.501", "Industry Standard"],
        "justification": "Additional labor and safety equipment required for roof pitches exceeding 6/12. OSHA requires fall protection systems for work at heights over 6 feet with steep slopes."
    },
    "matching": {
        "codes": ["Property Claim Law - Uniformity Doctrine"],
        "justification": "When repair materials are no longer available or cannot reasonably match the existing materials in color, size, or quality, replacement of the entire surface is warranted to maintain uniform appearance."
    }
}

# ==================== MODELS ====================

class InsuranceScopeItem(BaseModel):
    code: str
    description: str
    quantity: float
    unit: str
    unit_price: float
    total: float

class FieldCondition(BaseModel):
    item: str
    measurement: Optional[float] = None
    unit: Optional[str] = None
    damage_notes: str
    photo_urls: List[str] = []

class SupplementRequest(BaseModel):
    job_id: str
    insurance_scope: List[InsuranceScopeItem]
    field_conditions: List[FieldCondition]
    roof_details: Dict[str, Any] = {}

class SupplementLineItem(BaseModel):
    xactimate_code: str
    description: str
    quantity: float
    unit: str
    unit_price: float
    total: float
    justification: str
    code_references: List[str]
    supporting_photos: List[str] = []

class SupplementResponse(BaseModel):
    supplement_items: List[SupplementLineItem]
    total_supplement_amount: float
    summary: str
    letter_content: str

# ==================== PDF PARSING ====================

async def parse_insurance_scope_pdf(file_content: bytes) -> List[dict]:
    """Parse insurance scope PDF to extract line items"""
    try:
        import fitz  # PyMuPDF
        
        pdf = fitz.open(stream=file_content, filetype="pdf")
        text = ""
        for page in pdf:
            text += page.get_text()
        pdf.close()
        
        # Extract line items using regex patterns for Xactimate format
        items = []
        
        # Pattern for Xactimate line items: CODE Description Qty Unit Price Total
        pattern = r'([A-Z]{3}\d{3})\s+(.+?)\s+(\d+\.?\d*)\s+(SF|SQ|LF|EA)\s+\$?([\d,]+\.?\d*)\s+\$?([\d,]+\.?\d*)'
        matches = re.findall(pattern, text, re.IGNORECASE)
        
        for match in matches:
            items.append({
                "code": match[0].upper(),
                "description": match[1].strip(),
                "quantity": float(match[2]),
                "unit": match[3].upper(),
                "unit_price": float(match[4].replace(",", "")),
                "total": float(match[5].replace(",", ""))
            })
        
        return items
        
    except Exception as e:
        print(f"PDF parsing error: {e}")
        return []

# ==================== AI COMPARISON ENGINE ====================

async def analyze_supplement_with_claude(
    insurance_scope: List[dict],
    field_conditions: List[dict],
    roof_details: dict
) -> dict:
    """Use Claude AI to compare insurance scope against field conditions and identify missing items"""
    
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    from dotenv import load_dotenv
    load_dotenv()
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    # Build comprehensive prompt
    system_message = """You are an expert roofing insurance claims specialist with deep knowledge of:
- Xactimate pricing and line item codes
- International Residential Code (IRC)
- Residential Code of Ohio (RCO) and other state codes
- Property claim law and the Uniformity Doctrine
- OSHA safety requirements for roofing work
- Industry standard practices for storm damage repair

Your role is to analyze insurance scopes against field conditions and identify missing or underpaid line items that are legitimately needed to properly repair the roof according to code and manufacturer specifications.

For each missing item you identify, you MUST provide:
1. The specific Xactimate code
2. Quantity needed based on measurements
3. A detailed justification citing specific code sections
4. Reference to property claim law when applicable

Be thorough but only recommend items that are truly necessary and can be defended with code references."""

    # Format the comparison data
    prompt = f"""## Insurance Approved Scope
{json.dumps(insurance_scope, indent=2)}

## Field Conditions Documented
{json.dumps(field_conditions, indent=2)}

## Roof Details
{json.dumps(roof_details, indent=2)}

## Available Xactimate Codes for Reference
{json.dumps({k: {"description": v["description"], "unit": v["unit"], "price": v["base_price"]} for k, v in XACTIMATE_CODES.items()}, indent=2)}

## Code References Available
{json.dumps(CODE_REFERENCES, indent=2)}

---

Please analyze the insurance scope against the field conditions and identify ALL missing or underpaid line items.

For each item, provide your response in this exact JSON format:
{{
    "supplement_items": [
        {{
            "xactimate_code": "CODE",
            "description": "Description from Xactimate",
            "quantity": 0.0,
            "unit": "SQ/LF/EA/SF",
            "unit_price": 0.00,
            "justification": "Detailed justification with code citations",
            "code_references": ["IRC R000.0", "RCO R000.0"],
            "priority": "HIGH/MEDIUM/LOW"
        }}
    ],
    "summary": "Overall summary of supplement needs",
    "total_reasoning": "Explanation of why these items are necessary"
}}

Focus on items that are:
1. Required by building code but not in the scope
2. Needed for proper installation per manufacturer specs
3. Industry standard practices omitted
4. Safety-related requirements (steep charges, access)
5. Matching/uniformity issues per property claim law"""

    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"supplement-{datetime.now(timezone.utc).timestamp()}",
            system_message=system_message
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Parse the JSON from response
        json_match = re.search(r'\{[\s\S]*\}', response)
        if json_match:
            return json.loads(json_match.group())
        else:
            return {"supplement_items": [], "summary": response, "total_reasoning": ""}
            
    except Exception as e:
        print(f"Claude analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {str(e)}")

# ==================== SUPPLEMENT LETTER GENERATOR ====================

def generate_supplement_letter(
    job_data: dict,
    supplement_items: List[dict],
    total_amount: float,
    summary: str
) -> str:
    """Generate a professional supplement request letter"""
    
    today = datetime.now().strftime("%B %d, %Y")
    
    # Build line items table
    items_table = ""
    for item in supplement_items:
        items_table += f"""
| {item['xactimate_code']} | {item['description'][:40]} | {item['quantity']} {item['unit']} | ${item['unit_price']:.2f} | ${item['quantity'] * item['unit_price']:.2f} |
"""
    
    letter = f"""
SUPPLEMENT REQUEST

Date: {today}
Claim #: {job_data.get('claim_number', 'N/A')}
Insured: {job_data.get('name', 'N/A')}
Property: {job_data.get('address', 'N/A')}
Insurance Company: {job_data.get('insurance_company', 'N/A')}
Adjuster: {job_data.get('adjuster_name', 'N/A')}

---

Dear Claims Representative,

After completing our field inspection and reviewing the approved scope of work for the above-referenced claim, we have identified several additional items that are necessary to complete the roof replacement in accordance with local building codes, manufacturer installation requirements, and industry standards.

SUMMARY OF SUPPLEMENT REQUEST:
{summary}

ADDITIONAL LINE ITEMS REQUESTED:

| Code | Description | Qty | Unit Price | Total |
|------|-------------|-----|------------|-------|{items_table}

TOTAL SUPPLEMENT AMOUNT: ${total_amount:,.2f}

---

DETAILED JUSTIFICATIONS:

"""
    
    for i, item in enumerate(supplement_items, 1):
        letter += f"""
{i}. {item['xactimate_code']} - {item['description']}
   Quantity: {item['quantity']} {item['unit']}
   
   JUSTIFICATION:
   {item['justification']}
   
   CODE REFERENCES:
   {', '.join(item.get('code_references', []))}

"""
    
    letter += f"""
---

CONCLUSION:

The items listed above are essential to ensure the roof system is installed correctly and will perform as intended by the manufacturer. Failure to include these items would result in:
- Non-compliance with local building codes
- Voiding of manufacturer warranty
- Potential future damage and liability

We respectfully request approval of this supplement in the amount of ${total_amount:,.2f} to ensure the insured's property is restored to pre-loss condition in accordance with all applicable codes and standards.

Please contact us at your earliest convenience to discuss this supplement request.

Respectfully,

Firestone Restorations
License #: [LICENSE NUMBER]
Phone: (555) 123-4567
Email: claims@firestoneroofing.com

---
This supplement request was prepared using industry-standard Xactimate pricing and is supported by photographic documentation of field conditions.
"""
    
    return letter

# ==================== API ENDPOINTS ====================

@router.post("/analyze")
async def analyze_supplement(request: SupplementRequest):
    """Analyze insurance scope against field conditions and generate supplement"""
    db = get_db()
    
    # Get job data - contacts use UUID string "id" field
    job = await db.contacts.find_one({"id": request.job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Convert to dict format
    scope_items = [item.dict() for item in request.insurance_scope]
    field_items = [item.dict() for item in request.field_conditions]
    
    # Run AI analysis
    analysis = await analyze_supplement_with_claude(
        scope_items,
        field_items,
        request.roof_details
    )
    
    # Process supplement items with Xactimate pricing
    supplement_items = []
    total_amount = 0
    
    for item in analysis.get("supplement_items", []):
        code = item.get("xactimate_code", "")
        xact_data = XACTIMATE_CODES.get(code, {})
        
        unit_price = item.get("unit_price") or xact_data.get("base_price", 0)
        quantity = item.get("quantity", 0)
        total = unit_price * quantity
        total_amount += total
        
        supplement_items.append({
            "xactimate_code": code,
            "description": item.get("description") or xact_data.get("description", ""),
            "quantity": quantity,
            "unit": item.get("unit") or xact_data.get("unit", "EA"),
            "unit_price": unit_price,
            "total": total,
            "justification": item.get("justification", ""),
            "code_references": item.get("code_references", []),
            "priority": item.get("priority", "MEDIUM")
        })
    
    # Generate letter
    letter_content = generate_supplement_letter(
        {
            "name": job.get("name"),
            "address": job.get("address"),
            "claim_number": job.get("claim_number"),
            "insurance_company": job.get("insurance_company"),
            "adjuster_name": job.get("adjuster_name")
        },
        supplement_items,
        total_amount,
        analysis.get("summary", "")
    )
    
    # Save supplement to database
    supplement_doc = {
        "job_id": request.job_id,
        "insurance_scope": scope_items,
        "field_conditions": field_items,
        "supplement_items": supplement_items,
        "total_amount": total_amount,
        "summary": analysis.get("summary", ""),
        "reasoning": analysis.get("total_reasoning", ""),
        "letter_content": letter_content,
        "status": "draft",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    result = await db.supplements.insert_one(supplement_doc)
    
    return {
        "supplement_id": str(result.inserted_id),
        "supplement_items": supplement_items,
        "total_supplement_amount": total_amount,
        "summary": analysis.get("summary", ""),
        "letter_content": letter_content
    }

@router.post("/parse-scope-pdf")
async def parse_scope_pdf(file: UploadFile = File(...)):
    """Parse an insurance scope PDF to extract line items"""
    
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted")
    
    content = await file.read()
    items = await parse_insurance_scope_pdf(content)
    
    return {
        "filename": file.filename,
        "items_found": len(items),
        "items": items
    }

@router.get("/job/{job_id}")
async def get_job_supplements(job_id: str):
    """Get all supplements for a job"""
    db = get_db()
    
    cursor = db.supplements.find(
        {"job_id": job_id},
        {"_id": 0, "letter_content": 0}
    ).sort("created_at", -1)
    supplements = await cursor.to_list(length=100)
    
    # Convert ObjectIds
    for supp in supplements:
        if "_id" in supp:
            supp["id"] = str(supp["_id"])
    
    return {"supplements": supplements}

@router.get("/{supplement_id}")
async def get_supplement(supplement_id: str):
    """Get a specific supplement with full details"""
    db = get_db()
    
    supplement = await db.supplements.find_one({"_id": ObjectId(supplement_id)})
    if not supplement:
        raise HTTPException(status_code=404, detail="Supplement not found")
    
    supplement["id"] = str(supplement["_id"])
    del supplement["_id"]
    
    return supplement

@router.put("/{supplement_id}/status")
async def update_supplement_status(supplement_id: str, status: str):
    """Update supplement status (draft, submitted, approved, denied)"""
    db = get_db()
    
    valid_statuses = ["draft", "submitted", "approved", "denied", "revised"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    result = await db.supplements.update_one(
        {"_id": ObjectId(supplement_id)},
        {
            "$set": {
                "status": status,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Supplement not found")
    
    return {"success": True, "status": status}

@router.get("/codes/search")
async def search_xactimate_codes(q: str = "", category: str = ""):
    """Search Xactimate codes"""
    results = []
    
    for code, data in XACTIMATE_CODES.items():
        if q.lower() in code.lower() or q.lower() in data["description"].lower():
            if not category or data["category"].lower() == category.lower():
                results.append({
                    "code": code,
                    **data
                })
    
    return {"results": results}

@router.get("/codes/categories")
async def get_code_categories():
    """Get all Xactimate code categories"""
    categories = list(set(data["category"] for data in XACTIMATE_CODES.values()))
    return {"categories": sorted(categories)}

# ==================== SUPPLEMENT FOLLOW-UP AUTOMATION ====================

class FollowUpSettings(BaseModel):
    supplement_id: str
    enabled: bool = True
    interval_hours: int = 48  # Every 48 hours
    max_follow_ups: int = 10
    adjuster_email: Optional[str] = None

@router.post("/{supplement_id}/enable-followup")
async def enable_supplement_followup(supplement_id: str, settings: FollowUpSettings, background_tasks: BackgroundTasks):
    """Enable automated follow-up reminders every 48 hours for a supplement"""
    db = get_db()
    
    # Get supplement
    supplement = db.supplements.find_one({"_id": ObjectId(supplement_id)})
    if not supplement:
        raise HTTPException(status_code=404, detail="Supplement not found")
    
    # Get job info
    job = db.contacts.find_one({"_id": ObjectId(supplement["job_id"])})
    adjuster_email = settings.adjuster_email or job.get("adjuster_email") if job else None
    
    # Create follow-up schedule
    followup_doc = {
        "supplement_id": supplement_id,
        "job_id": supplement.get("job_id"),
        "enabled": settings.enabled,
        "interval_hours": settings.interval_hours,
        "max_follow_ups": settings.max_follow_ups,
        "follow_ups_sent": 0,
        "adjuster_email": adjuster_email,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "next_followup_at": (datetime.now(timezone.utc) + timedelta(hours=settings.interval_hours)).isoformat(),
        "status": "active"
    }
    
    # Upsert follow-up schedule
    db.supplement_followups.update_one(
        {"supplement_id": supplement_id},
        {"$set": followup_doc},
        upsert=True
    )
    
    # Update supplement with follow-up status
    db.supplements.update_one(
        {"_id": ObjectId(supplement_id)},
        {"$set": {"followup_enabled": True, "followup_interval": settings.interval_hours}}
    )
    
    return {
        "success": True,
        "message": f"Follow-up automation enabled. Reminders will be sent every {settings.interval_hours} hours.",
        "next_followup": followup_doc["next_followup_at"]
    }

@router.post("/{supplement_id}/disable-followup")
async def disable_supplement_followup(supplement_id: str):
    """Disable automated follow-up reminders"""
    db = get_db()
    
    db.supplement_followups.update_one(
        {"supplement_id": supplement_id},
        {"$set": {"enabled": False, "status": "disabled"}}
    )
    
    db.supplements.update_one(
        {"_id": ObjectId(supplement_id)},
        {"$set": {"followup_enabled": False}}
    )
    
    return {"success": True, "message": "Follow-up automation disabled"}

@router.get("/{supplement_id}/followup-status")
async def get_followup_status(supplement_id: str):
    """Get follow-up automation status for a supplement"""
    db = get_db()
    
    followup = db.supplement_followups.find_one(
        {"supplement_id": supplement_id},
        {"_id": 0}
    )
    
    if not followup:
        return {"enabled": False, "follow_ups_sent": 0}
    
    return followup

@router.post("/process-followups")
async def process_pending_followups(background_tasks: BackgroundTasks):
    """Process all pending follow-ups (called by scheduler/cron)"""
    db = get_db()
    
    now = datetime.now(timezone.utc)
    
    # Find all active follow-ups that are due
    pending = list(db.supplement_followups.find({
        "enabled": True,
        "status": "active",
        "next_followup_at": {"$lte": now.isoformat()}
    }))
    
    processed = 0
    for followup in pending:
        if followup["follow_ups_sent"] >= followup["max_follow_ups"]:
            # Max follow-ups reached
            db.supplement_followups.update_one(
                {"_id": followup["_id"]},
                {"$set": {"status": "max_reached", "enabled": False}}
            )
            continue
        
        # Get supplement details
        supplement = db.supplements.find_one({"_id": ObjectId(followup["supplement_id"])})
        if not supplement or supplement.get("status") in ["approved", "denied"]:
            # Supplement resolved, disable follow-ups
            db.supplement_followups.update_one(
                {"_id": followup["_id"]},
                {"$set": {"status": "resolved", "enabled": False}}
            )
            continue
        
        # Schedule the follow-up email
        background_tasks.add_task(
            send_followup_email,
            followup,
            supplement,
            db
        )
        
        # Update follow-up record
        db.supplement_followups.update_one(
            {"_id": followup["_id"]},
            {
                "$inc": {"follow_ups_sent": 1},
                "$set": {
                    "last_followup_at": now.isoformat(),
                    "next_followup_at": (now + timedelta(hours=followup["interval_hours"])).isoformat()
                }
            }
        )
        
        processed += 1
    
    return {"processed": processed, "timestamp": now.isoformat()}

async def send_followup_email(followup: dict, supplement: dict, db):
    """Send follow-up email to adjuster"""
    try:
        # Get job details
        job = db.contacts.find_one({"_id": ObjectId(supplement["job_id"])})
        if not job:
            return
        
        adjuster_email = followup.get("adjuster_email") or job.get("adjuster_email")
        if not adjuster_email:
            print(f"No adjuster email for supplement {supplement['_id']}")
            return
        
        follow_up_number = followup["follow_ups_sent"] + 1
        total_amount = supplement.get("total_amount", 0)
        
        subject = f"Follow-Up #{follow_up_number}: Supplement Request - {job.get('address', 'Property')}"
        
        body = f"""
Dear Claims Representative,

This is a friendly follow-up regarding our supplement request submitted for:

Claim #: {job.get('claim_number', 'N/A')}
Insured: {job.get('name', 'N/A')}
Property: {job.get('address', 'N/A')}
Supplement Amount: ${total_amount:,.2f}

We submitted this supplement request {follow_up_number * followup.get('interval_hours', 48)} hours ago and have not yet received a response.

The items requested are necessary to complete the roof replacement in accordance with local building codes and manufacturer specifications. We kindly request your review at your earliest convenience.

If you need any additional documentation or have questions, please don't hesitate to contact us.

Thank you for your prompt attention to this matter.

Best regards,
Firestone Restorations
Phone: (555) 123-4567
Email: claims@firestoneroofing.com

---
This is follow-up #{follow_up_number} of {followup.get('max_follow_ups', 10)}.
        """
        
        # Log the follow-up
        db.supplement_followup_log.insert_one({
            "supplement_id": str(supplement["_id"]),
            "job_id": supplement["job_id"],
            "follow_up_number": follow_up_number,
            "adjuster_email": adjuster_email,
            "subject": subject,
            "body": body,
            "sent_at": datetime.now(timezone.utc).isoformat(),
            "status": "queued"  # Will be "sent" when email integration is complete
        })
        
        # TODO: Integrate with email service (SendGrid, Gmail, etc.)
        print(f"Would send follow-up email #{follow_up_number} to {adjuster_email}")
        
    except Exception as e:
        print(f"Follow-up email error: {e}")

@router.get("/{supplement_id}/followup-history")
async def get_followup_history(supplement_id: str):
    """Get history of follow-up emails sent for a supplement"""
    db = get_db()
    
    history = list(db.supplement_followup_log.find(
        {"supplement_id": supplement_id},
        {"_id": 0}
    ).sort("sent_at", -1))
    
    return {"history": history}

