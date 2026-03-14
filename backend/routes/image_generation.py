"""
Image Generation Routes
Handles AI image generation for marketing materials using Gemini Nano Banana
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import os
import base64
import uuid
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

router = APIRouter(tags=["Image Generation"])

# Database reference (set by server.py)
db = None

def set_db(database):
    global db
    db = database

class ImageGenerationRequest(BaseModel):
    prompt: str
    style: Optional[str] = "professional"  # professional, modern, creative, minimalist
    purpose: Optional[str] = "marketing"   # marketing, proposal, social, presentation
    reference_image_base64: Optional[str] = None

class ImageGenerationResponse(BaseModel):
    success: bool
    image_base64: Optional[str] = None
    image_id: Optional[str] = None
    message: Optional[str] = None

# Style prompts for different purposes
STYLE_PROMPTS = {
    "professional": "Create a professional, clean, corporate-style image with subtle colors and modern design. ",
    "modern": "Create a modern, sleek image with bold colors and contemporary aesthetics. ",
    "creative": "Create a creative, artistic image with unique visual elements and vibrant colors. ",
    "minimalist": "Create a minimalist, simple image with clean lines and limited color palette. "
}

PURPOSE_PROMPTS = {
    "marketing": "This is for marketing materials for a roofing company. Include elements that convey trust, quality, and professionalism. ",
    "proposal": "This is for a customer proposal document. Make it look premium and trustworthy. ",
    "social": "This is for social media posts. Make it eye-catching and engaging. ",
    "presentation": "This is for a business presentation. Keep it professional and impactful. "
}

@router.post("/generate", response_model=ImageGenerationResponse)
async def generate_image(request: ImageGenerationRequest):
    """Generate a marketing image using Nano Banana"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
        
        api_key = os.getenv("EMERGENT_LLM_KEY")
        if not api_key:
            raise HTTPException(status_code=500, detail="Image generation API key not configured")
        
        # Build enhanced prompt
        style_prefix = STYLE_PROMPTS.get(request.style, STYLE_PROMPTS["professional"])
        purpose_prefix = PURPOSE_PROMPTS.get(request.purpose, PURPOSE_PROMPTS["marketing"])
        
        full_prompt = f"{style_prefix}{purpose_prefix}{request.prompt}"
        
        # Initialize chat
        session_id = f"img-gen-{uuid.uuid4()}"
        chat = LlmChat(
            api_key=api_key, 
            session_id=session_id, 
            system_message="You are an expert marketing image creator for a professional roofing company called Firestone Roofing."
        )
        chat.with_model("gemini", "gemini-3-pro-image-preview").with_params(modalities=["image", "text"])
        
        # Create message with or without reference image
        if request.reference_image_base64:
            msg = UserMessage(
                text=full_prompt,
                file_contents=[ImageContent(request.reference_image_base64)]
            )
        else:
            msg = UserMessage(text=full_prompt)
        
        # Generate image
        text_response, images = await chat.send_message_multimodal_response(msg)
        
        if images and len(images) > 0:
            image_data = images[0]
            image_base64 = image_data.get('data', '')
            
            # Save to database for history
            image_id = str(uuid.uuid4())
            if db:
                await db.generated_images.insert_one({
                    "id": image_id,
                    "prompt": request.prompt,
                    "style": request.style,
                    "purpose": request.purpose,
                    "created_at": datetime.utcnow().isoformat(),
                    "mime_type": image_data.get('mime_type', 'image/png')
                })
            
            return ImageGenerationResponse(
                success=True,
                image_base64=image_base64,
                image_id=image_id,
                message=text_response or "Image generated successfully"
            )
        else:
            return ImageGenerationResponse(
                success=False,
                message="No image was generated. Please try a different prompt."
            )
            
    except Exception as e:
        error_msg = str(e)
        # Don't expose full error details
        if "quota" in error_msg.lower() or "limit" in error_msg.lower():
            raise HTTPException(status_code=429, detail="API quota exceeded. Please try again later.")
        raise HTTPException(status_code=500, detail=f"Image generation failed: {error_msg[:100]}")

@router.get("/templates")
async def get_image_templates():
    """Get pre-defined image generation templates for common marketing needs"""
    return {
        "templates": [
            {
                "id": "hero-banner",
                "name": "Hero Banner",
                "description": "Website hero section image",
                "prompt": "A stunning aerial view of a beautiful suburban home with a pristine new roof, golden hour lighting, professional photography style",
                "style": "professional",
                "purpose": "marketing"
            },
            {
                "id": "before-after",
                "name": "Before/After Concept",
                "description": "Show transformation quality",
                "prompt": "Split image showing roof transformation - left side old damaged shingles, right side beautiful new architectural shingles, dramatic improvement",
                "style": "modern",
                "purpose": "marketing"
            },
            {
                "id": "team-spirit",
                "name": "Team Spirit",
                "description": "Professional crew image",
                "prompt": "Professional roofing crew team photo, diverse workers in safety gear, confident poses, construction site background, sunny day",
                "style": "professional",
                "purpose": "social"
            },
            {
                "id": "storm-response",
                "name": "Storm Response",
                "description": "Emergency services promotion",
                "prompt": "Dramatic storm clouds clearing over a protected home with quality roofing, rays of sunlight breaking through, resilience theme",
                "style": "creative",
                "purpose": "marketing"
            },
            {
                "id": "quality-materials",
                "name": "Quality Materials",
                "description": "Showcase premium materials",
                "prompt": "Close-up of premium architectural shingles with rich texture and color, professional product photography, luxury feel",
                "style": "professional",
                "purpose": "proposal"
            },
            {
                "id": "satisfied-customer",
                "name": "Happy Homeowner",
                "description": "Customer satisfaction theme",
                "prompt": "Happy family in front of their home with beautiful new roof, warm summer day, American dream aesthetic, genuine smiles",
                "style": "modern",
                "purpose": "social"
            },
            {
                "id": "seasonal-promo",
                "name": "Seasonal Promotion",
                "description": "Seasonal marketing banner",
                "prompt": "Beautiful home with pristine roof surrounded by autumn leaves, cozy fall atmosphere, 'Fall Roofing Special' theme",
                "style": "creative",
                "purpose": "marketing"
            },
            {
                "id": "warranty-trust",
                "name": "Warranty & Trust",
                "description": "Trust and reliability theme",
                "prompt": "Shield icon protecting a home, abstract representation of warranty and protection, professional blue and gold colors",
                "style": "minimalist",
                "purpose": "proposal"
            }
        ]
    }

@router.get("/history")
async def get_generation_history(limit: int = 20):
    """Get recent image generation history"""
    if not db:
        return {"images": []}
    
    cursor = db.generated_images.find(
        {},
        {"_id": 0}
    ).sort("created_at", -1).limit(limit)
    
    images = await cursor.to_list(length=limit)
    return {"images": images}
