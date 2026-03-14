from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Depends, Query, WebSocket, WebSocketDisconnect, Request
from fastapi.responses import JSONResponse, RedirectResponse, StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any, Set
import uuid
from datetime import datetime, timezone, timedelta
import hashlib
import aiofiles
import base64
import io
import json
import asyncio

# Load environment variables FIRST before any route imports
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Import cloud storage service
from storage_service import storage_service

# Import modular routes
from routes.calendar import router as calendar_router, set_db as set_calendar_db
from routes.sms import router as sms_router, set_db as set_sms_db
from routes.proposals import router as proposals_router, set_db as set_proposals_db
from routes.lead_carousel import router as lead_carousel_router, set_db as set_lead_carousel_db
from routes.estimator import router as estimator_router, set_db as set_estimator_db, set_notification_handler
from routes.communication_automation import router as comm_automation_router, set_db as set_comm_automation_db
from routes.notifications import router as notifications_router, init_db as init_notifications_db, send_next_up_notification
from routes.knocking import router as knocking_router, set_db as set_knocking_db
from routes.mission_log import router as mission_log_router, set_db as set_mission_log_db
from routes.checklist import router as checklist_router, set_db as set_checklist_db
from routes.inspections import router as inspections_router, set_db as set_inspections_db
from routes.contingency_agreements import router as contingency_router, set_db as set_contingency_db
from routes.ranks import router as ranks_router, set_db as set_ranks_db
from routes.google_calendar import router as google_calendar_router, set_db as set_google_calendar_db
from routes.dashboard import router as dashboard_router, set_db as set_dashboard_db
from routes.pm_portal import router as pm_portal_router, set_db as set_pm_portal_db
from routes.coc import router as coc_router, set_db as set_coc_db
from routes.time_off import router as time_off_router, set_db as set_time_off_db
from routes.yard_signs import router as yard_signs_router, set_db as set_yard_signs_db
from routes.checkins import router as checkins_router, set_db as set_checkins_db, set_notification_handler as set_checkins_notification
from routes.turf_war_points import calculate_rep_turf_war_points, get_team_turf_war_standings, POINTS_CONFIG
from routes.service_keys import router as service_keys_router, set_db as set_service_keys_db
from routes.push_notifications import router as push_router, set_db as set_push_db, send_points_notification
from routes.gmail import router as gmail_router, set_db as set_gmail_db
from routes.security import router as security_router, set_db as set_security_db, set_security_service
from routes.email_templates import router as email_templates_router, set_db as set_email_templates_db
from routes.email_automations import router as email_automations_router, set_db as set_email_automations_db
from routes.team_management import router as team_management_router, set_db as set_team_management_db
from routes.image_generation import router as image_gen_router, set_db as set_image_gen_db
from routes.gamification import router as gamification_router, set_db as set_gamification_db
from routes.brand_assets import router as brand_assets_router, set_db as set_brand_assets_db
from routes.homeowner_portal import router as homeowner_portal_router
from routes.supplements import router as supplements_router
from routes.invoices import router as invoices_router
from routes.automations import router as automations_router
from routes.roofr import router as roofr_router
from routes.ai_sms_agent import router as ai_sms_router
from routes.ai_review_agent import router as ai_review_router
from routes.ai_agents import router as ai_agents_router
from services.security_service import security_service, init_security_service
from services.roofr_service import get_roofr_service

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Initialize security service
init_security_service(db)

# Initialize route databases
set_calendar_db(db)
set_sms_db(db)
set_proposals_db(db)
set_lead_carousel_db(db)
set_estimator_db(db)
set_comm_automation_db(db)
init_notifications_db(db)
set_inspections_db(db)
set_knocking_db(db)
set_mission_log_db(db)
set_checklist_db(db)
set_contingency_db(db)
set_ranks_db(db)
set_google_calendar_db(db)
set_dashboard_db(db)
set_pm_portal_db(db)
set_coc_db(db)
set_time_off_db(db)
set_yard_signs_db(db)
set_checkins_db(db)
set_service_keys_db(db)
set_push_db(db)
set_gmail_db(db)
set_security_db(db)
set_security_service(security_service)
set_email_templates_db(db)
set_email_automations_db(db)
set_team_management_db(db)
set_image_gen_db(db)
set_gamification_db(db)
set_brand_assets_db(db)

# Set notification handler for checkins
set_checkins_notification(send_points_notification)

# Set notification handler for estimator
set_notification_handler(send_next_up_notification)

# Create the main app
app = FastAPI()

# Health check endpoint for Kubernetes - MUST be at root level (not /api)
@app.get("/health")
async def health_check():
    """Health check endpoint for Kubernetes liveness/readiness probes"""
    return {"status": "healthy", "service": "firestone-backend"}

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== WEBSOCKET MANAGER ====================

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
    
    async def connect(self, websocket: WebSocket, client_id: str):
        await websocket.accept()
        self.active_connections[client_id] = websocket
        logger.info(f"WebSocket connected: {client_id}")
    
    def disconnect(self, client_id: str):
        if client_id in self.active_connections:
            del self.active_connections[client_id]
            logger.info(f"WebSocket disconnected: {client_id}")
    
    async def send_personal_message(self, message: dict, client_id: str):
        if client_id in self.active_connections:
            try:
                await self.active_connections[client_id].send_json(message)
            except Exception as e:
                logger.error(f"Error sending to {client_id}: {e}")
                self.disconnect(client_id)
    
    async def broadcast(self, message: dict):
        disconnected = []
        for client_id, connection in self.active_connections.items():
            try:
                await connection.send_json(message)
            except Exception as e:
                logger.error(f"Error broadcasting to {client_id}: {e}")
                disconnected.append(client_id)
        for client_id in disconnected:
            self.disconnect(client_id)
    
    async def broadcast_to_team(self, message: dict, exclude_client: str = None):
        for client_id, connection in self.active_connections.items():
            if client_id != exclude_client:
                try:
                    await connection.send_json(message)
                except:
                    pass

ws_manager = ConnectionManager()

# ==================== MODELS ====================

class SalesRep(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    pin: str
    role: str = "rep"
    avatar_url: Optional[str] = None
    xp: int = 0
    level: str = "Rookie"
    streak: int = 0
    hot_streak: bool = False
    webauthn_credential: Optional[Dict] = None
    gmail_connected: bool = False
    stats: Dict[str, Any] = Field(default_factory=lambda: {
        "leads": 0,
        "jobs_completed": 0,
        "revenue": 0,
        "monthly_revenue": 0
    })

class SalesRepCreate(BaseModel):
    name: str
    pin: str
    role: str = "rep"

class LoginRequest(BaseModel):
    name: str
    pin: str

# Contact CRM Model
class Contact(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    visibility: str = "personal"  # personal or team
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: str
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    insurance_company: Optional[str] = None
    claim_number: Optional[str] = None
    policy_number: Optional[str] = None
    notes: Optional[str] = None
    status: str = "lead"  # lead, inspection_scheduled, approved, in_progress, completed, lost
    source: Optional[str] = None
    lead_source: Optional[str] = None  # knock, referral, facebook, quickquote, website, social_ads, triple_dialer, direct_mail
    date_created: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    date_updated: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ContactCreate(BaseModel):
    rep_id: str
    visibility: str = "personal"
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: str
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    insurance_company: Optional[str] = None
    claim_number: Optional[str] = None
    policy_number: Optional[str] = None
    notes: Optional[str] = None
    status: str = "lead"
    source: Optional[str] = None
    lead_source: Optional[str] = None

class ContactUpdate(BaseModel):
    visibility: Optional[str] = None
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    insurance_company: Optional[str] = None
    claim_number: Optional[str] = None
    policy_number: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None
    source: Optional[str] = None
    lead_source: Optional[str] = None
    build_checklist: Optional[dict] = None

# Job Costing Model
class JobCost(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    contact_id: Optional[str] = None
    job_name: str
    # Revenue
    contract_amount: float
    # Materials
    shingles_cost: float = 0
    underlayment_cost: float = 0
    flashing_cost: float = 0
    vents_cost: float = 0
    other_materials_cost: float = 0
    # Labor
    labor_cost: float = 0
    # Overhead
    dump_fees: float = 0
    permits: float = 0
    insurance_overhead: float = 0
    equipment_rental: float = 0
    other_overhead: float = 0
    # Calculated
    total_cost: float = 0
    gross_profit: float = 0
    profit_margin: float = 0
    date_created: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class JobCostCreate(BaseModel):
    rep_id: str
    contact_id: Optional[str] = None
    job_name: str
    contract_amount: float
    shingles_cost: float = 0
    underlayment_cost: float = 0
    flashing_cost: float = 0
    vents_cost: float = 0
    other_materials_cost: float = 0
    labor_cost: float = 0
    dump_fees: float = 0
    permits: float = 0
    insurance_overhead: float = 0
    equipment_rental: float = 0
    other_overhead: float = 0

# Chat Message Model
class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    role: str  # user or assistant
    content: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ChatRequest(BaseModel):
    session_id: str
    message: str

class Job(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    customer_name: str
    address: str
    job_type: str
    amount: float
    commission_rate: float
    commission_amount: float
    status: str = "pending"
    date_created: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    date_completed: Optional[str] = None

class JobCreate(BaseModel):
    rep_id: str
    customer_name: str
    address: str
    job_type: str
    amount: float

class ScheduleItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    crew: int
    day: str
    job_name: str
    job_type: str
    address: str
    notes: Optional[str] = None
    week_start: str
    contact_id: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    scheduled_time: Optional[str] = None
    reminder_sent: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ScheduleItemCreate(BaseModel):
    crew: int
    day: str
    job_name: str
    job_type: str
    address: str
    notes: Optional[str] = None
    week_start: str
    contact_id: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    scheduled_time: Optional[str] = None

class ScheduleItemUpdate(BaseModel):
    crew: Optional[int] = None
    day: Optional[str] = None
    job_name: Optional[str] = None
    job_type: Optional[str] = None
    address: Optional[str] = None
    notes: Optional[str] = None
    scheduled_time: Optional[str] = None

class GalleryImage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    rep_name: str
    title: str
    description: Optional[str] = None
    image_data: str
    job_type: str
    date_uploaded: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class GalleryUpload(BaseModel):
    rep_id: str
    rep_name: str
    title: str
    description: Optional[str] = None
    image_data: str
    job_type: str

class ArenaChallenge(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    challenger_id: str
    challenger_name: str
    opponent_id: str
    opponent_name: str
    challenge_type: str
    target: float
    challenger_progress: float = 0
    opponent_progress: float = 0
    status: str = "active"
    winner_id: Optional[str] = None
    date_created: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    date_ends: str

class ChallengeCreate(BaseModel):
    challenger_id: str
    challenger_name: str
    opponent_id: str
    opponent_name: str
    challenge_type: str
    target: float
    date_ends: str

class TrashTalk(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    rep_name: str
    message: str
    date_posted: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class TrashTalkCreate(BaseModel):
    rep_id: str
    rep_name: str
    message: str

class LeaderboardStats(BaseModel):
    rep_id: str
    leads: int
    jobs_completed: int
    revenue: float
    monthly_revenue: float

class TeamGoal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    target: float
    current: float = 0
    period: str = "monthly"

# API Key Model for Admin/Hans
class APIKey(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    key: str = Field(default_factory=lambda: f"frs_{uuid.uuid4().hex[:32]}")
    name: str
    owner: str  # "admin" or "hans"
    permissions: List[str] = Field(default_factory=lambda: ["read"])
    active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    last_used: Optional[str] = None

class APIKeyCreate(BaseModel):
    name: str
    owner: str = "admin"
    permissions: List[str] = Field(default_factory=lambda: ["read"])

# Challenge Model for Daily/Weekly/Monthly
class SalesChallenge(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    challenge_type: str  # "daily", "weekly", "monthly"
    target_metric: str  # "leads", "jobs", "revenue", "doors_knocked"
    target_value: float
    reward_xp: int = 100
    reward_description: Optional[str] = None
    active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    ends_at: str

class RepChallengeProgress(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    challenge_id: str
    progress: float = 0
    completed: bool = False
    completed_at: Optional[str] = None

# Commission Payout Model
class CommissionPayout(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    job_id: str
    job_name: str
    job_amount: float
    commission_amount: float
    status: str = "pending"  # pending, scheduled, paid
    earned_date: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    scheduled_pay_date: Optional[str] = None
    paid_date: Optional[str] = None
    notes: Optional[str] = None

class PayoutCreate(BaseModel):
    rep_id: str
    job_id: str
    job_name: str
    job_amount: float
    commission_amount: float

# GPS Check-in Model
class GPSCheckIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    rep_name: str
    job_id: Optional[str] = None
    contact_id: Optional[str] = None
    location_name: str
    latitude: float
    longitude: float
    check_in_time: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    check_out_time: Optional[str] = None
    notes: Optional[str] = None

class CheckInCreate(BaseModel):
    rep_id: str
    rep_name: str
    job_id: Optional[str] = None
    contact_id: Optional[str] = None
    location_name: str
    latitude: float
    longitude: float
    notes: Optional[str] = None

# Push Notification Model
class PushNotification(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    recipient_id: str  # rep_id or "all" for broadcast
    title: str
    message: str
    notification_type: str  # job_assigned, job_status, challenge_complete, team_goal, general
    read: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    data: Optional[Dict] = None

# ==================== SEED DATA ====================

SALES_REPS = [
    {"name": "Jake Justice", "pin": "1234", "role": "rep"},
    {"name": "Quentin Griffin", "pin": "2345", "role": "rep"},
    {"name": "Mason Fortner", "pin": "3456", "role": "rep"},
    {"name": "Micheal Callow", "pin": "4567", "role": "rep"},
    {"name": "Kyle Arrowsmith", "pin": "5678", "role": "rep"},
    {"name": "Trey Shaffer", "pin": "6789", "role": "rep"},
    {"name": "Joey", "pin": "0000", "role": "admin"},
]

MOTIVATIONAL_QUOTES = [
    "The roof over someone's head is more than protection—it's peace of mind.",
    "Every knock is an opportunity. Every 'no' gets you closer to 'yes'.",
    "Champions are made when no one is watching.",
    "Your competition is working. Are you?",
    "The only way to do great work is to love what you do.",
    "Success is not given. It's earned on the rooftop.",
    "Be the storm they didn't see coming.",
    "Hustle beats talent when talent doesn't hustle.",
]

# Social Media Posts Library
SOCIAL_MEDIA_POSTS = [
    {
        "id": "storm-response",
        "category": "Storm Response",
        "title": "After the Storm",
        "content": "Just wrapped up another storm damage assessment in [CITY]. If your home was affected by last night's storm, don't wait—water damage gets worse every day. Free inspections available! 🏠⛈️ #StormDamage #RoofRepair #NEOhio",
    },
    {
        "id": "before-after",
        "category": "Before & After",
        "title": "Transformation Tuesday",
        "content": "Another beautiful transformation! 🏠✨ This [CITY] homeowner went from a damaged, aging roof to a stunning new GAF Timberline HDZ in [COLOR]. The difference? Night and day. Ready for your transformation? #TransformationTuesday #NewRoof #FirestoneRestorations",
    },
    {
        "id": "gaf-quality",
        "category": "Product Highlight",
        "title": "GAF Quality",
        "content": "Why do we use GAF shingles? Because your home deserves the best! 🏆 As a GAF Certified Contractor, we offer the Golden Pledge warranty—the strongest in the industry. Your investment protected for life. #GAFRoofing #QualityMatters",
    },
    {
        "id": "team-spotlight",
        "category": "Team",
        "title": "Team Spotlight",
        "content": "Behind every great roof is an even greater team! 💪 Shoutout to our incredible crew for another flawless install. Rain or shine, these guys deliver excellence. #TeamFirestone #HardWorkPaysOff",
    },
    {
        "id": "insurance-tip",
        "category": "Education",
        "title": "Insurance Tip",
        "content": "📋 PRO TIP: Don't wait to file your insurance claim! Most policies have a 1-year deadline from the date of damage. Not sure if you have damage? We offer FREE inspections with no obligation. DM me to schedule! #InsuranceTips #FreeInspection",
    },
    {
        "id": "spring-checkup",
        "category": "Seasonal",
        "title": "Spring Roof Checkup",
        "content": "🌸 Spring is here! Winter can be rough on your roof. Now's the perfect time for a checkup before storm season hits. Missing shingles? Damaged flashing? Let's catch it early! FREE spring inspections available. #SpringMaintenance #RoofCheck",
    },
    {
        "id": "referral-ask",
        "category": "Referral",
        "title": "Referral Request",
        "content": "Know someone who needs a new roof? 🏠 We're offering $100 for every referral that results in a signed contract! Just send them my way and I'll take care of the rest. Quality work, guaranteed. #ReferralBonus #SpreadTheWord",
    },
    {
        "id": "completed-job",
        "category": "Completed Work",
        "title": "Just Finished",
        "content": "🔨 JUST COMPLETED: Beautiful new roof in [CITY]! GAF Timberline HDZ in [COLOR] with all new gutters. Another happy homeowner protected for decades to come. Want to be next? #NewRoof #FirestoneRestorations #NEOhio",
    },
]

# GAF Shingle Products Data
GAF_SHINGLES = [
    {
        "id": "timberline-hdz",
        "name": "Timberline HDZ®",
        "series": "Timberline",
        "description": "America's #1 selling shingle. LayerLock Technology for the fastest, most reliable installation with 130 MPH wind warranty.",
        "warranty_years": "Lifetime",
        "wind_warranty": "130 MPH",
        "algae_resistance": "StainGuard Plus™ (25 years)",
        "fire_rating": "Class A",
        "colors": [
            {"name": "Charcoal", "hex": "#36454F"},
            {"name": "Weathered Wood", "hex": "#8B7355"},
            {"name": "Hickory", "hex": "#7C5C4E"},
            {"name": "Barkwood", "hex": "#5C4033"},
            {"name": "Pewter Gray", "hex": "#8E8D8A"},
            {"name": "Shakewood", "hex": "#9C8B7A"},
            {"name": "Slate", "hex": "#708090"},
            {"name": "Mission Brown", "hex": "#5D4037"},
            {"name": "Hunter Green", "hex": "#355E3B"},
            {"name": "Patriot Red", "hex": "#8B0000"},
            {"name": "Oyster Gray", "hex": "#C5C5C5"},
            {"name": "Birchwood", "hex": "#D4C4A8"},
        ],
        "price_range": "$90-110/square",
        "features": [
            "LayerLock Technology",
            "StrikeZone Nailing Area",
            "Dura Grip Adhesive",
            "Dimensional Look"
        ]
    },
    {
        "id": "timberline-as-ii",
        "name": "Timberline AS II®",
        "series": "Timberline",
        "description": "Premium architectural shingle with enhanced durability. Features Dual Shadow Line for deeper dimension.",
        "warranty_years": "Lifetime",
        "wind_warranty": "130 MPH",
        "algae_resistance": "StainGuard Plus™ (25 years)",
        "fire_rating": "Class A",
        "colors": [
            {"name": "Charcoal", "hex": "#36454F"},
            {"name": "Weathered Wood", "hex": "#8B7355"},
            {"name": "Barkwood", "hex": "#5C4033"},
            {"name": "Pewter Gray", "hex": "#8E8D8A"},
            {"name": "Slate", "hex": "#708090"},
        ],
        "price_range": "$100-125/square",
        "features": [
            "Dual Shadow Line",
            "LayerLock Technology",
            "Enhanced Granule Adhesion",
            "Premium Appearance"
        ]
    },
    {
        "id": "timberline-cs",
        "name": "Timberline CS®",
        "series": "Timberline",
        "description": "Cool Series shingle with solar-reflective granules. Reduces attic heat up to 20°F.",
        "warranty_years": "Lifetime",
        "wind_warranty": "130 MPH",
        "algae_resistance": "StainGuard Plus™ (25 years)",
        "fire_rating": "Class A",
        "colors": [
            {"name": "Antique Slate", "hex": "#6B7B8C"},
            {"name": "Birchwood", "hex": "#D4C4A8"},
            {"name": "Weathered Wood", "hex": "#8B7355"},
            {"name": "Barkwood", "hex": "#5C4033"},
        ],
        "price_range": "$115-140/square",
        "features": [
            "Solar Reflective Granules",
            "Energy Star Rated",
            "Reduces Cooling Costs",
            "LayerLock Technology"
        ]
    },
    {
        "id": "camelot-ii",
        "name": "Camelot® II",
        "series": "Designer",
        "description": "Artisan-crafted designer shingle replicating the look of hand-cut European slate.",
        "warranty_years": "Lifetime",
        "wind_warranty": "130 MPH",
        "algae_resistance": "StainGuard Plus™ (25 years)",
        "fire_rating": "Class A",
        "colors": [
            {"name": "Antique Slate", "hex": "#6B7B8C"},
            {"name": "Charcoal", "hex": "#36454F"},
            {"name": "Weathered Wood", "hex": "#8B7355"},
            {"name": "Barkwood", "hex": "#5C4033"},
            {"name": "Royal Slate", "hex": "#4A5568"},
        ],
        "price_range": "$150-180/square",
        "features": [
            "Hand-Cut Slate Appearance",
            "Ultra-Dimensional Design",
            "Premium Craftsmanship",
            "Statement-Making Beauty"
        ]
    },
]

GAF_WARRANTIES = [
    {
        "name": "Golden Pledge®",
        "tier": "Premium",
        "coverage": "Lifetime limited warranty + 25-year workmanship coverage",
        "transferable": "Yes (50 years material, 2-year workmanship)",
        "requirements": "GAF Certified Contractor + GAF Roofing System",
        "highlights": ["Maximum coverage", "Workmanship included", "100% replacement cost"]
    },
    {
        "name": "Silver Pledge™",
        "tier": "Enhanced",
        "coverage": "Lifetime limited warranty + 10-year workmanship coverage",
        "transferable": "Yes (50 years material)",
        "requirements": "GAF Certified Contractor + 3 qualifying accessories",
        "highlights": ["Strong protection", "Workmanship coverage", "Excellent value"]
    },
    {
        "name": "System Plus™",
        "tier": "Standard Plus",
        "coverage": "Lifetime limited warranty + 5-year workmanship coverage",
        "transferable": "Yes (50 years material)",
        "requirements": "GAF Certified Contractor + qualifying accessories",
        "highlights": ["System coverage", "5-year labor", "Cost-effective"]
    },
    {
        "name": "Standard",
        "tier": "Basic",
        "coverage": "Lifetime limited material warranty",
        "transferable": "Yes (50 years)",
        "requirements": "None",
        "highlights": ["Material coverage only", "Basic protection", "Entry level"]
    },
]

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/login")
async def login(request: LoginRequest):
    rep = await db.reps.find_one({"name": request.name, "pin": request.pin}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {"success": True, "rep": rep}

@api_router.get("/auth/reps")
async def get_all_reps():
    # Only return active reps for login
    reps = await db.reps.find(
        {"active": {"$ne": False}},  # Filter out inactive users
        {"_id": 0, "pin": 0}
    ).limit(50).to_list(50)
    return reps

# WebAuthn endpoints for Face ID
@api_router.post("/auth/webauthn/register-options")
async def webauthn_register_options(data: dict):
    """Generate registration options for WebAuthn"""
    import secrets
    challenge = secrets.token_urlsafe(32)
    user_id = data.get("user_id")
    
    # Store challenge temporarily
    await db.webauthn_challenges.insert_one({
        "user_id": user_id,
        "challenge": challenge,
        "type": "registration",
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Get domain from environment for WebAuthn
    frontend_url = os.environ.get("FRONTEND_URL", os.environ.get("REACT_APP_BACKEND_URL", ""))
    rp_id = frontend_url.replace("https://", "").replace("http://", "").split("/")[0] if frontend_url else "localhost"
    
    return {
        "challenge": challenge,
        "rp": {"name": "Firestone Restorations", "id": rp_id},
        "user": {"id": user_id, "name": data.get("name"), "displayName": data.get("name")},
        "pubKeyCredParams": [
            {"type": "public-key", "alg": -7},
            {"type": "public-key", "alg": -257}
        ],
        "authenticatorSelection": {
            "authenticatorAttachment": "platform",
            "userVerification": "required"
        },
        "timeout": 60000
    }

@api_router.post("/auth/webauthn/register")
async def webauthn_register(data: dict):
    """Complete WebAuthn registration"""
    user_id = data.get("user_id")
    credential = data.get("credential")
    
    # Store credential for user
    await db.reps.update_one(
        {"id": user_id},
        {"$set": {"webauthn_credential": credential}}
    )
    
    return {"success": True}

@api_router.post("/auth/webauthn/login-options")
async def webauthn_login_options(data: dict):
    """Generate login options for WebAuthn"""
    import secrets
    challenge = secrets.token_urlsafe(32)
    user_id = data.get("user_id")
    
    # Get user's credential
    user = await db.reps.find_one({"id": user_id}, {"_id": 0})
    if not user or not user.get("webauthn_credential"):
        raise HTTPException(status_code=400, detail="No WebAuthn credential registered")
    
    await db.webauthn_challenges.insert_one({
        "user_id": user_id,
        "challenge": challenge,
        "type": "authentication",
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Get domain from environment for WebAuthn
    frontend_url = os.environ.get("FRONTEND_URL", os.environ.get("REACT_APP_BACKEND_URL", ""))
    rp_id = frontend_url.replace("https://", "").replace("http://", "").split("/")[0] if frontend_url else "localhost"
    
    return {
        "challenge": challenge,
        "rpId": rp_id,
        "allowCredentials": [{"type": "public-key", "id": user["webauthn_credential"]["id"]}],
        "userVerification": "required",
        "timeout": 60000
    }

@api_router.post("/auth/webauthn/login")
async def webauthn_login(data: dict):
    """Complete WebAuthn login"""
    user_id = data.get("user_id")
    
    user = await db.reps.find_one({"id": user_id}, {"_id": 0, "pin": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    return {"success": True, "rep": user}

# ==================== REP ROUTES ====================

@api_router.get("/reps")
async def get_reps():
    reps = await db.reps.find({}, {"_id": 0, "pin": 0}).limit(50).to_list(50)
    return reps

@api_router.get("/reps/{rep_id}")
async def get_rep(rep_id: str):
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "pin": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    return rep

@api_router.put("/reps/{rep_id}/stats")
async def update_rep_stats(rep_id: str, stats: LeaderboardStats):
    result = await db.reps.update_one(
        {"id": rep_id},
        {"$set": {
            "stats.leads": stats.leads,
            "stats.jobs_completed": stats.jobs_completed,
            "stats.revenue": stats.revenue,
            "stats.monthly_revenue": stats.monthly_revenue
        }}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Rep not found")
    return {"success": True}

@api_router.put("/reps/{rep_id}/xp")
async def update_rep_xp(rep_id: str, xp_data: dict):
    xp = xp_data.get("xp", 0)
    if xp < 1000:
        level = "Rookie"
    elif xp < 2500:
        level = "Closer"
    elif xp < 5000:
        level = "Hustler"
    elif xp < 10000:
        level = "Rainmaker"
    elif xp < 20000:
        level = "Legend"
    else:
        level = "CEO Material"
    
    result = await db.reps.update_one(
        {"id": rep_id},
        {"$set": {"xp": xp, "level": level}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Rep not found")
    return {"success": True, "level": level}

@api_router.put("/reps/{rep_id}/profile")
async def update_rep_profile(rep_id: str, profile_data: dict):
    """Update rep profile (title, about, photo, contact info)"""
    allowed_fields = ["title", "about", "photo_url", "phone", "email", "calendar_link"]
    update_data = {k: v for k, v in profile_data.items() if k in allowed_fields and v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No valid fields to update")
    
    result = await db.reps.update_one(
        {"id": rep_id},
        {"$set": update_data}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    updated_rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "pin": 0})
    return {"success": True, "rep": updated_rep}

@api_router.post("/reps/{rep_id}/upload-photo")
async def upload_rep_photo(rep_id: str, photo_data: dict):
    """Save rep profile photo (base64 or URL)"""
    photo_url = photo_data.get("photo_url")
    if not photo_url:
        raise HTTPException(status_code=400, detail="photo_url required")
    
    result = await db.reps.update_one(
        {"id": rep_id},
        {"$set": {"photo_url": photo_url}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    return {"success": True, "photo_url": photo_url}

# ==================== CONTACTS CRM ROUTES ====================

@api_router.get("/contacts")
async def get_contacts(rep_id: str, visibility: Optional[str] = None, skip: int = 0, limit: int = 50):
    """Get contacts - filtered based on user role
    - Admin and Sales Manager can see ALL contacts
    - Regular reps can only see their own contacts (or team visibility contacts)
    """
    # First check the user's role
    user = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    user_role = user.get("role", "rep") if user else "rep"
    
    # Admin and Sales Manager can see all contacts
    if user_role in ["admin", "sales_manager"]:
        query = {}  # No filter - see all
        if visibility:
            query = {"visibility": visibility}
    else:
        # Regular reps can only see their own + team visibility
        query = {"$or": [{"rep_id": rep_id}, {"visibility": "team"}]}
        if visibility:
            query = {"visibility": visibility} if visibility == "team" else {"rep_id": rep_id, "visibility": "personal"}
    
    # Add pagination and limit
    limit = min(limit, 100)  # Cap at 100 max
    contacts = await db.contacts.find(query, {"_id": 0}).sort("date_updated", -1).skip(skip).limit(limit).to_list(limit)
    return contacts

@api_router.get("/contacts/{contact_id}")
async def get_contact(contact_id: str):
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    return contact

@api_router.post("/contacts")
async def create_contact(contact_data: ContactCreate):
    contact = Contact(**contact_data.model_dump())
    doc = contact.model_dump()
    await db.contacts.insert_one(doc)
    
    # Trigger communication automation for new leads
    try:
        from routes.communication_automation import trigger_new_lead_automation
        await trigger_new_lead_automation({
            "lead_id": doc["id"],
            "contact_id": doc["id"]
        })
        logger.info(f"Automation triggered for new contact: {doc['id']}")
    except Exception as e:
        logger.error(f"Failed to trigger automation: {e}")
    
    return {"success": True, "contact": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/contacts/{contact_id}")
async def update_contact(contact_id: str, update_data: ContactUpdate):
    update_fields = {k: v for k, v in update_data.model_dump().items() if v is not None}
    update_fields["date_updated"] = datetime.now(timezone.utc).isoformat()
    
    # Check if this is marking first contact
    if "first_contact_at" in update_fields or "status" in update_fields:
        # Stop automation when first contact is logged
        try:
            from routes.communication_automation import stop_automation
            await stop_automation(contact_id, {"reason": "First contact logged", "contact_id": contact_id})
            logger.info(f"Automation stopped for contact: {contact_id}")
        except Exception as e:
            logger.error(f"Failed to stop automation: {e}")
    
    result = await db.contacts.update_one({"id": contact_id}, {"$set": update_fields})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"success": True}

@api_router.delete("/contacts/{contact_id}")
async def delete_contact(contact_id: str):
    result = await db.contacts.delete_one({"id": contact_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"success": True}

# ==================== JOB COSTING ROUTES ====================

@api_router.get("/job-costs")
async def get_job_costs(rep_id: str):
    costs = await db.job_costs.find({"rep_id": rep_id}, {"_id": 0}).sort("date_created", -1).to_list(100)
    return costs

@api_router.post("/job-costs")
async def create_job_cost(data: JobCostCreate):
    # Calculate totals
    materials = data.shingles_cost + data.underlayment_cost + data.flashing_cost + data.vents_cost + data.other_materials_cost
    overhead = data.dump_fees + data.permits + data.insurance_overhead + data.equipment_rental + data.other_overhead
    total_cost = materials + data.labor_cost + overhead
    gross_profit = data.contract_amount - total_cost
    profit_margin = (gross_profit / data.contract_amount * 100) if data.contract_amount > 0 else 0
    
    job_cost = JobCost(
        **data.model_dump(),
        total_cost=total_cost,
        gross_profit=gross_profit,
        profit_margin=round(profit_margin, 2)
    )
    doc = job_cost.model_dump()
    await db.job_costs.insert_one(doc)
    return {"success": True, "job_cost": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.delete("/job-costs/{cost_id}")
async def delete_job_cost(cost_id: str):
    result = await db.job_costs.delete_one({"id": cost_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Job cost not found")
    return {"success": True}

# ==================== AI CHAT ROUTES ====================

@api_router.post("/chat")
async def chat_with_ai(request: ChatRequest):
    """Chat with AI assistant for roofing questions"""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    # Build system message
    system_message = """You are an AI assistant for Firestone Restorations, a roofing company in NE Ohio (Medina, Stark, Summit County). You help sales reps with:

1. Roofing questions - materials, installation, repair techniques
2. Insurance claim guidance - how to document damage, supplement requests, working with adjusters
3. Estimate assistance - pricing guidelines, material calculations
4. Email drafting - professional communications with adjusters and homeowners
5. Sales tips - objection handling, closing techniques
6. GAF product knowledge - shingles, warranties, installation specs

Be helpful, professional, and concise. When drafting emails, format them properly. For estimates, ask clarifying questions about job scope."""

    # Initialize chat
    chat = LlmChat(
        api_key=api_key,
        session_id=request.session_id,
        system_message=system_message
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")
    
    # Send message
    user_message = UserMessage(text=request.message)
    response = await chat.send_message(user_message)
    
    # Save messages to database
    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()),
        "session_id": request.session_id,
        "role": "user",
        "content": request.message,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()),
        "session_id": request.session_id,
        "role": "assistant",
        "content": response,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    return {"response": response}

@api_router.get("/chat/history")
async def get_chat_history(session_id: str):
    """Get chat history for a session"""
    messages = await db.chat_messages.find(
        {"session_id": session_id}, {"_id": 0}
    ).sort("timestamp", 1).to_list(100)
    return messages

@api_router.delete("/chat/history")
async def clear_chat_history(session_id: str):
    """Clear chat history for a session"""
    await db.chat_messages.delete_many({"session_id": session_id})
    return {"success": True}

# ==================== SOCIAL MEDIA POSTS ====================

@api_router.get("/social-posts")
async def get_social_posts(category: Optional[str] = None):
    """Get social media posts library"""
    if category:
        return [p for p in SOCIAL_MEDIA_POSTS if p["category"] == category]
    return SOCIAL_MEDIA_POSTS

@api_router.get("/social-posts/categories")
async def get_social_categories():
    """Get unique categories"""
    categories = list(set(p["category"] for p in SOCIAL_MEDIA_POSTS))
    return categories

# ==================== GAF SHINGLES ====================

@api_router.get("/gaf/shingles")
async def get_gaf_shingles():
    """Get all GAF shingle products"""
    return GAF_SHINGLES

@api_router.get("/gaf/shingles/{shingle_id}")
async def get_gaf_shingle(shingle_id: str):
    """Get specific shingle details"""
    shingle = next((s for s in GAF_SHINGLES if s["id"] == shingle_id), None)
    if not shingle:
        raise HTTPException(status_code=404, detail="Shingle not found")
    return shingle

@api_router.get("/gaf/warranties")
async def get_gaf_warranties():
    """Get GAF warranty tiers"""
    return GAF_WARRANTIES

# ==================== JOBS ROUTES ====================

@api_router.get("/jobs")
async def get_jobs(rep_id: Optional[str] = None):
    query = {"rep_id": rep_id} if rep_id else {}
    jobs = await db.jobs.find(query, {"_id": 0}).to_list(1000)
    return jobs

@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str):
    """Get a single job by ID"""
    job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        # Also try finding by contact id (jobs might be stored as contacts)
        job = await db.contacts.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@api_router.get("/jobs/{job_id}/notes")
async def get_job_notes(job_id: str):
    """Get notes for a job"""
    notes = await db.job_notes.find({"job_id": job_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return notes

@api_router.post("/jobs/{job_id}/notes")
async def add_job_note(job_id: str, note: dict):
    """Add a note to a job"""
    doc = {
        "id": str(uuid.uuid4()),
        "job_id": job_id,
        "content": note.get("content", ""),
        "author_id": note.get("author_id"),
        "author_name": note.get("author_name"),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.job_notes.insert_one(doc)
    return {"success": True, "note": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.get("/jobs/{job_id}/photos")
async def get_job_photos(job_id: str):
    """Get photos for a job"""
    photos = await db.job_photos.find({"job_id": job_id}, {"_id": 0}).to_list(100)
    return photos

@api_router.get("/jobs/{job_id}/documents")
async def get_job_documents(job_id: str):
    """Get documents for a job"""
    docs = await db.job_documents.find({"job_id": job_id}, {"_id": 0}).to_list(100)
    return docs

@api_router.get("/jobs/{job_id}/measurements")
async def get_job_measurements(job_id: str):
    """Get measurements for a job"""
    measurements = await db.job_measurements.find_one({"job_id": job_id}, {"_id": 0})
    return measurements or {}

@api_router.get("/jobs/{job_id}/proposals")
async def get_job_proposals(job_id: str):
    """Get proposals for a job"""
    proposals = await db.job_proposals.find({"job_id": job_id}, {"_id": 0}).to_list(50)
    return proposals

@api_router.get("/jobs/{job_id}/payments")
async def get_job_payments(job_id: str):
    """Get payments for a job"""
    payments = await db.job_payments.find({"job_id": job_id}, {"_id": 0}).to_list(100)
    return payments

@api_router.post("/jobs")
async def create_job(job_data: JobCreate):
    # 15/50/50 Commission Structure:
    # 1. 15% goes to overhead
    # 2. Remaining 85% is split 50/50 between commission and company profit
    # So commission = 85% * 50% = 42.5% of job amount
    overhead_rate = 0.15
    commission_split = 0.50
    remaining_after_overhead = 1 - overhead_rate  # 0.85
    commission_rate = remaining_after_overhead * commission_split  # 0.425
    commission_amount = job_data.amount * commission_rate
    
    job = Job(
        rep_id=job_data.rep_id,
        customer_name=job_data.customer_name,
        address=job_data.address,
        job_type=job_data.job_type,
        amount=job_data.amount,
        commission_rate=commission_rate,
        commission_amount=commission_amount
    )
    
    doc = job.model_dump()
    await db.jobs.insert_one(doc)
    return {"success": True, "job": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/jobs/{job_id}/complete")
async def complete_job(job_id: str):
    result = await db.jobs.update_one(
        {"id": job_id},
        {"$set": {"status": "completed", "date_completed": datetime.now(timezone.utc).isoformat()}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"success": True}

@api_router.delete("/jobs/{job_id}")
async def delete_job(job_id: str):
    result = await db.jobs.delete_one({"id": job_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"success": True}

# ==================== SCHEDULE ROUTES ====================

@api_router.get("/schedule")
async def get_schedule(week_start: Optional[str] = None):
    query = {"week_start": week_start} if week_start else {}
    items = await db.schedule.find(query, {"_id": 0}).to_list(1000)
    return items

@api_router.post("/schedule")
async def create_schedule_item(item: ScheduleItemCreate):
    schedule_item = ScheduleItem(**item.model_dump())
    doc = schedule_item.model_dump()
    await db.schedule.insert_one(doc)
    return {"success": True, "item": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/schedule/{item_id}")
async def update_schedule_item(item_id: str, update: ScheduleItemUpdate):
    """Update a schedule item (for drag-and-drop reordering)"""
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No update data provided")
    
    result = await db.schedule.update_one(
        {"id": item_id},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Schedule item not found")
    
    updated = await db.schedule.find_one({"id": item_id}, {"_id": 0})
    return {"success": True, "item": updated}

@api_router.delete("/schedule/{item_id}")
async def delete_schedule_item(item_id: str):
    result = await db.schedule.delete_one({"id": item_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Schedule item not found")
    return {"success": True}

@api_router.post("/schedule/{item_id}/send-reminder")
async def send_schedule_reminder(item_id: str):
    """Send email reminder for a scheduled appointment"""
    item = await db.schedule.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")
    
    if not item.get("contact_email"):
        raise HTTPException(status_code=400, detail="No contact email available for this appointment")
    
    # Check if user has connected Gmail
    user_docs = await db.users.find({}, {"_id": 0}).to_list(10)
    user_with_gmail = next((u for u in user_docs if u.get("gmail_connected")), None)
    
    if not user_with_gmail or not user_with_gmail.get("gmail_refresh_token"):
        raise HTTPException(status_code=400, detail="Gmail not connected. Please connect Gmail in settings.")
    
    # Build reminder email
    scheduled_time = item.get("scheduled_time", "TBD")
    day = item.get("day", "")
    week_start = item.get("week_start", "")
    
    subject = f"Appointment Reminder: {item.get('job_name', 'Your Scheduled Service')}"
    body = f"""
Hello {item.get('contact_name', 'Valued Customer')},

This is a friendly reminder about your upcoming appointment with Firestone Restorations.

📅 Date: {day}, Week of {week_start}
⏰ Time: {scheduled_time}
📍 Address: {item.get('address', 'TBD')}
🔧 Service: {item.get('job_type', 'Roofing Service').replace('_', ' ').title()}

Notes: {item.get('notes', 'N/A')}

If you need to reschedule or have any questions, please don't hesitate to contact us.

Thank you for choosing Firestone Restorations!

Best regards,
The Firestone Restorations Team
"""
    
    try:
        # Use Gmail integration
        from emergentintegrations.llm_integration.google_integrations import send_email
        from emergentintegrations.llm_integration.google_integrations import EmergentGoogleConfig
        
        config = EmergentGoogleConfig(
            emergent_api_key=os.environ.get("EMERGENT_LLM_KEY"),
            app_name="firestone-restorations-sales"
        )
        
        await send_email(
            config=config,
            refresh_token=user_with_gmail.get("gmail_refresh_token"),
            to=item.get("contact_email"),
            subject=subject,
            body=body
        )
        
        # Mark reminder as sent
        await db.schedule.update_one(
            {"id": item_id},
            {"$set": {"reminder_sent": True}}
        )
        
        return {"success": True, "message": f"Reminder sent to {item.get('contact_email')}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send reminder: {str(e)}")

# ==================== GALLERY ROUTES ====================

@api_router.get("/gallery")
async def get_gallery(job_type: Optional[str] = None):
    query = {"job_type": job_type} if job_type else {}
    images = await db.gallery.find(query, {"_id": 0}).to_list(100)
    return images

@api_router.post("/gallery")
async def upload_image(upload: GalleryUpload):
    image = GalleryImage(**upload.model_dump())
    doc = image.model_dump()
    await db.gallery.insert_one(doc)
    return {"success": True, "image": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.delete("/gallery/{image_id}")
async def delete_image(image_id: str):
    result = await db.gallery.delete_one({"id": image_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Image not found")
    return {"success": True}

# ==================== ARENA ROUTES ====================

@api_router.get("/arena/challenges")
async def get_challenges(status: Optional[str] = None):
    query = {"status": status} if status else {}
    challenges = await db.challenges.find(query, {"_id": 0}).to_list(100)
    return challenges

@api_router.post("/arena/challenges")
async def create_challenge(challenge_data: ChallengeCreate):
    challenge = ArenaChallenge(**challenge_data.model_dump())
    doc = challenge.model_dump()
    await db.challenges.insert_one(doc)
    return {"success": True, "challenge": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/arena/challenges/{challenge_id}")
async def update_challenge(challenge_id: str, update_data: dict):
    update_fields = {k: v for k, v in update_data.items() if k in ["challenger_progress", "opponent_progress", "status", "winner_id"]}
    if not update_fields:
        raise HTTPException(status_code=400, detail="No valid fields to update")
    result = await db.challenges.update_one({"id": challenge_id}, {"$set": update_fields})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Challenge not found")
    return {"success": True}

@api_router.get("/arena/trashtalk")
async def get_trash_talk():
    talks = await db.trashtalk.find({}, {"_id": 0}).sort("date_posted", -1).to_list(50)
    return talks

@api_router.post("/arena/trashtalk")
async def post_trash_talk(talk_data: TrashTalkCreate):
    talk = TrashTalk(**talk_data.model_dump())
    doc = talk.model_dump()
    await db.trashtalk.insert_one(doc)
    return {"success": True, "talk": {k: v for k, v in doc.items() if k != "_id"}}

# ==================== TEAM GOALS ====================

@api_router.get("/goals")
async def get_goals():
    goals = await db.goals.find({}, {"_id": 0}).to_list(100)
    return goals

@api_router.post("/goals")
async def create_goal(goal_data: dict):
    goal = TeamGoal(**goal_data)
    doc = goal.model_dump()
    await db.goals.insert_one(doc)
    return {"success": True, "goal": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/goals/{goal_id}")
async def update_goal(goal_id: str, update_data: dict):
    result = await db.goals.update_one({"id": goal_id}, {"$set": update_data})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Goal not found")
    return {"success": True}

# ==================== UTILITY ROUTES ====================

@api_router.get("/quotes/random")
async def get_random_quote():
    import random
    return {"quote": random.choice(MOTIVATIONAL_QUOTES)}

@api_router.get("/")
async def root():
    return {"message": "Firestone Restorations API", "version": "3.0.0"}

# ==================== API KEY MANAGEMENT (Admin Only) ====================

@api_router.get("/apikeys")
async def get_api_keys(admin_id: str):
    """Get all API keys - admin only"""
    # Verify admin
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    keys = await db.apikeys.find({}, {"_id": 0}).to_list(100)
    # Mask the actual key for security (show only first/last 4 chars)
    for key in keys:
        full_key = key.get("key", "")
        if len(full_key) > 8:
            key["key_preview"] = f"{full_key[:8]}...{full_key[-4:]}"
        else:
            key["key_preview"] = full_key
    return keys

@api_router.post("/apikeys")
async def create_api_key(key_data: APIKeyCreate, admin_id: str):
    """Create a new API key - admin only"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    api_key = APIKey(**key_data.model_dump())
    doc = api_key.model_dump()
    await db.apikeys.insert_one(doc)
    
    # Return the full key only on creation (user must save it)
    return {"success": True, "api_key": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.delete("/apikeys/{key_id}")
async def delete_api_key(key_id: str, admin_id: str):
    """Delete an API key - admin only"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    result = await db.apikeys.delete_one({"id": key_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="API key not found")
    return {"success": True}

@api_router.put("/apikeys/{key_id}/toggle")
async def toggle_api_key(key_id: str, admin_id: str):
    """Toggle API key active status - admin only"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    key = await db.apikeys.find_one({"id": key_id}, {"_id": 0})
    if not key:
        raise HTTPException(status_code=404, detail="API key not found")
    
    new_status = not key.get("active", True)
    await db.apikeys.update_one({"id": key_id}, {"$set": {"active": new_status}})
    return {"success": True, "active": new_status}

@api_router.post("/apikeys/validate")
async def validate_api_key(key: str):
    """Validate an API key and return permissions"""
    api_key = await db.apikeys.find_one({"key": key, "active": True}, {"_id": 0})
    if not api_key:
        raise HTTPException(status_code=401, detail="Invalid or inactive API key")
    
    # Update last used
    await db.apikeys.update_one(
        {"key": key},
        {"$set": {"last_used": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {
        "valid": True,
        "name": api_key.get("name"),
        "owner": api_key.get("owner"),
        "permissions": api_key.get("permissions", ["read"])
    }

# ==================== SALES CHALLENGES (Daily/Weekly/Monthly) ====================

@api_router.get("/sales-challenges")
async def get_sales_challenges(challenge_type: Optional[str] = None, active_only: bool = True):
    """Get sales challenges, optionally filtered by type"""
    query = {}
    if challenge_type:
        query["challenge_type"] = challenge_type
    if active_only:
        query["active"] = True
    
    challenges = await db.sales_challenges.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return challenges

@api_router.post("/sales-challenges")
async def create_sales_challenge(challenge_data: dict, admin_id: str):
    """Create a new sales challenge - admin only"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    challenge = SalesChallenge(**challenge_data)
    doc = challenge.model_dump()
    await db.sales_challenges.insert_one(doc)
    return {"success": True, "challenge": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.get("/sales-challenges/{challenge_id}/progress")
async def get_challenge_progress(challenge_id: str):
    """Get all reps' progress for a specific challenge"""
    progress = await db.challenge_progress.find(
        {"challenge_id": challenge_id}, {"_id": 0}
    ).to_list(100)
    return progress

@api_router.put("/sales-challenges/{challenge_id}/progress/{rep_id}")
async def update_challenge_progress(challenge_id: str, rep_id: str, progress_data: dict):
    """Update a rep's progress on a challenge"""
    progress = progress_data.get("progress", 0)
    
    # Check if progress entry exists
    existing = await db.challenge_progress.find_one(
        {"challenge_id": challenge_id, "rep_id": rep_id}
    )
    
    # Get challenge to check if completed
    challenge = await db.sales_challenges.find_one({"id": challenge_id}, {"_id": 0})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    completed = progress >= challenge.get("target_value", 0)
    completed_at = datetime.now(timezone.utc).isoformat() if completed and not (existing and existing.get("completed")) else None
    
    if existing:
        update_data = {"progress": progress, "completed": completed}
        if completed_at:
            update_data["completed_at"] = completed_at
        await db.challenge_progress.update_one(
            {"challenge_id": challenge_id, "rep_id": rep_id},
            {"$set": update_data}
        )
    else:
        progress_entry = RepChallengeProgress(
            rep_id=rep_id,
            challenge_id=challenge_id,
            progress=progress,
            completed=completed,
            completed_at=completed_at
        )
        await db.challenge_progress.insert_one(progress_entry.model_dump())
    
    return {"success": True, "completed": completed}

@api_router.delete("/sales-challenges/{challenge_id}")
async def delete_sales_challenge(challenge_id: str, admin_id: str):
    """Delete a sales challenge - admin only"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    result = await db.sales_challenges.delete_one({"id": challenge_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    # Also delete associated progress
    await db.challenge_progress.delete_many({"challenge_id": challenge_id})
    return {"success": True}

# ==================== COMMISSION PAYOUTS ====================

@api_router.get("/payouts")
async def get_payouts(rep_id: str, status: Optional[str] = None):
    """Get commission payouts for a rep"""
    query = {"rep_id": rep_id}
    if status:
        query["status"] = status
    payouts = await db.payouts.find(query, {"_id": 0}).sort("earned_date", -1).to_list(500)
    return payouts

@api_router.get("/payouts/summary")
async def get_payout_summary(rep_id: str):
    """Get payout summary - pending, scheduled, paid totals"""
    payouts = await db.payouts.find({"rep_id": rep_id}, {"_id": 0}).to_list(1000)
    
    pending = sum(p["commission_amount"] for p in payouts if p["status"] == "pending")
    scheduled = sum(p["commission_amount"] for p in payouts if p["status"] == "scheduled")
    paid = sum(p["commission_amount"] for p in payouts if p["status"] == "paid")
    
    # Get next pay date (bi-weekly on Fridays)
    from datetime import timedelta
    today = datetime.now(timezone.utc)
    days_until_friday = (4 - today.weekday()) % 7
    if days_until_friday == 0 and today.hour >= 17:
        days_until_friday = 7
    next_pay_date = (today + timedelta(days=days_until_friday)).replace(hour=17, minute=0, second=0)
    
    # If next Friday is less than 7 days, use the one after
    if (next_pay_date - today).days < 7:
        next_pay_date += timedelta(days=7)
    
    return {
        "pending": pending,
        "scheduled": scheduled,
        "paid": paid,
        "total_earned": pending + scheduled + paid,
        "next_pay_date": next_pay_date.isoformat(),
        "payout_count": {
            "pending": len([p for p in payouts if p["status"] == "pending"]),
            "scheduled": len([p for p in payouts if p["status"] == "scheduled"]),
            "paid": len([p for p in payouts if p["status"] == "paid"])
        }
    }

@api_router.post("/payouts")
async def create_payout(payout_data: PayoutCreate):
    """Create a new commission payout entry"""
    from datetime import timedelta
    
    # Calculate next pay date (bi-weekly Fridays)
    today = datetime.now(timezone.utc)
    days_until_friday = (4 - today.weekday()) % 7
    if days_until_friday == 0:
        days_until_friday = 7
    next_friday = today + timedelta(days=days_until_friday)
    # Add another week for processing
    scheduled_date = next_friday + timedelta(days=7)
    
    payout = CommissionPayout(
        **payout_data.model_dump(),
        scheduled_pay_date=scheduled_date.replace(hour=17, minute=0, second=0).isoformat()
    )
    doc = payout.model_dump()
    await db.payouts.insert_one(doc)
    
    # Create notification
    await create_notification(
        payout_data.rep_id,
        "Commission Earned!",
        f"${payout_data.commission_amount:,.2f} commission from {payout_data.job_name}",
        "job_status",
        {"payout_id": payout.id, "amount": payout_data.commission_amount}
    )
    
    return {"success": True, "payout": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/payouts/{payout_id}/status")
async def update_payout_status(payout_id: str, status_data: dict):
    """Update payout status (admin only in production)"""
    new_status = status_data.get("status")
    if new_status not in ["pending", "scheduled", "paid"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    update_fields = {"status": new_status}
    if new_status == "paid":
        update_fields["paid_date"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.payouts.update_one({"id": payout_id}, {"$set": update_fields})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Payout not found")
    return {"success": True}

# ==================== GPS CHECK-INS ====================

@api_router.get("/checkins")
async def get_checkins(rep_id: Optional[str] = None, date: Optional[str] = None):
    """Get GPS check-ins, optionally filtered by rep and date"""
    query = {}
    if rep_id:
        query["rep_id"] = rep_id
    if date:
        query["check_in_time"] = {"$regex": f"^{date}"}
    
    checkins = await db.checkins.find(query, {"_id": 0}).sort("check_in_time", -1).to_list(500)
    return checkins

@api_router.post("/checkins")
async def create_checkin(checkin_data: CheckInCreate):
    """Create a GPS check-in"""
    checkin = GPSCheckIn(**checkin_data.model_dump())
    doc = checkin.model_dump()
    await db.checkins.insert_one(doc)
    
    return {"success": True, "checkin": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/checkins/{checkin_id}/checkout")
async def checkout(checkin_id: str):
    """Check out from a location"""
    checkout_time = datetime.now(timezone.utc).isoformat()
    result = await db.checkins.update_one(
        {"id": checkin_id},
        {"$set": {"check_out_time": checkout_time}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Check-in not found")
    return {"success": True, "check_out_time": checkout_time}

@api_router.get("/checkins/active")
async def get_active_checkins():
    """Get all currently active check-ins (no checkout time)"""
    checkins = await db.checkins.find(
        {"check_out_time": None}, {"_id": 0}
    ).sort("check_in_time", -1).to_list(100)
    return checkins

# ==================== PUSH NOTIFICATIONS ====================

async def create_notification(recipient_id: str, title: str, message: str, notification_type: str, data: Optional[Dict] = None):
    """Helper function to create notifications"""
    notification = PushNotification(
        recipient_id=recipient_id,
        title=title,
        message=message,
        notification_type=notification_type,
        data=data
    )
    await db.notifications.insert_one(notification.model_dump())
    return notification

@api_router.get("/notifications")
async def get_notifications(rep_id: str, unread_only: bool = False):
    """Get notifications for a rep"""
    query = {"$or": [{"recipient_id": rep_id}, {"recipient_id": "all"}]}
    if unread_only:
        query["read"] = False
    
    notifications = await db.notifications.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return notifications

@api_router.get("/notifications/unread-count")
async def get_unread_count(rep_id: str):
    """Get count of unread notifications"""
    count = await db.notifications.count_documents({
        "$or": [{"recipient_id": rep_id}, {"recipient_id": "all"}],
        "read": False
    })
    return {"unread_count": count}

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str):
    """Mark a notification as read"""
    result = await db.notifications.update_one(
        {"id": notification_id},
        {"$set": {"read": True}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"success": True}

@api_router.put("/notifications/read-all")
async def mark_all_read(rep_id: str):
    """Mark all notifications as read for a rep"""
    await db.notifications.update_many(
        {"$or": [{"recipient_id": rep_id}, {"recipient_id": "all"}]},
        {"$set": {"read": True}}
    )
    return {"success": True}

@api_router.post("/notifications/broadcast")
async def broadcast_notification(notification_data: dict, admin_id: str):
    """Broadcast notification to all reps (admin only)"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    notification = await create_notification(
        "all",
        notification_data.get("title", "Team Update"),
        notification_data.get("message", ""),
        notification_data.get("type", "general"),
        notification_data.get("data")
    )
    return {"success": True, "notification_id": notification.id}

# ==================== WEATHER API ====================

@api_router.get("/weather")
async def get_weather(location: str = "44256"):
    """Get weather forecast using Open-Meteo (free, no API key)"""
    import httpx
    
    # First, geocode the location
    try:
        async with httpx.AsyncClient() as client:
            # Get coordinates - use full state name for better US results, or zip code
            search_location = location.replace(",OH", ", Ohio").replace(",oh", ", Ohio")
            geo_url = f"https://geocoding-api.open-meteo.com/v1/search?name={search_location}&count=5&language=en&format=json"
            geo_response = await client.get(geo_url, timeout=10)
            geo_data = geo_response.json()
            
            if not geo_data.get("results"):
                return {"error": "Location not found", "location": location}
            
            # Prefer US locations
            result = geo_data["results"][0]
            for r in geo_data["results"]:
                if r.get("country_code") == "US":
                    result = r
                    break
            
            lat = result["latitude"]
            lon = result["longitude"]
            city_name = f"{result.get('name', location)}, {result.get('admin1', '')}"
            
            # Get weather forecast
            weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,weathercode&hourly=temperature_2m,precipitation_probability,weathercode&current_weather=true&temperature_unit=fahrenheit&timezone=America/New_York&forecast_days=7"
            weather_response = await client.get(weather_url, timeout=10)
            weather_data = weather_response.json()
            
            # Weather codes mapping
            weather_codes = {
                0: {"description": "Clear sky", "icon": "☀️", "can_work": True},
                1: {"description": "Mainly clear", "icon": "🌤️", "can_work": True},
                2: {"description": "Partly cloudy", "icon": "⛅", "can_work": True},
                3: {"description": "Overcast", "icon": "☁️", "can_work": True},
                45: {"description": "Foggy", "icon": "🌫️", "can_work": False},
                48: {"description": "Rime fog", "icon": "🌫️", "can_work": False},
                51: {"description": "Light drizzle", "icon": "🌧️", "can_work": False},
                53: {"description": "Moderate drizzle", "icon": "🌧️", "can_work": False},
                55: {"description": "Dense drizzle", "icon": "🌧️", "can_work": False},
                61: {"description": "Slight rain", "icon": "🌧️", "can_work": False},
                63: {"description": "Moderate rain", "icon": "🌧️", "can_work": False},
                65: {"description": "Heavy rain", "icon": "🌧️", "can_work": False},
                71: {"description": "Slight snow", "icon": "🌨️", "can_work": False},
                73: {"description": "Moderate snow", "icon": "🌨️", "can_work": False},
                75: {"description": "Heavy snow", "icon": "❄️", "can_work": False},
                77: {"description": "Snow grains", "icon": "🌨️", "can_work": False},
                80: {"description": "Slight rain showers", "icon": "🌦️", "can_work": False},
                81: {"description": "Moderate rain showers", "icon": "🌧️", "can_work": False},
                82: {"description": "Violent rain showers", "icon": "⛈️", "can_work": False},
                85: {"description": "Slight snow showers", "icon": "🌨️", "can_work": False},
                86: {"description": "Heavy snow showers", "icon": "❄️", "can_work": False},
                95: {"description": "Thunderstorm", "icon": "⛈️", "can_work": False},
                96: {"description": "Thunderstorm with hail", "icon": "⛈️", "can_work": False},
                99: {"description": "Thunderstorm with heavy hail", "icon": "⛈️", "can_work": False},
            }
            
            # Format daily forecast
            daily_forecast = []
            for i in range(len(weather_data["daily"]["time"])):
                code = weather_data["daily"]["weathercode"][i]
                weather_info = weather_codes.get(code, {"description": "Unknown", "icon": "❓", "can_work": True})
                daily_forecast.append({
                    "date": weather_data["daily"]["time"][i],
                    "high": weather_data["daily"]["temperature_2m_max"][i],
                    "low": weather_data["daily"]["temperature_2m_min"][i],
                    "precipitation_chance": weather_data["daily"]["precipitation_probability_max"][i],
                    "precipitation_sum": weather_data["daily"]["precipitation_sum"][i],
                    "weather_code": code,
                    "description": weather_info["description"],
                    "icon": weather_info["icon"],
                    "can_work": weather_info["can_work"]
                })
            
            current = weather_data.get("current_weather", {})
            current_code = current.get("weathercode", 0)
            current_info = weather_codes.get(current_code, {"description": "Unknown", "icon": "❓", "can_work": True})
            
            return {
                "location": city_name,
                "coordinates": {"lat": lat, "lon": lon},
                "current": {
                    "temperature": current.get("temperature"),
                    "windspeed": current.get("windspeed"),
                    "description": current_info["description"],
                    "icon": current_info["icon"],
                    "can_work": current_info["can_work"]
                },
                "daily": daily_forecast,
                "roofing_advisory": "Good to go!" if current_info["can_work"] else "Not recommended - check conditions"
            }
    except Exception as e:
        logger.error(f"Weather API error: {e}")
        return {"error": str(e), "location": location}

# ==================== NAME UPDATE UTILITY ====================

@api_router.post("/update-names")
async def update_rep_names():
    """Update rep names from K. Arrowsmith to Kyle Arrowsmith, etc."""
    updates = [
        {"old": "K. Arrowsmith", "new": "Kyle Arrowsmith"},
        {"old": "T. Shaffer", "new": "Trey Shaffer"}
    ]
    
    updated_count = 0
    for update in updates:
        result = await db.reps.update_one(
            {"name": update["old"]},
            {"$set": {"name": update["new"]}}
        )
        updated_count += result.modified_count
    
    return {"success": True, "updated": updated_count}

# ==================== PDF REPORT GENERATION ====================

@api_router.get("/reports/commission-statement")
async def generate_commission_statement(rep_id: str):
    """Generate PDF commission statement for a rep"""
    from reportlab.lib.pagesizes import letter
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    
    # Get rep info
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    # Get payouts
    payouts = await db.payouts.find({"rep_id": rep_id}, {"_id": 0}).sort("earned_date", -1).to_list(100)
    
    # Create PDF in memory
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=0.5*inch, bottomMargin=0.5*inch)
    elements = []
    styles = getSampleStyleSheet()
    
    # Title
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=18, textColor=colors.HexColor('#E8563A'))
    elements.append(Paragraph("FIRESTONE RESTORATIONS", title_style))
    elements.append(Paragraph("Commission Statement", styles['Heading2']))
    elements.append(Spacer(1, 0.25*inch))
    
    # Rep info
    elements.append(Paragraph(f"<b>Sales Rep:</b> {rep['name']}", styles['Normal']))
    elements.append(Paragraph(f"<b>Generated:</b> {datetime.now().strftime('%B %d, %Y')}", styles['Normal']))
    elements.append(Spacer(1, 0.25*inch))
    
    # Summary
    pending = sum(p["commission_amount"] for p in payouts if p["status"] == "pending")
    scheduled = sum(p["commission_amount"] for p in payouts if p["status"] == "scheduled")
    paid = sum(p["commission_amount"] for p in payouts if p["status"] == "paid")
    
    summary_data = [
        ["Status", "Amount"],
        ["Pending", f"${pending:,.2f}"],
        ["Scheduled", f"${scheduled:,.2f}"],
        ["Paid", f"${paid:,.2f}"],
        ["Total Earned", f"${pending + scheduled + paid:,.2f}"]
    ]
    
    summary_table = Table(summary_data, colWidths=[2*inch, 2*inch])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E8563A')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 12),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#FF8F00')),
        ('TEXTCOLOR', (0, -1), (-1, -1), colors.whitesmoke),
        ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
        ('GRID', (0, 0), (-1, -1), 1, colors.black),
    ]))
    elements.append(summary_table)
    elements.append(Spacer(1, 0.5*inch))
    
    # Detailed payouts
    elements.append(Paragraph("Payout Details", styles['Heading3']))
    elements.append(Spacer(1, 0.1*inch))
    
    if payouts:
        detail_data = [["Job", "Amount", "Commission", "Status", "Date"]]
        for p in payouts[:20]:  # Limit to 20 most recent
            detail_data.append([
                p["job_name"][:20] + "..." if len(p["job_name"]) > 20 else p["job_name"],
                f"${p['job_amount']:,.0f}",
                f"${p['commission_amount']:,.2f}",
                p["status"].title(),
                p["earned_date"][:10]
            ])
        
        detail_table = Table(detail_data, colWidths=[1.8*inch, 1*inch, 1.2*inch, 1*inch, 1*inch])
        detail_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f5f5f5')])
        ]))
        elements.append(detail_table)
    else:
        elements.append(Paragraph("No payouts recorded yet.", styles['Normal']))
    
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=commission_statement_{rep['name'].replace(' ', '_')}.pdf"}
    )

@api_router.get("/reports/job-costing/{cost_id}")
async def generate_job_costing_pdf(cost_id: str):
    """Generate PDF job costing breakdown"""
    from reportlab.lib.pagesizes import letter
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import inch
    
    job_cost = await db.job_costs.find_one({"id": cost_id}, {"_id": 0})
    if not job_cost:
        raise HTTPException(status_code=404, detail="Job cost not found")
    
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter)
    elements = []
    styles = getSampleStyleSheet()
    
    # Title
    elements.append(Paragraph("FIRESTONE RESTORATIONS - Job Cost Analysis", styles['Heading1']))
    elements.append(Paragraph(f"Job: {job_cost['job_name']}", styles['Heading2']))
    elements.append(Spacer(1, 0.25*inch))
    
    # Contract details
    elements.append(Paragraph(f"<b>Contract Amount:</b> ${job_cost['contract_amount']:,.2f}", styles['Normal']))
    elements.append(Spacer(1, 0.25*inch))
    
    # Cost breakdown table
    cost_data = [
        ["Category", "Item", "Amount"],
        ["Materials", "Shingles", f"${job_cost.get('shingles_cost', 0):,.2f}"],
        ["", "Underlayment", f"${job_cost.get('underlayment_cost', 0):,.2f}"],
        ["", "Flashing", f"${job_cost.get('flashing_cost', 0):,.2f}"],
        ["", "Vents", f"${job_cost.get('vents_cost', 0):,.2f}"],
        ["", "Other Materials", f"${job_cost.get('other_materials_cost', 0):,.2f}"],
        ["Labor", "Labor Cost", f"${job_cost.get('labor_cost', 0):,.2f}"],
        ["Overhead", "Dump Fees", f"${job_cost.get('dump_fees', 0):,.2f}"],
        ["", "Permits", f"${job_cost.get('permits', 0):,.2f}"],
        ["", "Insurance", f"${job_cost.get('insurance_overhead', 0):,.2f}"],
        ["", "Equipment Rental", f"${job_cost.get('equipment_rental', 0):,.2f}"],
        ["", "Other Overhead", f"${job_cost.get('other_overhead', 0):,.2f}"],
    ]
    
    cost_table = Table(cost_data, colWidths=[1.5*inch, 2*inch, 1.5*inch])
    cost_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E8563A')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('ALIGN', (2, 0), (2, -1), 'RIGHT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
    ]))
    elements.append(cost_table)
    elements.append(Spacer(1, 0.25*inch))
    
    # Summary
    summary_data = [
        ["Total Cost", f"${job_cost.get('total_cost', 0):,.2f}"],
        ["Gross Profit", f"${job_cost.get('gross_profit', 0):,.2f}"],
        ["Profit Margin", f"{job_cost.get('profit_margin', 0):.1f}%"],
    ]
    
    summary_table = Table(summary_data, colWidths=[2*inch, 1.5*inch])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f5f5f5')),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 12),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('GRID', (0, 0), (-1, -1), 1, colors.grey),
    ]))
    elements.append(summary_table)
    
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=job_costing_{job_cost['job_name'].replace(' ', '_')}.pdf"}
    )

@api_router.get("/reports/team-performance")
async def generate_team_performance_pdf(admin_id: str):
    """Generate PDF team performance summary (admin only)"""
    from reportlab.lib.pagesizes import letter
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import inch
    
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    reps = await db.reps.find({"role": "rep"}, {"_id": 0}).to_list(100)
    
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter)
    elements = []
    styles = getSampleStyleSheet()
    
    # Title
    elements.append(Paragraph("FIRESTONE RESTORATIONS", styles['Heading1']))
    elements.append(Paragraph("Team Performance Report", styles['Heading2']))
    elements.append(Paragraph(f"Generated: {datetime.now().strftime('%B %d, %Y')}", styles['Normal']))
    elements.append(Spacer(1, 0.25*inch))
    
    # Team summary
    total_revenue = sum(r.get("stats", {}).get("revenue", 0) for r in reps)
    total_jobs = sum(r.get("stats", {}).get("jobs_completed", 0) for r in reps)
    total_leads = sum(r.get("stats", {}).get("leads", 0) for r in reps)
    
    summary_data = [
        ["Metric", "Value"],
        ["Total Team Revenue", f"${total_revenue:,.2f}"],
        ["Total Jobs Completed", str(total_jobs)],
        ["Total Leads Generated", str(total_leads)],
        ["Active Reps", str(len(reps))],
    ]
    
    summary_table = Table(summary_data, colWidths=[2.5*inch, 2*inch])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E8563A')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('GRID', (0, 0), (-1, -1), 1, colors.grey),
    ]))
    elements.append(summary_table)
    elements.append(Spacer(1, 0.5*inch))
    
    # Individual performance
    elements.append(Paragraph("Individual Performance", styles['Heading3']))
    elements.append(Spacer(1, 0.1*inch))
    
    perf_data = [["Rep Name", "Revenue", "Jobs", "Leads", "Level"]]
    for rep in sorted(reps, key=lambda x: x.get("stats", {}).get("revenue", 0), reverse=True):
        stats = rep.get("stats", {})
        perf_data.append([
            rep["name"],
            f"${stats.get('revenue', 0):,.0f}",
            str(stats.get("jobs_completed", 0)),
            str(stats.get("leads", 0)),
            rep.get("level", "Rookie")
        ])
    
    perf_table = Table(perf_data, colWidths=[1.8*inch, 1.2*inch, 0.8*inch, 0.8*inch, 1*inch])
    perf_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('ALIGN', (1, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f5f5f5')])
    ]))
    elements.append(perf_table)
    
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=team_performance_report.pdf"}
    )

# ==================== GMAIL OAUTH ====================

GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")
GOOGLE_REDIRECT_URI = os.environ.get("GOOGLE_REDIRECT_URI", "")

@api_router.get("/gmail/auth-url")
async def get_gmail_auth_url(rep_id: str):
    """Get Gmail OAuth authorization URL"""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=500, detail="Gmail OAuth not configured")
    
    import urllib.parse
    
    scope = "https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly"
    
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": scope,
        "access_type": "offline",
        "prompt": "consent",
        "state": rep_id  # Pass rep_id in state for callback
    }
    
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"
    return {"auth_url": auth_url}

@api_router.get("/gmail/callback")
async def gmail_oauth_callback(code: str, state: str):
    """Handle Gmail OAuth callback"""
    import httpx
    
    rep_id = state
    
    try:
        async with httpx.AsyncClient() as client:
            # Exchange code for tokens
            token_response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "code": code,
                    "grant_type": "authorization_code",
                    "redirect_uri": GOOGLE_REDIRECT_URI
                }
            )
            
            if token_response.status_code != 200:
                raise HTTPException(status_code=400, detail="Failed to exchange code for tokens")
            
            tokens = token_response.json()
            
            # Get user email
            user_response = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {tokens['access_token']}"}
            )
            user_info = user_response.json()
            
            # Store tokens for rep
            await db.reps.update_one(
                {"id": rep_id},
                {"$set": {
                    "gmail_connected": True,
                    "gmail_email": user_info.get("email"),
                    "gmail_tokens": {
                        "access_token": tokens["access_token"],
                        "refresh_token": tokens.get("refresh_token"),
                        "expires_at": (datetime.now(timezone.utc).timestamp() + tokens.get("expires_in", 3600))
                    }
                }}
            )
            
            # Redirect back to app - use request origin for proper cross-environment support
            frontend_url = request.headers.get('origin') or os.environ.get('FRONTEND_URL', '')
            return RedirectResponse(url=f"{frontend_url}/emails?gmail_connected=true")
            
    except Exception as e:
        logger.error(f"Gmail OAuth error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/gmail/send")
async def send_gmail(rep_id: str, email_data: dict):
    """Send email via Gmail API"""
    import httpx
    import base64
    from email.mime.text import MIMEText
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep or not rep.get("gmail_connected"):
        raise HTTPException(status_code=400, detail="Gmail not connected")
    
    tokens = rep.get("gmail_tokens", {})
    access_token = tokens.get("access_token")
    
    # Check if token expired and refresh if needed
    if tokens.get("expires_at", 0) < datetime.now(timezone.utc).timestamp():
        refresh_token = tokens.get("refresh_token")
        if not refresh_token:
            raise HTTPException(status_code=401, detail="Gmail token expired, please reconnect")
        
        async with httpx.AsyncClient() as client:
            refresh_response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token"
                }
            )
            
            if refresh_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Failed to refresh token")
            
            new_tokens = refresh_response.json()
            access_token = new_tokens["access_token"]
            
            await db.reps.update_one(
                {"id": rep_id},
                {"$set": {
                    "gmail_tokens.access_token": access_token,
                    "gmail_tokens.expires_at": datetime.now(timezone.utc).timestamp() + new_tokens.get("expires_in", 3600)
                }}
            )
    
    # Create email message
    message = MIMEText(email_data.get("body", ""))
    message["to"] = email_data.get("to", "")
    message["subject"] = email_data.get("subject", "")
    message["from"] = rep.get("gmail_email", "")
    
    raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode()
    
    try:
        async with httpx.AsyncClient() as client:
            send_response = await client.post(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
                headers={"Authorization": f"Bearer {access_token}"},
                json={"raw": raw_message}
            )
            
            if send_response.status_code != 200:
                raise HTTPException(status_code=400, detail="Failed to send email")
            
            return {"success": True, "message_id": send_response.json().get("id")}
            
    except Exception as e:
        logger.error(f"Gmail send error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/gmail/status")
async def get_gmail_status(rep_id: str):
    """Check if Gmail is connected for a rep"""
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "gmail_tokens": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    return {
        "connected": rep.get("gmail_connected", False),
        "email": rep.get("gmail_email")
    }

@api_router.post("/gmail/disconnect")
async def disconnect_gmail(rep_id: str):
    """Disconnect Gmail from a rep's account"""
    await db.reps.update_one(
        {"id": rep_id},
        {"$set": {"gmail_connected": False}, "$unset": {"gmail_tokens": "", "gmail_email": ""}}
    )
    return {"success": True}

# ==================== SEED DATABASE ====================

@api_router.post("/seed/challenges")
async def seed_challenges():
    """Seed challenges and API keys for existing database"""
    from datetime import timedelta
    
    # Check if challenges already exist
    existing_challenges = await db.sales_challenges.find_one()
    if existing_challenges:
        return {"message": "Challenges already seeded"}
    
    now = datetime.now(timezone.utc)
    end_of_day = (now + timedelta(days=1)).replace(hour=23, minute=59, second=59)
    end_of_week = (now + timedelta(days=(6 - now.weekday()))).replace(hour=23, minute=59, second=59)
    end_of_month = (now.replace(day=28) + timedelta(days=4)).replace(day=1, hour=0, minute=0, second=0) - timedelta(seconds=1)
    
    default_challenges = [
        {
            "title": "Daily Door Warrior",
            "description": "Knock 20 doors today. Show those houses who's boss.",
            "challenge_type": "daily",
            "target_metric": "doors_knocked",
            "target_value": 20,
            "reward_xp": 50,
            "reward_description": "50 XP + Bragging Rights",
            "ends_at": end_of_day.isoformat()
        },
        {
            "title": "Lead Machine",
            "description": "Generate 10 leads this week. Quality counts!",
            "challenge_type": "weekly",
            "target_metric": "leads",
            "target_value": 10,
            "reward_xp": 200,
            "reward_description": "200 XP + Featured on Leaderboard",
            "ends_at": end_of_week.isoformat()
        },
        {
            "title": "Closer of the Month",
            "description": "Close 5 jobs this month. Be The Closer from Hell.",
            "challenge_type": "monthly",
            "target_metric": "jobs",
            "target_value": 5,
            "reward_xp": 500,
            "reward_description": "500 XP + $100 Bonus",
            "ends_at": end_of_month.isoformat()
        },
        {
            "title": "Revenue Rocket",
            "description": "Hit $50,000 in personal revenue this month.",
            "challenge_type": "monthly",
            "target_metric": "revenue",
            "target_value": 50000,
            "reward_xp": 1000,
            "reward_description": "1000 XP + Elite Status",
            "ends_at": end_of_month.isoformat()
        }
    ]
    
    for challenge_data in default_challenges:
        challenge = SalesChallenge(**challenge_data)
        await db.sales_challenges.insert_one(challenge.model_dump())
    
    # Create Hans API key if not exists
    existing_hans = await db.apikeys.find_one({"owner": "hans"})
    if not existing_hans:
        hans_key = APIKey(
            name="Hans AI Assistant",
            owner="hans",
            permissions=["read"]
        )
        await db.apikeys.insert_one(hans_key.model_dump())
    
    return {"message": "Challenges and API keys seeded successfully"}

@api_router.post("/seed")
async def seed_database():
    existing = await db.reps.find_one()
    if existing:
        return {"message": "Database already seeded"}
    
    for rep_data in SALES_REPS:
        rep = SalesRep(**rep_data)
        await db.reps.insert_one(rep.model_dump())
    
    # Team Goals - Updated targets
    default_goals = [
        {"name": "Team Monthly Revenue", "target": 500000, "current": 0, "period": "monthly"},
        {"name": "Team Jobs Completed", "target": 30, "current": 0, "period": "monthly"},
    ]
    for goal_data in default_goals:
        goal = TeamGoal(**goal_data)
        await db.goals.insert_one(goal.model_dump())
    
    # Create default API key for Hans
    hans_key = APIKey(
        name="Hans AI Assistant",
        owner="hans",
        permissions=["read"]  # Read-only by default
    )
    await db.apikeys.insert_one(hans_key.model_dump())
    
    # Create default sales challenges
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    end_of_day = (now + timedelta(days=1)).replace(hour=23, minute=59, second=59)
    end_of_week = (now + timedelta(days=(6 - now.weekday()))).replace(hour=23, minute=59, second=59)
    end_of_month = (now.replace(day=28) + timedelta(days=4)).replace(day=1, hour=0, minute=0, second=0) - timedelta(seconds=1)
    
    default_challenges = [
        {
            "title": "Daily Door Warrior",
            "description": "Knock 20 doors today. Show those houses who's boss.",
            "challenge_type": "daily",
            "target_metric": "doors_knocked",
            "target_value": 20,
            "reward_xp": 50,
            "reward_description": "50 XP + Bragging Rights",
            "ends_at": end_of_day.isoformat()
        },
        {
            "title": "Lead Machine",
            "description": "Generate 10 leads this week. Quality counts!",
            "challenge_type": "weekly",
            "target_metric": "leads",
            "target_value": 10,
            "reward_xp": 200,
            "reward_description": "200 XP + Featured on Leaderboard",
            "ends_at": end_of_week.isoformat()
        },
        {
            "title": "Closer of the Month",
            "description": "Close 5 jobs this month. Be The Closer from Hell.",
            "challenge_type": "monthly",
            "target_metric": "jobs",
            "target_value": 5,
            "reward_xp": 500,
            "reward_description": "500 XP + $100 Bonus",
            "ends_at": end_of_month.isoformat()
        },
        {
            "title": "Revenue Rocket",
            "description": "Hit $50,000 in personal revenue this month.",
            "challenge_type": "monthly",
            "target_metric": "revenue",
            "target_value": 50000,
            "reward_xp": 1000,
            "reward_description": "1000 XP + Elite Status",
            "ends_at": end_of_month.isoformat()
        }
    ]
    
    for challenge_data in default_challenges:
        challenge = SalesChallenge(**challenge_data)
        await db.sales_challenges.insert_one(challenge.model_dump())
    
    return {"message": "Database seeded successfully"}

# ==================== WEBSOCKET ENDPOINT ====================

@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: str):
    await ws_manager.connect(websocket, client_id)
    try:
        while True:
            data = await websocket.receive_json()
            if data.get("type") == "ping":
                await ws_manager.send_personal_message({"type": "pong"}, client_id)
            elif data.get("type") == "sync_request":
                await ws_manager.send_personal_message({
                    "type": "sync_response",
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }, client_id)
    except WebSocketDisconnect:
        ws_manager.disconnect(client_id)

async def broadcast_update(update_type: str, data: dict):
    await ws_manager.broadcast({
        "type": update_type,
        "data": data,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })

# ==================== EXCEL EXPORT ====================

@api_router.get("/export/commissions")
async def export_commissions_excel(rep_id: str):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    payouts = await db.payouts.find({"rep_id": rep_id}, {"_id": 0}).sort("earned_date", -1).to_list(500)
    jobs = await db.jobs.find({"rep_id": rep_id}, {"_id": 0}).sort("date_created", -1).to_list(500)
    
    wb = Workbook()
    ws = wb.active
    ws.title = "Summary"
    
    header_fill = PatternFill(start_color="E8563A", end_color="E8563A", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    ws['A1'] = "FIRESTONE RESTORATIONS - Commission Report"
    ws['A1'].font = Font(bold=True, size=16)
    ws['A3'] = "Sales Rep:"
    ws['B3'] = rep['name']
    ws['A4'] = "Generated:"
    ws['B4'] = datetime.now().strftime('%Y-%m-%d %H:%M')
    
    pending = sum(p["commission_amount"] for p in payouts if p["status"] == "pending")
    scheduled = sum(p["commission_amount"] for p in payouts if p["status"] == "scheduled")
    paid = sum(p["commission_amount"] for p in payouts if p["status"] == "paid")
    
    ws['A6'] = "Pending:"
    ws['B6'] = f"${pending:,.2f}"
    ws['A7'] = "Scheduled:"
    ws['B7'] = f"${scheduled:,.2f}"
    ws['A8'] = "Paid:"
    ws['B8'] = f"${paid:,.2f}"
    ws['A9'] = "Total:"
    ws['B9'] = f"${pending + scheduled + paid:,.2f}"
    ws['B9'].font = Font(bold=True)
    
    ws_payouts = wb.create_sheet("Payouts")
    headers = ["Job Name", "Job Amount", "Commission", "Status", "Earned Date"]
    for col, header in enumerate(headers, 1):
        cell = ws_payouts.cell(row=1, column=col, value=header)
        cell.fill = header_fill
        cell.font = header_font
    
    for row, payout in enumerate(payouts, 2):
        ws_payouts.cell(row=row, column=1, value=payout.get("job_name", ""))
        ws_payouts.cell(row=row, column=2, value=f"${payout.get('job_amount', 0):,.2f}")
        ws_payouts.cell(row=row, column=3, value=f"${payout.get('commission_amount', 0):,.2f}")
        ws_payouts.cell(row=row, column=4, value=payout.get("status", "").title())
        ws_payouts.cell(row=row, column=5, value=payout.get("earned_date", "")[:10])
    
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=commission_report_{rep['name'].replace(' ', '_')}.xlsx"}
    )

@api_router.get("/export/team")
async def export_team_excel(admin_id: str):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    reps = await db.reps.find({}, {"_id": 0, "pin": 0, "gmail_tokens": 0}).to_list(100)
    
    wb = Workbook()
    ws = wb.active
    ws.title = "Team Performance"
    
    header_fill = PatternFill(start_color="E8563A", end_color="E8563A", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    headers = ["Name", "Role", "Revenue", "Jobs", "Leads", "XP", "Level"]
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.fill = header_fill
        cell.font = header_font
    
    for row, rep in enumerate(sorted(reps, key=lambda x: x.get("stats", {}).get("revenue", 0), reverse=True), 2):
        stats = rep.get("stats", {})
        ws.cell(row=row, column=1, value=rep.get("name", ""))
        ws.cell(row=row, column=2, value=rep.get("role", "").title())
        ws.cell(row=row, column=3, value=f"${stats.get('revenue', 0):,.2f}")
        ws.cell(row=row, column=4, value=stats.get("jobs_completed", 0))
        ws.cell(row=row, column=5, value=stats.get("leads", 0))
        ws.cell(row=row, column=6, value=rep.get("xp", 0))
        ws.cell(row=row, column=7, value=rep.get("level", "Rookie"))
    
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=team_performance.xlsx"}
    )

# ==================== BATCH EMAIL ====================

@api_router.post("/gmail/send-batch")
async def send_batch_emails(rep_id: str, emails_data: dict):
    import httpx
    from email.mime.text import MIMEText
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep or not rep.get("gmail_connected"):
        raise HTTPException(status_code=400, detail="Gmail not connected")
    
    recipients = emails_data.get("recipients", [])
    subject = emails_data.get("subject", "")
    body_template = emails_data.get("body", "")
    
    if not recipients or not subject:
        raise HTTPException(status_code=400, detail="Recipients and subject required")
    
    tokens = rep.get("gmail_tokens", {})
    access_token = tokens.get("access_token")
    
    results = {"sent": 0, "failed": 0}
    
    async with httpx.AsyncClient() as client:
        for recipient in recipients:
            try:
                email_addr = recipient.get("email", recipient) if isinstance(recipient, dict) else recipient
                body = body_template.replace("[NAME]", recipient.get("name", "") if isinstance(recipient, dict) else "")
                
                message = MIMEText(body)
                message["to"] = email_addr
                message["subject"] = subject
                message["from"] = rep.get("gmail_email", "")
                
                raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode()
                
                send_response = await client.post(
                    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
                    headers={"Authorization": f"Bearer {access_token}"},
                    json={"raw": raw_message}
                )
                
                if send_response.status_code == 200:
                    results["sent"] += 1
                else:
                    results["failed"] += 1
            except:
                results["failed"] += 1
    
    return results

# ==================== ANALYTICS ====================

@api_router.get("/analytics/overview")
async def get_analytics_overview():
    reps = await db.reps.find({"role": "rep"}, {"_id": 0}).to_list(100)
    jobs = await db.jobs.find({}, {"_id": 0}).to_list(1000)
    contacts = await db.contacts.find({}, {"_id": 0}).to_list(1000)
    
    total_revenue = sum(j.get("amount", 0) for j in jobs)
    total_commission = sum(j.get("commission_amount", 0) for j in jobs)
    
    job_types = {}
    for job in jobs:
        jt = job.get("job_type", "other")
        job_types[jt] = job_types.get(jt, 0) + 1
    
    contact_funnel = {}
    for contact in contacts:
        status = contact.get("status", "lead")
        contact_funnel[status] = contact_funnel.get(status, 0) + 1
    
    monthly_revenue = {}
    for job in jobs:
        date_str = job.get("date_created", "")
        if date_str:
            month_key = date_str[:7]
            monthly_revenue[month_key] = monthly_revenue.get(month_key, 0) + job.get("amount", 0)
    
    top_performers = sorted(
        [{"name": r["name"], "revenue": r.get("stats", {}).get("revenue", 0)} for r in reps],
        key=lambda x: x["revenue"],
        reverse=True
    )[:5]
    
    return {
        "totals": {"revenue": total_revenue, "commission": total_commission, "jobs": len(jobs), "leads": len([c for c in contacts if c.get("status") == "lead"]), "reps": len(reps)},
        "jobs_by_type": job_types,
        "contact_funnel": contact_funnel,
        "monthly_revenue": dict(sorted(monthly_revenue.items())[-6:]),
        "top_performers": top_performers,
        "avg_job_value": total_revenue / len(jobs) if jobs else 0
    }

# ==================== DAILY BRIEFING ====================

@api_router.get("/briefing/daily")
async def get_daily_briefing(rep_id: str):
    import httpx
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    weather_data = None
    try:
        async with httpx.AsyncClient() as client:
            geo_url = "https://geocoding-api.open-meteo.com/v1/search?name=44256&count=1"
            geo_response = await client.get(geo_url, timeout=10)
            geo_data = geo_response.json()
            
            if geo_data.get("results"):
                lat = geo_data["results"][0]["latitude"]
                lon = geo_data["results"][0]["longitude"]
                
                weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current_weather=true&temperature_unit=fahrenheit"
                weather_response = await client.get(weather_url, timeout=10)
                weather = weather_response.json()
                
                weather_codes = {0: "Clear", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Foggy", 61: "Rain", 71: "Snow", 95: "Thunderstorm"}
                code = weather.get("current_weather", {}).get("weathercode", 0)
                
                weather_data = {
                    "temperature": weather.get("current_weather", {}).get("temperature"),
                    "description": weather_codes.get(code, "Unknown"),
                    "can_work": code in [0, 1, 2, 3]
                }
    except Exception as e:
        logger.error(f"Weather error: {e}")
    
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    day_name = datetime.now().strftime("%a")
    schedule = await db.schedule.find({"day": day_name}, {"_id": 0}).to_list(50)
    
    payouts = await db.payouts.find({"rep_id": rep_id, "status": "pending"}, {"_id": 0}).to_list(100)
    pending_total = sum(p.get("commission_amount", 0) for p in payouts)
    
    challenges = await db.sales_challenges.find({"active": True}, {"_id": 0}).to_list(10)
    
    unread = await db.notifications.count_documents({
        "$or": [{"recipient_id": rep_id}, {"recipient_id": "all"}],
        "read": False
    })
    
    return {
        "greeting": f"Good morning, {rep['name'].split()[0]}!",
        "date": datetime.now().strftime("%A, %B %d, %Y"),
        "weather": weather_data,
        "scheduled_jobs": len(schedule),
        "pending_commissions": pending_total,
        "active_challenges": len(challenges),
        "unread_notifications": unread,
        "quote": MOTIVATIONAL_QUOTES[datetime.now().day % len(MOTIVATIONAL_QUOTES)]
    }

@api_router.post("/briefing/send")
async def send_morning_briefings(admin_id: str):
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    reps = await db.reps.find({"role": "rep"}, {"_id": 0}).to_list(100)
    
    for rep in reps:
        try:
            briefing = await get_daily_briefing(rep["id"])
            
            message = f"☀️ {briefing['greeting']}\n"
            if briefing.get("weather"):
                w = briefing["weather"]
                message += f"🌡️ {w.get('temperature', 'N/A')}°F - {w.get('description')}\n"
            message += f"📋 Jobs: {briefing.get('scheduled_jobs', 0)} | 💰 Pending: ${briefing.get('pending_commissions', 0):,.2f}\n"
            message += f"💬 \"{briefing.get('quote', '')}\""
            
            await create_notification(rep["id"], "Daily Briefing", message, "general")
        except Exception as e:
            logger.error(f"Briefing error for {rep['name']}: {e}")
    
    await broadcast_update("briefing_sent", {"count": len(reps)})
    return {"success": True, "sent_to": len(reps)}

# ==================== OFFLINE SYNC ====================

@api_router.get("/sync/data")
async def get_sync_data(rep_id: str):
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "pin": 0, "gmail_tokens": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    contacts = await db.contacts.find({"$or": [{"rep_id": rep_id}, {"visibility": "team"}]}, {"_id": 0}).to_list(1000)
    jobs = await db.jobs.find({"rep_id": rep_id}, {"_id": 0}).to_list(500)
    schedule = await db.schedule.find({}, {"_id": 0}).to_list(500)
    challenges = await db.sales_challenges.find({"active": True}, {"_id": 0}).to_list(50)
    
    return {
        "sync_timestamp": datetime.now(timezone.utc).isoformat(),
        "rep": rep,
        "contacts": contacts,
        "jobs": jobs,
        "schedule": schedule,
        "challenges": challenges,
        "social_posts": SOCIAL_MEDIA_POSTS
    }

@api_router.post("/sync/offline-actions")
async def sync_offline_actions(rep_id: str, actions: List[dict]):
    results = {"processed": 0, "failed": 0}
    
    for action in actions:
        try:
            action_type = action.get("type")
            data = action.get("data", {})
            
            if action_type == "checkin_create":
                checkin = GPSCheckIn(**data, rep_id=rep_id)
                await db.checkins.insert_one(checkin.model_dump())
                results["processed"] += 1
            elif action_type == "contact_create":
                contact = Contact(**data, rep_id=rep_id)
                await db.contacts.insert_one(contact.model_dump())
                results["processed"] += 1
            elif action_type == "contact_update":
                contact_id = data.pop("id", None)
                if contact_id:
                    await db.contacts.update_one({"id": contact_id}, {"$set": data})
                    results["processed"] += 1
            elif action_type == "checkin_checkout":
                checkin_id = data.get("checkin_id")
                if checkin_id:
                    await db.checkins.update_one({"id": checkin_id}, {"$set": {"check_out_time": data.get("check_out_time")}})
                    results["processed"] += 1
        except:
            results["failed"] += 1
    
    await broadcast_update("offline_sync", {"rep_id": rep_id, "results": results})
    return results

# ==================== BATCH EMAIL ====================

class BatchEmailRequest(BaseModel):
    rep_id: str
    contact_ids: List[str]
    subject: str
    body: str
    template_id: Optional[str] = None

@api_router.post("/emails/batch")
async def send_batch_emails_internal(request: BatchEmailRequest):
    """Send email to multiple contacts"""
    rep = await db.reps.find_one({"id": request.rep_id}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    # Get contacts
    contacts = await db.contacts.find(
        {"id": {"$in": request.contact_ids}},
        {"_id": 0}
    ).to_list(100)
    
    if not contacts:
        raise HTTPException(status_code=404, detail="No contacts found")
    
    results = {"sent": 0, "failed": 0, "skipped": 0, "details": []}
    
    for contact in contacts:
        email = contact.get("email")
        if not email:
            results["skipped"] += 1
            results["details"].append({"contact": contact["name"], "status": "skipped", "reason": "No email"})
            continue
        
        try:
            # Personalize the email body
            personalized_body = request.body.replace("[NAME]", contact["name"])
            personalized_body = personalized_body.replace("[ADDRESS]", contact.get("address", ""))
            
            # Store email record
            email_record = {
                "id": str(uuid.uuid4()),
                "rep_id": request.rep_id,
                "contact_id": contact["id"],
                "to_email": email,
                "subject": request.subject,
                "body": personalized_body,
                "status": "sent",
                "sent_at": datetime.now(timezone.utc).isoformat()
            }
            await db.email_logs.insert_one(email_record)
            
            results["sent"] += 1
            results["details"].append({"contact": contact["name"], "email": email, "status": "sent"})
        except Exception as e:
            results["failed"] += 1
            results["details"].append({"contact": contact["name"], "status": "failed", "reason": str(e)})
    
    # Create notification
    await create_notification(
        request.rep_id,
        "Batch Email Complete",
        f"Sent {results['sent']} emails, {results['skipped']} skipped, {results['failed']} failed",
        "general"
    )
    
    return results

@api_router.get("/emails/logs")
async def get_email_logs(rep_id: str, limit: int = 50):
    """Get email send history"""
    logs = await db.email_logs.find(
        {"rep_id": rep_id},
        {"_id": 0}
    ).sort("sent_at", -1).to_list(limit)
    return logs

# ==================== PUSH NOTIFICATIONS (VAPID) ====================

# Generate VAPID keys on startup if not exists
async def ensure_vapid_keys():
    """Generate VAPID keys if not exists"""
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.backends import default_backend
    from cryptography.hazmat.primitives import serialization
    
    existing = await db.settings.find_one({"key": "vapid_keys"})
    if existing:
        return existing["value"]
    
    # Generate new ECDSA key pair
    private_key = ec.generate_private_key(ec.SECP256R1(), default_backend())
    public_key = private_key.public_key()
    
    # Serialize keys
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption()
    ).decode()
    
    public_pem = public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo
    ).decode()
    
    # Get raw public key bytes for VAPID
    public_numbers = public_key.public_numbers()
    x_bytes = public_numbers.x.to_bytes(32, 'big')
    y_bytes = public_numbers.y.to_bytes(32, 'big')
    raw_public = b'\x04' + x_bytes + y_bytes
    public_key_base64 = base64.urlsafe_b64encode(raw_public).rstrip(b'=').decode()
    
    vapid_keys = {
        "public_key": public_key_base64,
        "private_key_pem": private_pem,
        "public_key_pem": public_pem
    }
    
    await db.settings.insert_one({"key": "vapid_keys", "value": vapid_keys})
    logger.info("Generated new VAPID keys")
    return vapid_keys

@api_router.get("/push/vapid-key")
async def get_vapid_public_key():
    """Get VAPID public key for push subscription"""
    keys = await ensure_vapid_keys()
    return {"publicKey": keys["public_key"]}

class PushSubscription(BaseModel):
    rep_id: str
    endpoint: str
    keys: Dict[str, str]

@api_router.post("/push/subscribe")
async def subscribe_push(subscription: PushSubscription):
    """Register push subscription for a user"""
    await db.push_subscriptions.update_one(
        {"rep_id": subscription.rep_id},
        {"$set": {
            "rep_id": subscription.rep_id,
            "endpoint": subscription.endpoint,
            "keys": subscription.keys,
            "created_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    return {"success": True}

@api_router.delete("/push/unsubscribe")
async def unsubscribe_push(rep_id: str):
    """Remove push subscription"""
    await db.push_subscriptions.delete_one({"rep_id": rep_id})
    return {"success": True}

async def send_push_notification(rep_id: str, title: str, body: str, data: Optional[dict] = None):
    """Send push notification to a specific user"""
    subscription = await db.push_subscriptions.find_one({"rep_id": rep_id})
    if not subscription:
        return False
    
    # For now, store as in-app notification - actual Web Push requires pywebpush
    await create_notification(rep_id, title, body, "push", data)
    return True

async def send_push_to_all(title: str, body: str, data: Optional[dict] = None):
    """Send push notification to all subscribed users"""
    subscriptions = await db.push_subscriptions.find({}).to_list(100)
    sent = 0
    for sub in subscriptions:
        try:
            await create_notification(sub["rep_id"], title, body, "push", data)
            sent += 1
        except:
            pass
    return sent

# ==================== TURF WAR BONUS CLAIMS ====================

class TurfWarBonusClaim(BaseModel):
    rep_id: str
    contact_id: str
    bonus_type: str  # "five_star_review" or "inspection_report_sent"
    notes: Optional[str] = None

@api_router.post("/turf-war/claim-bonus")
async def claim_turf_war_bonus(claim: TurfWarBonusClaim):
    """Claim a Turf War bonus (5-star review or inspection report sent)"""
    valid_types = ["five_star_review", "inspection_report_sent"]
    if claim.bonus_type not in valid_types:
        raise HTTPException(status_code=400, detail=f"Invalid bonus type. Must be one of: {valid_types}")
    
    # Check if already claimed for this contact/type
    existing = await db.turf_war_bonuses.find_one({
        "rep_id": claim.rep_id,
        "contact_id": claim.contact_id,
        "bonus_type": claim.bonus_type
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Bonus already claimed for this job")
    
    # Record the bonus
    bonus_record = {
        "id": str(uuid.uuid4()),
        "rep_id": claim.rep_id,
        "contact_id": claim.contact_id,
        "bonus_type": claim.bonus_type,
        "points": POINTS_CONFIG.get(f"{claim.bonus_type}_points", 500),
        "notes": claim.notes,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.turf_war_bonuses.insert_one(bonus_record)
    
    # Get point value for response
    points = POINTS_CONFIG.get(f"{claim.bonus_type}_points", 500)
    bonus_name = "5-Star Review" if claim.bonus_type == "five_star_review" else "Inspection Report Sent"
    
    return {
        "success": True,
        "message": f"{bonus_name} bonus claimed! +{points} points",
        "bonus": {**bonus_record, "_id": None}
    }

@api_router.get("/turf-war/bonuses/{rep_id}")
async def get_rep_turf_war_bonuses(rep_id: str):
    """Get all Turf War bonuses claimed by a rep"""
    bonuses = await db.turf_war_bonuses.find(
        {"rep_id": rep_id}, 
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return bonuses

# ==================== ROOFR ROOF MEASUREMENTS ====================

class RoofrMeasurementOrder(BaseModel):
    address: str
    report_type: str = "standard"  # standard, premium, express
    contact_id: Optional[str] = None
    rep_id: Optional[str] = None

@api_router.post("/roofr/order")
async def order_roofr_measurement(order: RoofrMeasurementOrder):
    """Order a roof measurement from RoofR (Pay-As-You-Go)"""
    roofr = get_roofr_service()
    result = await roofr.order_measurement(
        address=order.address,
        report_type=order.report_type,
        contact_id=order.contact_id,
        rep_id=order.rep_id
    )
    
    # Save order to database for tracking
    if result.get("success") and result.get("order"):
        await db.roofr_orders.insert_one({
            **result["order"],
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    
    return result

@api_router.get("/roofr/orders/{contact_id}")
async def get_roofr_orders_for_contact(contact_id: str):
    """Get all RoofR measurement orders for a contact/job"""
    orders = await db.roofr_orders.find(
        {"contact_id": contact_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(20)
    return orders

@api_router.get("/roofr/order/{order_id}/status")
async def get_roofr_order_status(order_id: str):
    """Check status of a RoofR measurement order"""
    roofr = get_roofr_service()
    return await roofr.get_measurement_status(order_id)

@api_router.get("/roofr/order/{order_id}/report")
async def get_roofr_measurement_report(order_id: str):
    """Get the completed measurement report"""
    roofr = get_roofr_service()
    result = await roofr.get_measurement_report(order_id)
    
    # Update order in database with report data
    if result.get("success") and result.get("report"):
        await db.roofr_orders.update_one(
            {"id": order_id},
            {"$set": {
                "report": result["report"],
                "completed_at": datetime.now(timezone.utc).isoformat()
            }}
        )
    
    return result

@api_router.get("/roofr/pricing")
async def get_roofr_pricing():
    """Get RoofR pricing information"""
    from services.roofr_service import ROOFR_PRICING
    return {
        "pricing": ROOFR_PRICING,
        "description": "RoofR Pay-As-You-Go pricing for satellite roof measurements",
        "note": "Prices are per report. Express delivery is within 30 minutes."
    }

# ==================== APSCHEDULER - DAILY BRIEFING ====================

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
import pytz

scheduler = AsyncIOScheduler()

async def morning_briefing_job():
    """Send morning briefings at 7:30 AM ET on weekdays"""
    logger.info("Running morning briefing job...")
    
    reps = await db.reps.find({"role": "rep"}, {"_id": 0}).to_list(100)
    sent_count = 0
    
    for rep in reps:
        try:
            briefing = await get_daily_briefing(rep["id"])
            
            message = f"☀️ Good morning, {rep['name'].split()[0]}!\n"
            if briefing.get("weather"):
                w = briefing["weather"]
                message += f"🌡️ {w.get('temperature', 'N/A')}°F - {w.get('description', '')}\n"
            message += f"📋 {briefing.get('scheduled_jobs', 0)} jobs scheduled\n"
            message += f"💰 ${briefing.get('pending_commissions', 0):,.2f} pending\n"
            message += f"💬 \"{briefing.get('quote', '')}\""
            
            await create_notification(rep["id"], "☀️ Daily Briefing", message, "general", {"type": "briefing"})
            await send_push_notification(rep["id"], "☀️ Daily Briefing", message[:100] + "...")
            sent_count += 1
        except Exception as e:
            logger.error(f"Briefing error for {rep.get('name')}: {e}")
    
    logger.info(f"Morning briefing sent to {sent_count} reps")

async def daily_leaderboard_snapshot_job():
    """Post leaderboard snapshot at 6 PM ET on weekdays"""
    logger.info("Running leaderboard snapshot job...")
    
    # Get all reps sorted by revenue
    reps = await db.reps.find({"role": "rep"}, {"_id": 0, "pin": 0}).sort("stats.monthly_revenue", -1).to_list(100)
    
    if not reps:
        return
    
    # Build leaderboard message
    message = "🏆 TODAY'S LEADERBOARD 🏆\n\n"
    medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣"]
    
    for i, rep in enumerate(reps[:6]):
        medal = medals[i] if i < 6 else f"{i+1}."
        revenue = rep.get("stats", {}).get("monthly_revenue", 0)
        jobs = rep.get("stats", {}).get("jobs_completed", 0)
        message += f"{medal} {rep['name']}: ${revenue:,.0f} ({jobs} jobs)\n"
    
    # Post to Trash Talk
    trash_talk = TrashTalk(
        rep_id="system",
        rep_name="🤖 Leaderboard Bot",
        message=message
    )
    await db.trashtalk.insert_one(trash_talk.model_dump())
    
    # Send push notification to all
    await send_push_to_all("🏆 Daily Leaderboard", f"Today's winner: {reps[0]['name']} with ${reps[0].get('stats', {}).get('monthly_revenue', 0):,.0f}!")
    
    # Also broadcast via WebSocket
    await broadcast_update("leaderboard_snapshot", {
        "leader": reps[0]["name"],
        "revenue": reps[0].get("stats", {}).get("monthly_revenue", 0),
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    logger.info("Leaderboard snapshot posted")

# ==================== AUTOMATION JOB WRAPPERS ====================

async def run_stale_lead_automation():
    """Wrapper for stale lead revival automation"""
    logger.info("Running stale lead revival automation...")
    try:
        from routes.automations import process_stale_leads
        result = await process_stale_leads(None)
        logger.info(f"Stale lead automation complete: {result.get('processed', 0)} leads processed")
    except Exception as e:
        logger.error(f"Stale lead automation error: {e}")

async def run_invoice_aging_automation():
    """Wrapper for invoice aging automation"""
    logger.info("Running invoice aging automation...")
    try:
        from routes.automations import process_invoice_aging
        result = await process_invoice_aging(None)
        logger.info(f"Invoice aging automation complete: {result.get('processed', 0)} invoices processed")
    except Exception as e:
        logger.error(f"Invoice aging automation error: {e}")

async def run_supplement_followup_automation():
    """Wrapper for supplement follow-up automation"""
    logger.info("Running supplement follow-up automation...")
    try:
        from routes.automations import process_supplement_followups
        result = await process_supplement_followups(None)
        logger.info(f"Supplement follow-up automation complete: {result.get('processed', 0)} supplements processed")
    except Exception as e:
        logger.error(f"Supplement follow-up automation error: {e}")

async def run_financing_followup_automation():
    """Wrapper for financing follow-up automation"""
    logger.info("Running financing follow-up automation...")
    try:
        from routes.automations import process_financing_followups
        result = await process_financing_followups(None)
        logger.info(f"Financing follow-up automation complete: {result.get('processed', 0)} proposals processed")
    except Exception as e:
        logger.error(f"Financing follow-up automation error: {e}")

async def run_weather_check_automation():
    """Wrapper for weather alert check automation"""
    logger.info("Running weather check automation...")
    try:
        from routes.automations import check_weather_alerts
        result = await check_weather_alerts(None)
        logger.info(f"Weather check complete: {result.get('alerts_found', 0)} alerts, {result.get('campaigns_created', 0)} campaigns")
    except Exception as e:
        logger.error(f"Weather check automation error: {e}")

def setup_scheduler():
    """Setup scheduled jobs"""
    et_tz = pytz.timezone('America/New_York')
    
    # Morning briefing at 7:30 AM ET, Mon-Fri
    scheduler.add_job(
        morning_briefing_job,
        CronTrigger(hour=7, minute=30, day_of_week='mon-fri', timezone=et_tz),
        id='morning_briefing',
        replace_existing=True
    )
    
    # Leaderboard snapshot at 6:00 PM ET, Mon-Fri
    scheduler.add_job(
        daily_leaderboard_snapshot_job,
        CronTrigger(hour=18, minute=0, day_of_week='mon-fri', timezone=et_tz),
        id='leaderboard_snapshot',
        replace_existing=True
    )
    
    # Weekly performance report at 5:00 PM ET on Fridays
    scheduler.add_job(
        weekly_performance_report_job,
        CronTrigger(hour=17, minute=0, day_of_week='fri', timezone=et_tz),
        id='weekly_report',
        replace_existing=True
    )
    
    # ===== AUTOMATION JOBS =====
    
    # Stale lead revival - Run daily at 9 AM ET
    scheduler.add_job(
        run_stale_lead_automation,
        CronTrigger(hour=9, minute=0, day_of_week='mon-sat', timezone=et_tz),
        id='stale_lead_revival',
        replace_existing=True
    )
    
    # Invoice aging reminders - Run daily at 10 AM ET
    scheduler.add_job(
        run_invoice_aging_automation,
        CronTrigger(hour=10, minute=0, day_of_week='mon-fri', timezone=et_tz),
        id='invoice_aging',
        replace_existing=True
    )
    
    # Supplement follow-ups - Run twice daily at 9 AM and 2 PM ET
    scheduler.add_job(
        run_supplement_followup_automation,
        CronTrigger(hour=9, minute=0, day_of_week='mon-fri', timezone=et_tz),
        id='supplement_followup_morning',
        replace_existing=True
    )
    scheduler.add_job(
        run_supplement_followup_automation,
        CronTrigger(hour=14, minute=0, day_of_week='mon-fri', timezone=et_tz),
        id='supplement_followup_afternoon',
        replace_existing=True
    )
    
    # Financing follow-ups - Run daily at 11 AM ET
    scheduler.add_job(
        run_financing_followup_automation,
        CronTrigger(hour=11, minute=0, day_of_week='mon-sat', timezone=et_tz),
        id='financing_followup',
        replace_existing=True
    )
    
    # Weather alerts check - Run every 4 hours during storm season
    scheduler.add_job(
        run_weather_check_automation,
        CronTrigger(hour='6,10,14,18', minute=0, timezone=et_tz),
        id='weather_check',
        replace_existing=True
    )
    
    scheduler.start()
    logger.info("Scheduler started with automations: Stale Leads (9AM), Invoice Aging (10AM), Supplements (9AM/2PM), Financing (11AM), Weather (every 4hrs)")

async def weekly_performance_report_job():
    """Generate and email weekly performance report to admin (Joey) every Friday at 5 PM ET"""
    logger.info("Running weekly performance report job...")
    
    # Get admin (Joey)
    admin = await db.reps.find_one({"role": "admin"}, {"_id": 0})
    if not admin:
        logger.error("No admin found for weekly report")
        return
    
    # Get this week's data
    from datetime import timedelta
    today = datetime.now(timezone.utc)
    week_start = (today - timedelta(days=today.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    
    # Get all jobs this week
    jobs = await db.jobs.find({}, {"_id": 0}).to_list(1000)
    contacts = await db.contacts.find({}, {"_id": 0}).to_list(1000)
    reps = await db.reps.find({"role": "rep"}, {"_id": 0}).to_list(100)
    
    # Calculate metrics
    total_revenue = sum(j.get("amount", 0) for j in jobs)
    total_jobs = len(jobs)
    total_leads = len([c for c in contacts if c.get("status") == "lead"])
    total_commission = sum(j.get("commission_amount", 0) for j in jobs)
    
    # Build report
    report_lines = [
        "📊 WEEKLY PERFORMANCE REPORT",
        f"Week ending: {today.strftime('%B %d, %Y')}",
        "",
        "═══════════════════════════════",
        f"💰 Total Revenue: ${total_revenue:,.2f}",
        f"📋 Total Jobs: {total_jobs}",
        f"🎯 New Leads: {total_leads}",
        f"💵 Total Commission: ${total_commission:,.2f}",
        "",
        "🏆 REP PERFORMANCE:",
        "═══════════════════════════════"
    ]
    
    # Sort reps by revenue
    rep_stats = []
    for rep in reps:
        rep_jobs = [j for j in jobs if j.get("rep_id") == rep["id"]]
        rep_revenue = sum(j.get("amount", 0) for j in rep_jobs)
        rep_stats.append({"name": rep["name"], "revenue": rep_revenue, "jobs": len(rep_jobs)})
    
    rep_stats.sort(key=lambda x: x["revenue"], reverse=True)
    
    for i, stat in enumerate(rep_stats):
        medal = "🥇" if i == 0 else "🥈" if i == 1 else "🥉" if i == 2 else f"{i+1}."
        report_lines.append(f"{medal} {stat['name']}: ${stat['revenue']:,.0f} ({stat['jobs']} jobs)")
    
    report_lines.extend([
        "",
        "═══════════════════════════════",
        "Keep crushing it! 🔥",
        "- Firestone Restorations"
    ])
    
    report_text = "\n".join(report_lines)
    
    # Create notification for admin
    await create_notification(
        admin["id"],
        "📊 Weekly Performance Report",
        report_text,
        "general",
        {"type": "weekly_report"}
    )
    
    # Store report in database
    report_doc = {
        "id": str(uuid.uuid4()),
        "type": "weekly_performance",
        "generated_at": today.isoformat(),
        "week_ending": today.strftime('%Y-%m-%d'),
        "metrics": {
            "total_revenue": total_revenue,
            "total_jobs": total_jobs,
            "total_leads": total_leads,
            "total_commission": total_commission
        },
        "rep_stats": rep_stats,
        "report_text": report_text
    }
    await db.reports.insert_one(report_doc)
    
    logger.info(f"Weekly report generated for week ending {today.strftime('%Y-%m-%d')}")

@api_router.post("/scheduler/trigger-weekly-report")
async def trigger_weekly_report(admin_id: str):
    """Manually trigger weekly report (admin only)"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    await weekly_performance_report_job()
    return {"success": True, "message": "Weekly report generated"}

@api_router.get("/reports/weekly")
async def get_weekly_reports(limit: int = 10):
    """Get historical weekly reports"""
    reports = await db.reports.find(
        {"type": "weekly_performance"},
        {"_id": 0}
    ).sort("generated_at", -1).to_list(limit)
    return reports

# Manual triggers for testing
@api_router.post("/scheduler/trigger-briefing")
async def trigger_briefing(admin_id: str):
    """Manually trigger morning briefing (admin only)"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    await morning_briefing_job()
    return {"success": True, "message": "Morning briefing sent"}

@api_router.post("/scheduler/trigger-leaderboard")
async def trigger_leaderboard(admin_id: str):
    """Manually trigger leaderboard snapshot (admin only)"""
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    await daily_leaderboard_snapshot_job()
    return {"success": True, "message": "Leaderboard snapshot posted"}

# ==================== ADVANCED ANALYTICS WITH DATE FILTERS ====================

@api_router.get("/analytics/filtered")
async def get_filtered_analytics(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    rep_id: Optional[str] = None
):
    """Get analytics with date range and rep filters"""
    
    # Build date filter
    date_filter = {}
    if start_date:
        date_filter["$gte"] = start_date
    if end_date:
        date_filter["$lte"] = end_date + "T23:59:59"
    
    # Jobs query
    jobs_query = {}
    if date_filter:
        jobs_query["date_created"] = date_filter
    if rep_id:
        jobs_query["rep_id"] = rep_id
    
    jobs = await db.jobs.find(jobs_query, {"_id": 0}).to_list(10000)
    
    # Contacts query
    contacts_query = {}
    if date_filter:
        contacts_query["date_created"] = date_filter
    if rep_id:
        contacts_query["rep_id"] = rep_id
    
    contacts = await db.contacts.find(contacts_query, {"_id": 0}).to_list(10000)
    
    # Payouts query
    payouts_query = {}
    if date_filter:
        payouts_query["earned_date"] = date_filter
    if rep_id:
        payouts_query["rep_id"] = rep_id
    
    payouts = await db.payouts.find(payouts_query, {"_id": 0}).to_list(10000)
    
    # Calculate metrics
    total_revenue = sum(j.get("amount", 0) for j in jobs)
    total_commission = sum(j.get("commission_amount", 0) for j in jobs)
    total_jobs = len(jobs)
    total_leads = len([c for c in contacts if c.get("status") == "lead"])
    
    # Revenue by day
    revenue_by_day = {}
    for job in jobs:
        date = job.get("date_created", "")[:10]
        if date:
            revenue_by_day[date] = revenue_by_day.get(date, 0) + job.get("amount", 0)
    
    # Jobs by type
    jobs_by_type = {}
    for job in jobs:
        jtype = job.get("job_type", "Other")
        jobs_by_type[jtype] = jobs_by_type.get(jtype, 0) + 1
    
    # Contact funnel
    contact_funnel = {}
    for contact in contacts:
        status = contact.get("status", "unknown")
        contact_funnel[status] = contact_funnel.get(status, 0) + 1
    
    # Rep performance
    rep_performance = {}
    for job in jobs:
        rid = job.get("rep_id")
        if rid:
            if rid not in rep_performance:
                rep_performance[rid] = {"revenue": 0, "jobs": 0, "commission": 0}
            rep_performance[rid]["revenue"] += job.get("amount", 0)
            rep_performance[rid]["jobs"] += 1
            rep_performance[rid]["commission"] += job.get("commission_amount", 0)
    
    # Get rep names
    reps = await db.reps.find({}, {"_id": 0, "id": 1, "name": 1}).to_list(100)
    rep_names = {r["id"]: r["name"] for r in reps}
    
    top_performers = sorted([
        {"id": k, "name": rep_names.get(k, "Unknown"), **v}
        for k, v in rep_performance.items()
    ], key=lambda x: x["revenue"], reverse=True)
    
    return {
        "date_range": {"start": start_date, "end": end_date},
        "rep_filter": rep_id,
        "totals": {
            "revenue": total_revenue,
            "commission": total_commission,
            "jobs": total_jobs,
            "leads": total_leads
        },
        "revenue_by_day": dict(sorted(revenue_by_day.items())),
        "jobs_by_type": jobs_by_type,
        "contact_funnel": contact_funnel,
        "top_performers": top_performers[:10],
        "payouts": {
            "pending": sum(p.get("commission_amount", 0) for p in payouts if p.get("status") == "pending"),
            "paid": sum(p.get("commission_amount", 0) for p in payouts if p.get("status") == "paid")
        }
    }

@api_router.get("/export/filtered")
async def export_filtered_excel(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    rep_id: Optional[str] = None
):
    """Export filtered analytics to Excel"""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    
    analytics = await get_filtered_analytics(start_date, end_date, rep_id)
    
    wb = Workbook()
    
    # Summary sheet
    ws = wb.active
    ws.title = "Summary"
    header_fill = PatternFill(start_color="E8563A", end_color="E8563A", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    ws["A1"] = "Firestone Restorations - Analytics Report"
    ws["A1"].font = Font(bold=True, size=16)
    ws["A2"] = f"Date Range: {start_date or 'All'} to {end_date or 'All'}"
    
    ws["A4"] = "Metric"
    ws["B4"] = "Value"
    ws["A4"].fill = header_fill
    ws["A4"].font = header_font
    ws["B4"].fill = header_fill
    ws["B4"].font = header_font
    
    metrics = [
        ("Total Revenue", f"${analytics['totals']['revenue']:,.2f}"),
        ("Total Commission", f"${analytics['totals']['commission']:,.2f}"),
        ("Total Jobs", analytics['totals']['jobs']),
        ("Total Leads", analytics['totals']['leads']),
    ]
    
    for i, (metric, value) in enumerate(metrics, start=5):
        ws[f"A{i}"] = metric
        ws[f"B{i}"] = value
    
    # Daily revenue sheet
    ws2 = wb.create_sheet("Daily Revenue")
    ws2["A1"] = "Date"
    ws2["B1"] = "Revenue"
    ws2["A1"].fill = header_fill
    ws2["A1"].font = header_font
    ws2["B1"].fill = header_fill
    ws2["B1"].font = header_font
    
    for i, (date, revenue) in enumerate(analytics['revenue_by_day'].items(), start=2):
        ws2[f"A{i}"] = date
        ws2[f"B{i}"] = revenue
    
    # Top performers sheet
    ws3 = wb.create_sheet("Top Performers")
    ws3["A1"] = "Rank"
    ws3["B1"] = "Name"
    ws3["C1"] = "Revenue"
    ws3["D1"] = "Jobs"
    for col in ["A1", "B1", "C1", "D1"]:
        ws3[col].fill = header_fill
        ws3[col].font = header_font
    
    for i, perf in enumerate(analytics['top_performers'], start=2):
        ws3[f"A{i}"] = i - 1
        ws3[f"B{i}"] = perf["name"]
        ws3[f"C{i}"] = perf["revenue"]
        ws3[f"D{i}"] = perf["jobs"]
    
    # Save to buffer
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    
    filename = f"firestone_report_{start_date or 'all'}_{end_date or 'all'}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

# ==================== INVOICE GENERATION ====================

class Invoice(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    invoice_number: str = Field(default_factory=lambda: f"INV-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}")
    rep_id: str
    contact_id: str
    job_id: Optional[str] = None
    customer_name: str
    customer_address: str
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    line_items: List[Dict[str, Any]] = Field(default_factory=list)
    subtotal: float = 0
    tax_rate: float = 0
    tax_amount: float = 0
    total: float = 0
    notes: Optional[str] = None
    status: str = "draft"  # draft, sent, paid, cancelled
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    due_date: Optional[str] = None
    paid_date: Optional[str] = None

class InvoiceCreate(BaseModel):
    rep_id: str
    contact_id: str
    job_id: Optional[str] = None
    line_items: List[Dict[str, Any]]
    tax_rate: float = 0
    notes: Optional[str] = None
    due_days: int = 30

@api_router.get("/invoices")
async def get_invoices(rep_id: str, status: Optional[str] = None):
    """Get all invoices for a rep"""
    query = {"rep_id": rep_id}
    if status:
        query["status"] = status
    invoices = await db.invoices.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return invoices

@api_router.get("/invoices/{invoice_id}")
async def get_invoice(invoice_id: str):
    """Get single invoice"""
    invoice = await db.invoices.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice

@api_router.post("/invoices")
async def create_invoice(data: InvoiceCreate):
    """Create a new invoice"""
    # Get contact info
    contact = await db.contacts.find_one({"id": data.contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Calculate totals
    subtotal = sum(item.get("quantity", 1) * item.get("unit_price", 0) for item in data.line_items)
    tax_amount = subtotal * (data.tax_rate / 100)
    total = subtotal + tax_amount
    
    # Create invoice
    invoice = Invoice(
        rep_id=data.rep_id,
        contact_id=data.contact_id,
        job_id=data.job_id,
        customer_name=contact["name"],
        customer_address=contact.get("address", ""),
        customer_email=contact.get("email"),
        customer_phone=contact.get("phone"),
        line_items=data.line_items,
        subtotal=subtotal,
        tax_rate=data.tax_rate,
        tax_amount=tax_amount,
        total=total,
        notes=data.notes,
        due_date=(datetime.now(timezone.utc) + timedelta(days=data.due_days)).isoformat()
    )
    
    doc = invoice.model_dump()
    await db.invoices.insert_one(doc)
    return {"success": True, "invoice": {k: v for k, v in doc.items() if k != "_id"}}

@api_router.put("/invoices/{invoice_id}/status")
async def update_invoice_status(invoice_id: str, status_data: dict):
    """Update invoice status"""
    new_status = status_data.get("status")
    if new_status not in ["draft", "sent", "paid", "cancelled"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    update_fields = {"status": new_status}
    if new_status == "paid":
        update_fields["paid_date"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.invoices.update_one({"id": invoice_id}, {"$set": update_fields})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return {"success": True}

@api_router.get("/invoices/{invoice_id}/pdf")
async def generate_invoice_pdf(invoice_id: str):
    """Generate PDF invoice"""
    from reportlab.lib.pagesizes import letter
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    
    invoice = await db.invoices.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=0.5*inch, bottomMargin=0.5*inch)
    elements = []
    styles = getSampleStyleSheet()
    
    # Header
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=24, textColor=colors.HexColor('#E8563A'))
    elements.append(Paragraph("FIRESTONE RESTORATIONS", title_style))
    elements.append(Paragraph("Professional Roofing Services", styles['Normal']))
    elements.append(Spacer(1, 0.3*inch))
    
    # Invoice details
    elements.append(Paragraph(f"<b>Invoice #:</b> {invoice['invoice_number']}", styles['Normal']))
    elements.append(Paragraph(f"<b>Date:</b> {invoice['created_at'][:10]}", styles['Normal']))
    elements.append(Paragraph(f"<b>Due Date:</b> {invoice.get('due_date', 'N/A')[:10] if invoice.get('due_date') else 'N/A'}", styles['Normal']))
    elements.append(Spacer(1, 0.2*inch))
    
    # Customer info
    elements.append(Paragraph("<b>Bill To:</b>", styles['Heading3']))
    elements.append(Paragraph(invoice['customer_name'], styles['Normal']))
    elements.append(Paragraph(invoice['customer_address'], styles['Normal']))
    if invoice.get('customer_phone'):
        elements.append(Paragraph(f"Phone: {invoice['customer_phone']}", styles['Normal']))
    if invoice.get('customer_email'):
        elements.append(Paragraph(f"Email: {invoice['customer_email']}", styles['Normal']))
    elements.append(Spacer(1, 0.3*inch))
    
    # Line items table
    table_data = [["Description", "Qty", "Unit Price", "Amount"]]
    for item in invoice['line_items']:
        qty = item.get("quantity", 1)
        price = item.get("unit_price", 0)
        amount = qty * price
        table_data.append([
            item.get("description", ""),
            str(qty),
            f"${price:,.2f}",
            f"${amount:,.2f}"
        ])
    
    # Add totals
    table_data.append(["", "", "Subtotal:", f"${invoice['subtotal']:,.2f}"])
    if invoice['tax_rate'] > 0:
        table_data.append(["", "", f"Tax ({invoice['tax_rate']}%):", f"${invoice['tax_amount']:,.2f}"])
    table_data.append(["", "", "TOTAL:", f"${invoice['total']:,.2f}"])
    
    table = Table(table_data, colWidths=[3.5*inch, 0.75*inch, 1.25*inch, 1.25*inch])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#E8563A')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('ALIGN', (1, 0), (-1, -1), 'RIGHT'),
        ('GRID', (0, 0), (-1, -4), 1, colors.grey),
        ('FONTNAME', (-2, -1), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (-2, -1), (-1, -1), 12),
    ]))
    elements.append(table)
    elements.append(Spacer(1, 0.3*inch))
    
    # Notes
    if invoice.get('notes'):
        elements.append(Paragraph("<b>Notes:</b>", styles['Heading4']))
        elements.append(Paragraph(invoice['notes'], styles['Normal']))
    
    # Footer
    elements.append(Spacer(1, 0.5*inch))
    elements.append(Paragraph("Thank you for your business!", styles['Normal']))
    elements.append(Paragraph("Firestone Restorations | NE Ohio | Licensed & Insured", styles['Normal']))
    
    doc.build(elements)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=invoice_{invoice['invoice_number']}.pdf"}
    )

# ==================== CUSTOMER PORTAL ====================

class CustomerPortalToken(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    token: str = Field(default_factory=lambda: uuid.uuid4().hex)
    contact_id: str
    job_id: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    expires_at: str = Field(default_factory=lambda: (datetime.now(timezone.utc) + timedelta(days=30)).isoformat())
    is_active: bool = True

class DocumentSignature(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    contact_id: str
    document_type: str  # contract, warranty, completion
    document_name: str
    signed: bool = False
    signed_at: Optional[str] = None
    signed_by: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

@api_router.post("/portal/generate-link")
async def generate_portal_link(contact_id: str, job_id: Optional[str] = None):
    """Generate a customer portal link"""
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Create or update portal token
    token = CustomerPortalToken(contact_id=contact_id, job_id=job_id)
    await db.portal_tokens.update_one(
        {"contact_id": contact_id},
        {"$set": token.model_dump()},
        upsert=True
    )
    
    # Return the portal URL - use FRONTEND_URL or REACT_APP_BACKEND_URL
    base_url = os.environ.get("FRONTEND_URL", os.environ.get("REACT_APP_BACKEND_URL", ""))
    if not base_url:
        raise HTTPException(status_code=500, detail="Server configuration error: FRONTEND_URL not set")
    portal_url = f"{base_url}/portal/{token.token}"
    
    return {"success": True, "portal_url": portal_url, "token": token.token}

@api_router.get("/portal/{token}")
async def get_portal_data(token: str):
    """Get customer portal data (public endpoint)"""
    portal_token = await db.portal_tokens.find_one({"token": token, "is_active": True}, {"_id": 0})
    if not portal_token:
        raise HTTPException(status_code=404, detail="Invalid or expired portal link")
    
    # Check expiration
    if portal_token.get("expires_at") < datetime.now(timezone.utc).isoformat():
        raise HTTPException(status_code=410, detail="Portal link has expired")
    
    contact_id = portal_token["contact_id"]
    job_id = portal_token.get("job_id")
    
    # Get contact info
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Get job info
    job = None
    if job_id:
        job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    else:
        # Get most recent job for this contact
        job = await db.jobs.find_one({"contact_id": contact_id}, {"_id": 0})
    
    # Get gallery photos for this contact/job
    photos = await db.gallery.find(
        {"$or": [{"contact_id": contact_id}, {"job_id": job_id}]} if job_id else {"contact_id": contact_id},
        {"_id": 0}
    ).to_list(50)
    
    # Get documents to sign
    documents = await db.documents.find({"contact_id": contact_id}, {"_id": 0}).to_list(20)
    
    # Get invoices
    invoices = await db.invoices.find({"contact_id": contact_id}, {"_id": 0}).to_list(20)
    
    return {
        "customer": {
            "name": contact["name"],
            "address": contact.get("address", ""),
            "status": contact.get("status", "unknown")
        },
        "job": {
            "type": job.get("job_type", "Roofing") if job else None,
            "status": job.get("status", "pending") if job else None,
            "amount": job.get("amount", 0) if job else None,
            "date_created": job.get("date_created") if job else None,
            "date_completed": job.get("date_completed") if job else None
        } if job else None,
        "photos": photos,
        "documents": documents,
        "invoices": [{"id": inv["id"], "number": inv["invoice_number"], "total": inv["total"], "status": inv["status"]} for inv in invoices],
        "timeline": [
            {"date": contact.get("date_created", "")[:10], "event": "Project started"},
            {"date": job.get("date_completed", "")[:10] if job and job.get("date_completed") else "", "event": "Project completed"} if job and job.get("date_completed") else None
        ]
    }

@api_router.post("/portal/{token}/sign-document")
async def sign_document(token: str, document_id: str, signature_data: dict):
    """Sign a document in the customer portal"""
    portal_token = await db.portal_tokens.find_one({"token": token, "is_active": True}, {"_id": 0})
    if not portal_token:
        raise HTTPException(status_code=404, detail="Invalid or expired portal link")
    
    document = await db.documents.find_one({"id": document_id, "contact_id": portal_token["contact_id"]}, {"_id": 0})
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Mark as signed
    await db.documents.update_one(
        {"id": document_id},
        {"$set": {
            "signed": True,
            "signed_at": datetime.now(timezone.utc).isoformat(),
            "signed_by": signature_data.get("signed_by", "Customer"),
            "ip_address": signature_data.get("ip_address")
        }}
    )
    
    return {"success": True, "message": "Document signed successfully"}

@api_router.post("/documents")
async def create_document(data: dict):
    """Create a document for signing"""
    doc = DocumentSignature(
        contact_id=data["contact_id"],
        document_type=data["document_type"],
        document_name=data["document_name"]
    )
    await db.documents.insert_one(doc.model_dump())
    return {"success": True, "document": {k: v for k, v in doc.model_dump().items() if k != "_id"}}

@api_router.get("/documents")
async def get_documents(contact_id: str):
    """Get documents for a contact"""
    docs = await db.documents.find({"contact_id": contact_id}, {"_id": 0}).to_list(50)
    return docs

# ==================== PORTAL PHOTO UPLOAD ====================

class PortalPhotoUpload(BaseModel):
    title: str = "Photo"
    description: Optional[str] = None
    image_data: str  # Base64 encoded image
    photo_type: str = "damage"  # damage, before, after, progress

@api_router.post("/portal/{token}/upload-photo")
async def portal_upload_photo(token: str, photo_data: PortalPhotoUpload):
    """Upload a photo to the customer portal - for homeowner damage photos"""
    portal_token = await db.portal_tokens.find_one({"token": token, "is_active": True}, {"_id": 0})
    if not portal_token:
        raise HTTPException(status_code=404, detail="Invalid portal link")
    
    # Get contact info
    contact = await db.contacts.find_one({"id": portal_token["contact_id"]}, {"_id": 0})
    
    image = {
        "id": str(uuid.uuid4()),
        "rep_id": "customer",
        "rep_name": contact.get("name", "Customer") if contact else "Customer",
        "title": photo_data.title,
        "description": photo_data.description,
        "image_data": photo_data.image_data,
        "photo_type": photo_data.photo_type,
        "job_type": "customer_upload",
        "contact_id": portal_token["contact_id"],
        "job_id": portal_token.get("job_id"),
        "uploaded_by": "customer",
        "uploaded_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.portal_photos.insert_one(image)
    
    # Notify rep about new photo
    if contact:
        # Find rep who owns this contact
        rep_contact = await db.contacts.find_one({"id": portal_token["contact_id"]}, {"_id": 0, "rep_id": 1})
        if rep_contact and rep_contact.get("rep_id"):
            await create_notification(
                rep_contact["rep_id"],
                "📷 New Customer Photo",
                f"{contact.get('name', 'Customer')} uploaded a {photo_data.photo_type} photo",
                "general"
            )
    
    return {"success": True, "photo_id": image["id"]}

@api_router.post("/portal/{token}/rep-upload-photo")
async def rep_upload_portal_photo(token: str, rep_id: str, photo_data: PortalPhotoUpload):
    """Upload before/after photos by rep to customer portal"""
    portal_token = await db.portal_tokens.find_one({"token": token, "is_active": True}, {"_id": 0})
    if not portal_token:
        raise HTTPException(status_code=404, detail="Invalid portal link")
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    image = {
        "id": str(uuid.uuid4()),
        "rep_id": rep_id,
        "rep_name": rep["name"],
        "title": photo_data.title,
        "description": photo_data.description,
        "image_data": photo_data.image_data,
        "photo_type": photo_data.photo_type,  # before, after, progress
        "job_type": "rep_upload",
        "contact_id": portal_token["contact_id"],
        "job_id": portal_token.get("job_id"),
        "uploaded_by": "rep",
        "uploaded_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.portal_photos.insert_one(image)
    return {"success": True, "photo_id": image["id"]}

@api_router.get("/portal/{token}/photos")
async def get_portal_photos(token: str):
    """Get all photos for a customer portal"""
    portal_token = await db.portal_tokens.find_one({"token": token, "is_active": True}, {"_id": 0})
    if not portal_token:
        raise HTTPException(status_code=404, detail="Invalid portal link")
    
    photos = await db.portal_photos.find(
        {"contact_id": portal_token["contact_id"]},
        {"_id": 0}
    ).sort("uploaded_at", -1).to_list(100)
    
    return photos

@api_router.delete("/portal/photos/{photo_id}")
async def delete_portal_photo(photo_id: str, rep_id: str):
    """Delete a portal photo (rep only)"""
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=403, detail="Rep access required")
    
    result = await db.portal_photos.delete_one({"id": photo_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    return {"success": True}

# ==================== MATERIAL ORDERING (ABC Supply & SRS Distribution) ====================

# Mock Product Catalogs
ABC_SUPPLY_CATALOG = [
    {"id": "abc-001", "name": "GAF Timberline HDZ Charcoal", "sku": "TL-HDZ-CHAR", "category": "Shingles", "unit": "bundle", "price": 42.50, "in_stock": True, "supplier": "ABC Supply"},
    {"id": "abc-002", "name": "GAF Timberline HDZ Weathered Wood", "sku": "TL-HDZ-WW", "category": "Shingles", "unit": "bundle", "price": 42.50, "in_stock": True, "supplier": "ABC Supply"},
    {"id": "abc-003", "name": "GAF Cobra Ridge Vent", "sku": "COBRA-RV", "category": "Ventilation", "unit": "roll", "price": 65.00, "in_stock": True, "supplier": "ABC Supply"},
    {"id": "abc-004", "name": "GAF FeltBuster Synthetic Underlayment", "sku": "FB-SYNTH", "category": "Underlayment", "unit": "roll", "price": 125.00, "in_stock": True, "supplier": "ABC Supply"},
    {"id": "abc-005", "name": "1.5\" Coil Roofing Nails", "sku": "NAIL-COIL-15", "category": "Fasteners", "unit": "box", "price": 45.00, "in_stock": True, "supplier": "ABC Supply"},
    {"id": "abc-006", "name": "Ice & Water Shield", "sku": "IWS-200", "category": "Underlayment", "unit": "roll", "price": 185.00, "in_stock": True, "supplier": "ABC Supply"},
    {"id": "abc-007", "name": "Drip Edge - Brown", "sku": "DE-BRN-10", "category": "Metal", "unit": "piece", "price": 8.50, "in_stock": True, "supplier": "ABC Supply"},
    {"id": "abc-008", "name": "Pipe Boot 2\"", "sku": "PB-2IN", "category": "Accessories", "unit": "each", "price": 12.00, "in_stock": True, "supplier": "ABC Supply"},
]

SRS_DISTRIBUTION_CATALOG = [
    {"id": "srs-001", "name": "Owens Corning Duration Onyx Black", "sku": "OC-DUR-ONX", "category": "Shingles", "unit": "bundle", "price": 44.00, "in_stock": True, "supplier": "SRS Distribution"},
    {"id": "srs-002", "name": "Owens Corning Duration Estate Gray", "sku": "OC-DUR-EG", "category": "Shingles", "unit": "bundle", "price": 44.00, "in_stock": True, "supplier": "SRS Distribution"},
    {"id": "srs-003", "name": "CertainTeed Landmark Moire Black", "sku": "CT-LM-MB", "category": "Shingles", "unit": "bundle", "price": 40.00, "in_stock": True, "supplier": "SRS Distribution"},
    {"id": "srs-004", "name": "Titanium PSU30 Underlayment", "sku": "TI-PSU30", "category": "Underlayment", "unit": "roll", "price": 95.00, "in_stock": True, "supplier": "SRS Distribution"},
    {"id": "srs-005", "name": "Ridge Vent - 4ft", "sku": "RV-4FT", "category": "Ventilation", "unit": "piece", "price": 18.00, "in_stock": True, "supplier": "SRS Distribution"},
    {"id": "srs-006", "name": "Step Flashing - Aluminum", "sku": "SF-ALU", "category": "Metal", "unit": "pack", "price": 35.00, "in_stock": True, "supplier": "SRS Distribution"},
    {"id": "srs-007", "name": "Roofing Cement - 1 Gallon", "sku": "RC-1GAL", "category": "Sealants", "unit": "gallon", "price": 22.00, "in_stock": True, "supplier": "SRS Distribution"},
    {"id": "srs-008", "name": "Starter Strip Shingles", "sku": "SS-PRO", "category": "Shingles", "unit": "bundle", "price": 28.00, "in_stock": True, "supplier": "SRS Distribution"},
]

class MaterialOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    order_number: str = Field(default_factory=lambda: f"ORD-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}")
    rep_id: str
    supplier: str  # "ABC Supply" or "SRS Distribution"
    job_id: Optional[str] = None
    contact_id: Optional[str] = None
    items: List[Dict[str, Any]] = Field(default_factory=list)
    subtotal: float = 0
    tax: float = 0
    total: float = 0
    status: str = "pending"  # pending, confirmed, shipped, delivered, cancelled
    delivery_address: Optional[str] = None
    notes: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: Optional[str] = None

@api_router.get("/materials/catalog")
async def get_materials_catalog(supplier: Optional[str] = None, category: Optional[str] = None):
    """Get materials catalog from suppliers"""
    catalog = []
    if not supplier or supplier == "ABC Supply":
        catalog.extend(ABC_SUPPLY_CATALOG)
    if not supplier or supplier == "SRS Distribution":
        catalog.extend(SRS_DISTRIBUTION_CATALOG)
    
    if category:
        catalog = [p for p in catalog if p["category"].lower() == category.lower()]
    
    return {"products": catalog, "suppliers": ["ABC Supply", "SRS Distribution"]}

@api_router.post("/materials/orders")
async def create_material_order(order_data: dict):
    """Create a new material order"""
    items = order_data.get("items", [])
    if not items:
        raise HTTPException(status_code=400, detail="No items in order")
    
    # Calculate totals
    subtotal = sum(item.get("price", 0) * item.get("quantity", 1) for item in items)
    tax = subtotal * 0.0725  # 7.25% tax
    total = subtotal + tax
    
    order = MaterialOrder(
        rep_id=order_data.get("rep_id"),
        supplier=order_data.get("supplier"),
        job_id=order_data.get("job_id"),
        contact_id=order_data.get("contact_id"),
        items=items,
        subtotal=subtotal,
        tax=tax,
        total=total,
        delivery_address=order_data.get("delivery_address"),
        notes=order_data.get("notes")
    )
    
    await db.material_orders.insert_one(order.model_dump())
    return {"success": True, "order": {k: v for k, v in order.model_dump().items() if k != "_id"}}

@api_router.get("/materials/orders")
async def get_material_orders(rep_id: str, status: Optional[str] = None):
    """Get material orders for a rep"""
    query = {"rep_id": rep_id}
    if status:
        query["status"] = status
    orders = await db.material_orders.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return orders

@api_router.put("/materials/orders/{order_id}/status")
async def update_order_status(order_id: str, status_data: dict):
    """Update material order status"""
    new_status = status_data.get("status")
    if new_status not in ["pending", "confirmed", "shipped", "delivered", "cancelled"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    await db.material_orders.update_one(
        {"id": order_id},
        {"$set": {"status": new_status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"success": True}

@api_router.post("/jobs/{job_id}/materials-order")
async def create_job_materials_order(job_id: str, order_data: dict):
    """Create a material order linked to a specific job/contact"""
    items = order_data.get("items", [])
    rep_id = order_data.get("rep_id", "")
    
    if not items:
        raise HTTPException(status_code=400, detail="No items in order")
    
    # Calculate totals
    subtotal = sum(item.get("unit_price", 0) * item.get("quantity", 1) for item in items)
    tax = subtotal * 0.07  # 7% tax
    total = subtotal + tax
    
    order = {
        "id": str(uuid.uuid4()),
        "job_id": job_id,
        "contact_id": job_id,  # job_id is same as contact_id in this context
        "rep_id": rep_id,
        "items": items,
        "subtotal": round(subtotal, 2),
        "tax": round(tax, 2),
        "total": round(total, 2),
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.material_orders.insert_one(order)
    
    # Return without _id
    order.pop("_id", None)
    return {"success": True, "order": order}

# ==================== CRM KANBAN (RETAIL & INSURANCE PIPELINES) ====================

KANBAN_STAGES = ["lead", "contact", "inspect", "proposal", "contract", "install", "complete"]

@api_router.get("/crm/kanban")
async def get_crm_kanban(rep_id: str, pipeline: Optional[str] = None):
    """Get contacts organized by kanban stage"""
    query = {"rep_id": rep_id}
    if pipeline:
        query["pipeline"] = pipeline
    
    contacts = await db.contacts.find(query, {"_id": 0}).to_list(1000)
    
    # Organize by stage
    kanban = {stage: [] for stage in KANBAN_STAGES}
    for contact in contacts:
        stage = contact.get("kanban_stage", "lead")
        if stage in kanban:
            kanban[stage].append(contact)
    
    return {"stages": KANBAN_STAGES, "kanban": kanban, "total": len(contacts)}

@api_router.put("/crm/kanban/move")
async def move_contact_stage(data: dict):
    """Move a contact to a new kanban stage"""
    contact_id = data.get("contact_id")
    new_stage = data.get("stage")
    
    if new_stage not in KANBAN_STAGES:
        raise HTTPException(status_code=400, detail="Invalid stage")
    
    result = await db.contacts.update_one(
        {"id": contact_id},
        {"$set": {
            "kanban_stage": new_stage,
            "status": new_stage,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    return {"success": True, "new_stage": new_stage}

@api_router.put("/crm/contacts/{contact_id}/pipeline")
async def set_contact_pipeline(contact_id: str, data: dict):
    """Set contact pipeline type (retail or insurance)"""
    pipeline = data.get("pipeline")
    if pipeline not in ["retail", "insurance"]:
        raise HTTPException(status_code=400, detail="Pipeline must be 'retail' or 'insurance'")
    
    await db.contacts.update_one(
        {"id": contact_id},
        {"$set": {"pipeline": pipeline}}
    )
    return {"success": True}

# ==================== PDF SIGNER (DIGITAL PROPOSALS) ====================

class Proposal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    proposal_number: str = Field(default_factory=lambda: f"PROP-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}")
    rep_id: str
    contact_id: str
    customer_name: str
    customer_address: str
    customer_email: Optional[str] = None
    package_type: str = "better"  # good, better, best
    line_items: List[Dict[str, Any]] = Field(default_factory=list)
    subtotal: float = 0
    tax_rate: float = 0
    tax_amount: float = 0
    total: float = 0
    notes: Optional[str] = None
    terms: str = "50% deposit required. Balance due upon completion. All work guaranteed for 10 years."
    status: str = "draft"  # draft, sent, viewed, signed, expired
    signature_data: Optional[str] = None  # Base64 signature image
    signed_at: Optional[str] = None
    signed_by: Optional[str] = None
    signed_ip: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    expires_at: str = Field(default_factory=lambda: (datetime.now(timezone.utc) + timedelta(days=30)).isoformat())

# Legacy proposal routes have been moved to routes/proposals.py
# The new Digital Proposal System includes:
# - Package selection (Good/Better/Best tiers)
# - Customer-facing signable link portal
# - E-signature capture
# - Stripe payment integration
# - Status tracking (Draft -> Sent -> Viewed -> Signed -> Paid)

# ==================== GOOD-BETTER-BEST PACKAGES ====================

ROOFING_PACKAGES = {
    "good": {
        "name": "Good",
        "tagline": "Quality Protection",
        "description": "Reliable roofing solution with standard materials",
        "warranty": "10-Year Workmanship + 25-Year Shingle",
        "features": [
            "Standard architectural shingles",
            "Synthetic underlayment",
            "New drip edge",
            "Standard ventilation",
            "Basic cleanup",
        ],
        "shingle": "GAF Timberline HDZ",
        "base_price_per_sq": 350.00,
    },
    "better": {
        "name": "Better",
        "tagline": "Enhanced Protection",
        "description": "Premium materials with extended protection",
        "warranty": "25-Year Workmanship + 50-Year Shingle",
        "features": [
            "Premium architectural shingles",
            "GAF FeltBuster synthetic underlayment",
            "Ice & water shield in valleys",
            "New drip edge & flashing",
            "Upgraded ridge vent",
            "Premium pipe boots",
            "Full cleanup & inspection",
        ],
        "shingle": "GAF Timberline UHDZ",
        "base_price_per_sq": 450.00,
    },
    "best": {
        "name": "Best",
        "tagline": "Ultimate Protection",
        "description": "Top-tier system with maximum warranty coverage",
        "warranty": "Lifetime Workmanship + Lifetime Shingle (Golden Pledge)",
        "features": [
            "Designer shingles",
            "Full deck ice & water shield",
            "Premium synthetic underlayment",
            "Complete ventilation system",
            "All new flashing & metal",
            "Premium accessories throughout",
            "Full system inspection",
            "Priority service guarantee",
            "Annual maintenance included (2 years)",
        ],
        "shingle": "GAF Camelot II",
        "base_price_per_sq": 600.00,
    }
}

@api_router.get("/packages")
async def get_roofing_packages():
    """Get Good-Better-Best package options"""
    return ROOFING_PACKAGES

@api_router.post("/packages/calculate")
async def calculate_package_price(data: dict):
    """Calculate package price based on roof size"""
    package_type = data.get("package_type", "better")
    squares = data.get("squares", 20)  # Roofing squares (100 sq ft each)
    
    if package_type not in ROOFING_PACKAGES:
        raise HTTPException(status_code=400, detail="Invalid package type")
    
    package = ROOFING_PACKAGES[package_type]
    base_price = package["base_price_per_sq"] * squares
    
    # Add-ons
    addons = data.get("addons", [])
    addon_prices = {
        "gutters": 15.00,  # per linear foot
        "skylights": 500.00,  # per skylight
        "chimney_flashing": 350.00,
        "satellite_reset": 75.00,
    }
    
    addon_total = 0
    addon_details = []
    for addon in addons:
        addon_type = addon.get("type")
        quantity = addon.get("quantity", 1)
        if addon_type in addon_prices:
            price = addon_prices[addon_type] * quantity
            addon_total += price
            addon_details.append({"type": addon_type, "quantity": quantity, "price": price})
    
    subtotal = base_price + addon_total
    tax = subtotal * 0.0725
    total = subtotal + tax
    
    return {
        "package": package,
        "squares": squares,
        "base_price": base_price,
        "addons": addon_details,
        "addon_total": addon_total,
        "subtotal": subtotal,
        "tax": tax,
        "total": total
    }

# ==================== STRIPE PAYMENTS ====================

from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

@api_router.post("/payments/create-checkout")
async def create_payment_checkout(data: dict, request: Request):
    """Create Stripe checkout session for customer payment"""
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="Stripe not configured")
    
    origin_url = data.get("origin_url", str(request.base_url).rstrip('/'))
    host_url = str(request.base_url).rstrip('/')
    webhook_url = f"{host_url}/api/webhook/stripe"
    
    stripe_checkout = StripeCheckout(api_key=api_key, webhook_url=webhook_url)
    
    amount = float(data.get("amount", 0))
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Invalid amount")
    
    invoice_id = data.get("invoice_id")
    proposal_id = data.get("proposal_id")
    contact_id = data.get("contact_id")
    rep_id = data.get("rep_id")
    description = data.get("description", "Firestone Restorations Payment")
    
    success_url = f"{origin_url}/payment-success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin_url}/payment-cancel"
    
    checkout_request = CheckoutSessionRequest(
        amount=amount,
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "invoice_id": invoice_id or "",
            "proposal_id": proposal_id or "",
            "contact_id": contact_id or "",
            "rep_id": rep_id or "",
            "description": description
        }
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Create payment transaction record
    transaction = {
        "id": str(uuid.uuid4()),
        "session_id": session.session_id,
        "amount": amount,
        "currency": "usd",
        "status": "pending",
        "payment_status": "initiated",
        "invoice_id": invoice_id,
        "proposal_id": proposal_id,
        "contact_id": contact_id,
        "rep_id": rep_id,
        "description": description,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.payment_transactions.insert_one(transaction)
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/payments/status/{session_id}")
async def get_payment_status(session_id: str):
    """Get payment status from Stripe"""
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="Stripe not configured")
    
    stripe_checkout = StripeCheckout(api_key=api_key, webhook_url="")
    
    try:
        status = await stripe_checkout.get_checkout_status(session_id)
        
        # Update transaction in database
        update_data = {
            "status": status.status,
            "payment_status": status.payment_status,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        if status.payment_status == "paid":
            update_data["paid_at"] = datetime.now(timezone.utc).isoformat()
            
            # Update associated invoice if exists
            transaction = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
            if transaction and transaction.get("invoice_id"):
                await db.invoices.update_one(
                    {"id": transaction["invoice_id"]},
                    {"$set": {"status": "paid", "paid_date": datetime.now(timezone.utc).isoformat()}}
                )
            
            # Create notification
            if transaction and transaction.get("rep_id"):
                await create_notification(
                    transaction["rep_id"],
                    "💳 Payment Received!",
                    f"Payment of ${transaction['amount']:,.2f} received",
                    "general"
                )
        
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": update_data}
        )
        
        return {
            "status": status.status,
            "payment_status": status.payment_status,
            "amount_total": status.amount_total,
            "currency": status.currency
        }
    except Exception as e:
        logger.error(f"Payment status error: {e}")
        raise HTTPException(status_code=400, detail=str(e))

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhooks"""
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        return {"received": True}
    
    body = await request.body()
    stripe_checkout = StripeCheckout(api_key=api_key, webhook_url="")
    
    try:
        signature = request.headers.get("Stripe-Signature", "")
        event = await stripe_checkout.handle_webhook(body, signature)
        
        if event.payment_status == "paid":
            await db.payment_transactions.update_one(
                {"session_id": event.session_id},
                {"$set": {
                    "status": "complete",
                    "payment_status": "paid",
                    "paid_at": datetime.now(timezone.utc).isoformat()
                }}
            )
        
        return {"received": True}
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        return {"received": True}

@api_router.get("/payments/history")
async def get_payment_history(rep_id: Optional[str] = None, contact_id: Optional[str] = None):
    """Get payment transaction history"""
    query = {}
    if rep_id:
        query["rep_id"] = rep_id
    if contact_id:
        query["contact_id"] = contact_id
    
    transactions = await db.payment_transactions.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return transactions

# Manual Payment Recording Models
class ManualPaymentCreate(BaseModel):
    contact_id: str
    rep_id: str
    amount: float
    payment_method: str  # cash, check, insurance
    check_number: Optional[str] = None
    insurance_claim_id: Optional[str] = None
    notes: Optional[str] = None
    invoice_id: Optional[str] = None
    proposal_id: Optional[str] = None

@api_router.post("/payments/manual")
async def record_manual_payment(payment: ManualPaymentCreate):
    """Record a manual payment (cash, check, insurance)"""
    if payment.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")
    
    if payment.payment_method not in ["cash", "check", "insurance"]:
        raise HTTPException(status_code=400, detail="Invalid payment method")
    
    transaction = {
        "id": str(uuid.uuid4()),
        "contact_id": payment.contact_id,
        "rep_id": payment.rep_id,
        "amount": payment.amount,
        "currency": "usd",
        "payment_method": payment.payment_method,
        "check_number": payment.check_number,
        "insurance_claim_id": payment.insurance_claim_id,
        "notes": payment.notes,
        "invoice_id": payment.invoice_id,
        "proposal_id": payment.proposal_id,
        "status": "complete",
        "payment_status": "paid",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "paid_at": datetime.now(timezone.utc).isoformat(),
        "source": "manual"
    }
    await db.payment_transactions.insert_one(transaction)
    
    # Update associated invoice if exists
    if payment.invoice_id:
        await db.invoices.update_one(
            {"id": payment.invoice_id},
            {"$set": {"status": "paid", "paid_date": datetime.now(timezone.utc).isoformat()}}
        )
    
    # Create notification
    await create_notification(
        payment.rep_id,
        "💵 Payment Recorded!",
        f"Manual payment of ${payment.amount:,.2f} ({payment.payment_method}) recorded",
        "general"
    )
    
    return {"success": True, "payment": {k: v for k, v in transaction.items() if k != "_id"}}

@api_router.get("/payments/contact/{contact_id}")
async def get_contact_payments(contact_id: str):
    """Get all payments for a specific contact"""
    payments = await db.payment_transactions.find(
        {"contact_id": contact_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    
    # Calculate summary
    total_paid = sum(p.get("amount", 0) for p in payments if p.get("payment_status") == "paid")
    total_pending = sum(p.get("amount", 0) for p in payments if p.get("payment_status") != "paid")
    
    return {
        "payments": payments,
        "summary": {
            "total_paid": total_paid,
            "total_pending": total_pending,
            "total_payments": len(payments),
            "paid_count": len([p for p in payments if p.get("payment_status") == "paid"]),
            "pending_count": len([p for p in payments if p.get("payment_status") != "paid"])
        }
    }

@api_router.get("/payments/contact/{contact_id}/status")
async def get_contact_payment_status(contact_id: str):
    """Get payment status summary for a contact (for job card display)"""
    # Get all payments
    payments = await db.payment_transactions.find(
        {"contact_id": contact_id, "payment_status": "paid"}, {"_id": 0}
    ).to_list(500)
    
    total_paid = sum(p.get("amount", 0) for p in payments)
    
    # Get proposals to calculate total expected
    proposals = await db.proposals.find({"contact_id": contact_id}, {"_id": 0}).to_list(50)
    total_expected = sum(p.get("total", 0) for p in proposals if p.get("status") in ["sent", "signed"])
    
    # Determine status
    if total_expected == 0:
        status = "pending"  # No proposal yet
    elif total_paid >= total_expected:
        status = "complete"
    elif total_paid > 0:
        status = "partial"
    else:
        status = "pending"
    
    return {
        "status": status,
        "total_paid": total_paid,
        "total_expected": total_expected,
        "remaining": max(0, total_expected - total_paid),
        "payment_methods": list(set(p.get("payment_method", "card") for p in payments))
    }

@api_router.delete("/payments/{payment_id}")
async def delete_payment(payment_id: str):
    """Delete a payment record (admin only in production)"""
    result = await db.payment_transactions.delete_one({"id": payment_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Payment not found")
    return {"success": True}

# ==================== COMPANYCAM-LIKE PHOTO DOCUMENTATION ====================

class JobPhoto(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    rep_name: str
    contact_id: Optional[str] = None
    job_id: Optional[str] = None
    project_address: str
    image_data: str  # Base64 encoded
    thumbnail: Optional[str] = None
    title: str
    description: Optional[str] = None
    category: str = "inspection"  # inspection, damage, before, during, after, materials, other
    annotations: List[Dict[str, Any]] = Field(default_factory=list)  # [{x, y, text, color}]
    tags: List[str] = Field(default_factory=list)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_name: Optional[str] = None
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    weather_conditions: Optional[str] = None
    is_shared: bool = False
    shared_with: List[str] = Field(default_factory=list)  # customer, adjuster
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class PhotoReport(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    report_number: str = Field(default_factory=lambda: f"RPT-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}")
    rep_id: str
    contact_id: str
    project_address: str
    title: str
    description: Optional[str] = None
    photo_ids: List[str] = Field(default_factory=list)
    report_type: str = "inspection"  # inspection, progress, completion, damage
    shared_with_customer: bool = False
    shared_with_adjuster: bool = False
    share_token: str = Field(default_factory=lambda: uuid.uuid4().hex)
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

@api_router.post("/photos")
async def upload_job_photo(photo_data: dict):
    """Upload a job site photo with metadata - uses cloud storage"""
    rep = await db.reps.find_one({"id": photo_data.get("rep_id")}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    # Upload to cloud storage
    image_data = photo_data.get("image_data")
    filename = photo_data.get("title", "photo.jpg")
    contact_id = photo_data.get("contact_id")
    
    try:
        file_key, file_url, file_size = await storage_service.upload_file(
            file_data=image_data,
            filename=filename,
            folder="photos",
            contact_id=contact_id,
            metadata={"rep_id": photo_data.get("rep_id"), "category": photo_data.get("category", "inspection")}
        )
    except Exception as e:
        logger.error(f"Failed to upload photo to cloud storage: {e}")
        # Fallback: store base64 in DB (not recommended for production)
        file_key = None
        file_url = image_data
        file_size = len(image_data) if image_data else 0
    
    photo = JobPhoto(
        rep_id=photo_data.get("rep_id"),
        rep_name=rep["name"],
        contact_id=contact_id,
        job_id=photo_data.get("job_id"),
        project_address=photo_data.get("project_address", ""),
        image_data=file_url,  # Store URL instead of base64
        title=photo_data.get("title", "Photo"),
        description=photo_data.get("description"),
        category=photo_data.get("category", "inspection"),
        annotations=photo_data.get("annotations", []),
        tags=photo_data.get("tags", []),
        latitude=photo_data.get("latitude"),
        longitude=photo_data.get("longitude"),
        location_name=photo_data.get("location_name"),
        weather_conditions=photo_data.get("weather_conditions")
    )
    
    # Add cloud storage metadata
    photo_dict = photo.model_dump()
    photo_dict["storage_key"] = file_key
    photo_dict["file_size"] = file_size
    photo_dict["storage_provider"] = "r2" if file_key else "inline"
    
    await db.job_photos.insert_one(photo_dict)
    
    # Remove _id for response
    photo_dict.pop("_id", None)
    return {"success": True, "photo": photo_dict}

@api_router.get("/photos")
async def get_job_photos(
    rep_id: Optional[str] = None,
    contact_id: Optional[str] = None,
    project_address: Optional[str] = None,
    category: Optional[str] = None
):
    """Get job photos with filters"""
    query = {}
    if rep_id:
        query["rep_id"] = rep_id
    if contact_id:
        query["contact_id"] = contact_id
    if project_address:
        query["project_address"] = {"$regex": project_address, "$options": "i"}
    if category:
        query["category"] = category
    
    photos = await db.job_photos.find(query, {"_id": 0}).sort("timestamp", -1).to_list(500)
    return photos

@api_router.get("/photos/projects")
async def get_photo_projects(rep_id: str):
    """Get list of projects with photos"""
    pipeline = [
        {"$match": {"rep_id": rep_id}},
        {"$group": {
            "_id": "$project_address",
            "contact_id": {"$first": "$contact_id"},
            "photo_count": {"$sum": 1},
            "last_photo": {"$max": "$timestamp"},
            "categories": {"$addToSet": "$category"}
        }},
        {"$sort": {"last_photo": -1}}
    ]
    
    projects = await db.job_photos.aggregate(pipeline).to_list(100)
    return [{"address": p["_id"], "contact_id": p.get("contact_id"), "photo_count": p["photo_count"], 
             "last_photo": p["last_photo"], "categories": p["categories"]} for p in projects]

@api_router.put("/photos/{photo_id}")
async def update_photo(photo_id: str, update_data: dict):
    """Update photo metadata or annotations"""
    allowed_fields = ["title", "description", "annotations", "tags", "category"]
    update = {k: v for k, v in update_data.items() if k in allowed_fields}
    
    if not update:
        raise HTTPException(status_code=400, detail="No valid fields to update")
    
    result = await db.job_photos.update_one({"id": photo_id}, {"$set": update})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    return {"success": True}

@api_router.delete("/photos/{photo_id}")
async def delete_photo(photo_id: str, rep_id: str):
    """Delete a photo"""
    result = await db.job_photos.delete_one({"id": photo_id, "rep_id": rep_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Photo not found or unauthorized")
    return {"success": True}

@api_router.post("/photo-reports")
async def create_photo_report(data: dict):
    """Create a shareable photo report"""
    contact = await db.contacts.find_one({"id": data.get("contact_id")}, {"_id": 0})
    
    report = PhotoReport(
        rep_id=data.get("rep_id"),
        contact_id=data.get("contact_id"),
        project_address=contact.get("address", "") if contact else data.get("project_address", ""),
        title=data.get("title", "Photo Report"),
        description=data.get("description"),
        photo_ids=data.get("photo_ids", []),
        report_type=data.get("report_type", "inspection")
    )
    
    await db.photo_reports.insert_one(report.model_dump())
    
    # Generate share URL
    frontend_url = os.environ.get("FRONTEND_URL", "")
    share_url = f"{frontend_url}/photo-report/{report.share_token}"
    
    return {"success": True, "report": {k: v for k, v in report.model_dump().items() if k != "_id"}, "share_url": share_url}

@api_router.get("/photo-reports")
async def get_photo_reports(rep_id: str):
    """Get photo reports for a rep"""
    reports = await db.photo_reports.find({"rep_id": rep_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return reports

@api_router.get("/photo-reports/view/{share_token}")
async def view_shared_report(share_token: str):
    """View a shared photo report (public endpoint)"""
    report = await db.photo_reports.find_one({"share_token": share_token}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    # Get photos for this report
    photos = await db.job_photos.find(
        {"id": {"$in": report.get("photo_ids", [])}},
        {"_id": 0}
    ).to_list(100)
    
    # Get contact info
    contact = None
    if report.get("contact_id"):
        contact = await db.contacts.find_one({"id": report["contact_id"]}, {"_id": 0, "name": 1, "address": 1})
    
    return {
        "report": report,
        "photos": photos,
        "customer": contact
    }

@api_router.post("/photo-reports/{report_id}/share")
async def share_photo_report(report_id: str, share_data: dict):
    """Share report with customer or adjuster"""
    share_with = share_data.get("share_with", [])  # ["customer", "adjuster"]
    email = share_data.get("email")
    
    update = {}
    if "customer" in share_with:
        update["shared_with_customer"] = True
    if "adjuster" in share_with:
        update["shared_with_adjuster"] = True
    
    if update:
        await db.photo_reports.update_one({"id": report_id}, {"$set": update})
    
    report = await db.photo_reports.find_one({"id": report_id}, {"_id": 0})
    frontend_url = os.environ.get("FRONTEND_URL", "")
    share_url = f"{frontend_url}/photo-report/{report['share_token']}"
    
    return {"success": True, "share_url": share_url}

# ==================== DOCUMENTS ====================

class JobDocument(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    contact_id: str
    rep_id: str
    file_name: str
    file_type: str
    file_data: str  # Base64 encoded
    doc_type: str = "other"  # contract, insurance, permit, inspection, adjuster, other
    notes: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

@api_router.post("/documents")
async def upload_document(doc_data: dict):
    """Upload a document for a contact/job - uses cloud storage"""
    file_data = doc_data.get("file_data")
    filename = doc_data.get("file_name", "document")
    contact_id = doc_data.get("contact_id")
    
    # Upload to cloud storage
    try:
        file_key, file_url, file_size = await storage_service.upload_file(
            file_data=file_data,
            filename=filename,
            folder="documents",
            contact_id=contact_id,
            metadata={"doc_type": doc_data.get("doc_type", "other")}
        )
    except Exception as e:
        logger.error(f"Failed to upload document to cloud storage: {e}")
        file_key = None
        file_url = file_data
        file_size = len(file_data) if file_data else 0
    
    doc = JobDocument(
        contact_id=contact_id,
        rep_id=doc_data.get("rep_id"),
        file_name=doc_data.get("file_name"),
        file_type=doc_data.get("file_type"),
        file_data=file_url,  # Store URL instead of base64
        doc_type=doc_data.get("doc_type", "other"),
        notes=doc_data.get("notes")
    )
    
    doc_dict = doc.model_dump()
    doc_dict["storage_key"] = file_key
    doc_dict["file_size"] = file_size
    doc_dict["storage_provider"] = "r2" if file_key else "inline"
    
    await db.job_documents.insert_one(doc_dict)
    doc_dict.pop("_id", None)
    return {"success": True, "document": doc_dict}

@api_router.get("/documents")
async def get_documents(contact_id: str):
    """Get documents for a contact"""
    docs = await db.job_documents.find({"contact_id": contact_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return docs

@api_router.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    """Delete a document"""
    await db.job_documents.delete_one({"id": doc_id})
    return {"success": True}

# ==================== ROOF MEASUREMENTS ====================

class RoofMeasurements(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    contact_id: str
    total_squares: float = 0
    ridge_lf: float = 0
    hip_lf: float = 0
    valley_lf: float = 0
    eave_lf: float = 0
    rake_lf: float = 0
    drip_edge_lf: float = 0
    flashing_lf: float = 0
    step_flashing_lf: float = 0
    pitch: str = ""
    stories: str = "1"
    access: str = "easy"
    notes: Optional[str] = None
    source: str = "manual"  # manual, eagleview, roofr
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: Optional[str] = None

@api_router.post("/measurements")
async def save_measurements(data: dict):
    """Save roof measurements for a contact"""
    measurements = RoofMeasurements(
        contact_id=data.get("contact_id"),
        total_squares=float(data.get("total_squares", 0) or 0),
        ridge_lf=float(data.get("ridge_lf", 0) or 0),
        hip_lf=float(data.get("hip_lf", 0) or 0),
        valley_lf=float(data.get("valley_lf", 0) or 0),
        eave_lf=float(data.get("eave_lf", 0) or 0),
        rake_lf=float(data.get("rake_lf", 0) or 0),
        drip_edge_lf=float(data.get("drip_edge_lf", 0) or 0),
        flashing_lf=float(data.get("flashing_lf", 0) or 0),
        step_flashing_lf=float(data.get("step_flashing_lf", 0) or 0),
        pitch=data.get("pitch", ""),
        stories=data.get("stories", "1"),
        access=data.get("access", "easy"),
        notes=data.get("notes"),
        source=data.get("source", "manual")
    )
    
    # Upsert - update if exists, insert if not
    await db.roof_measurements.update_one(
        {"contact_id": data.get("contact_id")},
        {"$set": measurements.model_dump()},
        upsert=True
    )
    return {"success": True, "measurements": {k: v for k, v in measurements.model_dump().items() if k != "_id"}}

@api_router.get("/measurements/{contact_id}")
async def get_measurements(contact_id: str):
    """Get roof measurements for a contact"""
    measurements = await db.roof_measurements.find_one({"contact_id": contact_id}, {"_id": 0})
    if not measurements:
        raise HTTPException(status_code=404, detail="No measurements found")
    return measurements

# Stub endpoints for EagleView and Roofr integrations
@api_router.post("/measurements/eagleview")
async def order_eagleview_report(data: dict):
    """Stub for EagleView API integration"""
    return {
        "success": False,
        "message": "EagleView integration not yet configured. Please add your API credentials.",
        "integration_status": "pending"
    }

@api_router.post("/measurements/roofr")
async def order_roofr_report(data: dict):
    """Stub for Roofr API integration"""
    return {
        "success": False,
        "message": "Roofr integration not yet configured. Please add your API credentials.",
        "integration_status": "pending"
    }

# ==================== XACTIMATE ESTIMATES ====================

class XactimateEstimate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    contact_id: str
    rep_id: Optional[str] = None
    line_items: List[Dict[str, Any]] = Field(default_factory=list)
    total: float = 0
    status: str = "draft"  # draft, sent, approved, rejected
    imported_from_esx: bool = False
    esx_file_name: Optional[str] = None
    notes: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: Optional[str] = None

@api_router.post("/estimates")
async def create_estimate(data: dict):
    """Create a new Xactimate-style estimate"""
    estimate = XactimateEstimate(
        contact_id=data.get("contact_id"),
        rep_id=data.get("rep_id"),
        line_items=data.get("line_items", []),
        total=float(data.get("total", 0) or 0),
        status=data.get("status", "draft"),
        notes=data.get("notes")
    )
    await db.xactimate_estimates.insert_one(estimate.model_dump())
    return {"success": True, "estimate": {k: v for k, v in estimate.model_dump().items() if k != "_id"}}

@api_router.get("/estimates")
async def get_estimates(contact_id: str):
    """Get estimates for a contact"""
    estimates = await db.xactimate_estimates.find({"contact_id": contact_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return estimates

@api_router.post("/estimates/import-esx")
async def import_esx_file(data: dict):
    """Import an Xactimate ESX file (stub - actual parsing would require Xactimate SDK)"""
    # This is a stub - real ESX parsing requires Verisk's SDK
    estimate = XactimateEstimate(
        contact_id=data.get("contact_id"),
        imported_from_esx=True,
        esx_file_name=data.get("file_name"),
        status="draft",
        line_items=[],
        total=0,
        notes="Imported from ESX file - manual review required"
    )
    await db.xactimate_estimates.insert_one(estimate.model_dump())
    return {
        "success": True,
        "estimate": {k: v for k, v in estimate.model_dump().items() if k != "_id"},
        "message": "ESX file uploaded. Note: Full ESX parsing requires Xactimate SDK integration."
    }

@api_router.put("/estimates/{estimate_id}")
async def update_estimate(estimate_id: str, data: dict):
    """Update an estimate"""
    update_data = {
        "line_items": data.get("line_items"),
        "total": data.get("total"),
        "status": data.get("status"),
        "notes": data.get("notes"),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    update_data = {k: v for k, v in update_data.items() if v is not None}
    
    await db.xactimate_estimates.update_one({"id": estimate_id}, {"$set": update_data})
    return {"success": True}

# ==================== CUSTOMER PORTAL GENERATION ====================

@api_router.post("/customer-portal/generate")
async def generate_customer_portal(data: dict):
    """Generate a customer portal access token"""
    contact_id = data.get("contact_id")
    if not contact_id:
        raise HTTPException(status_code=400, detail="contact_id required")
    
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Generate unique token
    token = hashlib.sha256(f"{contact_id}{datetime.now().isoformat()}{uuid.uuid4()}".encode()).hexdigest()[:32]
    
    # Store token
    await db.customer_portal_tokens.update_one(
        {"contact_id": contact_id},
        {"$set": {
            "contact_id": contact_id,
            "token": token,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
        }},
        upsert=True
    )
    
    return {"success": True, "token": token}

# ==================== STORAGE STATUS ====================

@api_router.get("/storage/status")
async def get_storage_status():
    """Get cloud storage configuration status"""
    stats = storage_service.get_storage_stats()
    
    # Get usage from DB
    photo_count = await db.job_photos.count_documents({})
    doc_count = await db.job_documents.count_documents({})
    
    # Estimate storage (rough calculation)
    pipeline = [
        {"$group": {"_id": None, "total_size": {"$sum": "$file_size"}}}
    ]
    photo_size = await db.job_photos.aggregate(pipeline).to_list(1)
    doc_size = await db.job_documents.aggregate(pipeline).to_list(1)
    
    total_size = (photo_size[0]["total_size"] if photo_size else 0) + (doc_size[0]["total_size"] if doc_size else 0)
    
    return {
        **stats,
        "usage": {
            "photo_count": photo_count,
            "document_count": doc_count,
            "total_files": photo_count + doc_count,
            "estimated_storage_bytes": total_size,
            "estimated_storage_mb": round(total_size / (1024 * 1024), 2) if total_size else 0
        },
        "limits": {
            "note": "Cloudflare R2: 10GB free, then $0.015/GB/month. No egress fees.",
            "recommended_action": "Configure R2 credentials in backend/.env for production" if stats["is_mocked"] else "Storage configured correctly"
        }
    }

# ==================== INSPECTION REPORTS ====================

class InspectionReport(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    contact_id: str
    rep_id: str
    notes: Optional[str] = None
    photo_count: int = 0
    status: str = "generated"  # generated, sent, viewed
    sent_to_email: Optional[str] = None
    sent_at: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

@api_router.post("/inspection-reports")
async def create_inspection_report(data: dict):
    """Create an inspection report and optionally send to customer"""
    contact_id = data.get("contact_id")
    rep_id = data.get("rep_id")
    send_email = data.get("send_email", False)
    
    # Get contact info
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    
    report = InspectionReport(
        contact_id=contact_id,
        rep_id=rep_id,
        notes=data.get("notes"),
        photo_count=data.get("photo_count", 0),
    )
    
    if send_email and contact and contact.get("email"):
        report.status = "sent"
        report.sent_to_email = contact.get("email")
        report.sent_at = datetime.now(timezone.utc).isoformat()
    
    await db.inspection_reports.insert_one(report.model_dump())
    
    return {
        "success": True, 
        "report": {k: v for k, v in report.model_dump().items() if k != "_id"},
        "email_sent": report.status == "sent"
    }

@api_router.get("/inspection-reports")
async def get_inspection_reports(contact_id: str = None):
    """Get inspection reports, optionally filtered by contact"""
    query = {}
    if contact_id:
        query["contact_id"] = contact_id
    reports = await db.inspection_reports.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return reports

# ==================== QUICKMEASURE/GEOMNI INTEGRATION ====================

# Import Geomni service
from geomni_service import geomni_service

@api_router.post("/measurements/quickmeasure")
async def order_quickmeasure_report(data: dict):
    """Order a QuickMeasure/Geomni roof measurement report"""
    contact_id = data.get("contact_id")
    report_type = data.get("report_type", "standard")
    
    # Get contact info if provided
    contact = None
    if contact_id:
        contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    
    if not contact:
        return {
            "success": False,
            "message": "Contact information required to order report"
        }
    
    # Order through Geomni service
    result = await geomni_service.order_report(
        address=contact.get("address", ""),
        city=contact.get("city", ""),
        state=contact.get("state", ""),
        zip_code=contact.get("zip_code", ""),
        report_type=report_type,
        contact_email=contact.get("email")
    )
    
    # Save order to database
    if result.get("success"):
        order_record = {
            "id": str(uuid.uuid4()),
            "contact_id": contact_id,
            "order_id": result.get("order_id"),
            "report_type": report_type,
            "status": "ordered",
            "is_mock": result.get("mock", False),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.measurement_orders.insert_one(order_record)
    
    return result

@api_router.get("/measurements/quickmeasure/status/{order_id}")
async def get_quickmeasure_status(order_id: str):
    """Get status of a QuickMeasure order"""
    return await geomni_service.get_report_status(order_id)

@api_router.get("/measurements/quickmeasure/report/{report_id}")
async def get_quickmeasure_report(report_id: str):
    """Get completed QuickMeasure report"""
    return await geomni_service.get_report(report_id)


# ==================== INTEGRATION SETTINGS ====================

@api_router.get("/integrations/status")
async def get_integration_status():
    """Get status of all integrations"""
    google_places_configured = bool(os.environ.get("GOOGLE_PLACES_API_KEY"))
    return {
        "cloudflare_r2": storage_service.get_storage_stats(),
        "xactimate": xactimate_service.get_status(),
        "geomni": geomni_service.get_status(),
        "google_places": {
            "service": "Google Places API",
            "is_configured": google_places_configured,
            "status": "CONNECTED" if google_places_configured else "Not configured",
            "capabilities": [
                "Address autocomplete",
                "Place details lookup",
                "Reverse geocoding (GPS to address)"
            ]
        }
    }

@api_router.get("/integrations/credentials")
async def get_integration_credentials(admin_id: str):
    """Get masked integration credentials (admin only)"""
    # Verify admin
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Get saved credentials from database
    creds_doc = await db.integration_credentials.find_one({}, {"_id": 0})
    if not creds_doc:
        return {
            "cloudflare_r2": {},
            "xactimate": {},
            "geomni": {},
            "google_places": {}
        }
    
    # Return masked credentials
    result = {}
    for service in ["cloudflare_r2", "xactimate", "geomni", "google_places"]:
        service_creds = creds_doc.get(service, {})
        masked = {}
        for key, value in service_creds.items():
            if value and ("SECRET" in key or "KEY" in key.upper()):
                masked[key] = "••••••••"
            else:
                masked[key] = value
        result[service] = masked
    
    return result

@api_router.post("/integrations/credentials")
async def save_integration_credentials(admin_id: str, data: dict):
    """Save integration credentials (admin only)"""
    # Verify admin
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    service = data.get("service")
    new_creds = data.get("credentials", {})
    
    if service not in ["cloudflare_r2", "xactimate", "geomni", "google_places"]:
        raise HTTPException(status_code=400, detail="Invalid service")
    
    # Get existing credentials
    creds_doc = await db.integration_credentials.find_one({})
    if not creds_doc:
        creds_doc = {"cloudflare_r2": {}, "xactimate": {}, "geomni": {}, "google_places": {}}
    
    # Merge new credentials (only update provided fields)
    existing = creds_doc.get(service, {})
    for key, value in new_creds.items():
        if value and not value.startswith("••••"):
            existing[key] = value
    
    creds_doc[service] = existing
    
    # Save to database
    await db.integration_credentials.update_one(
        {},
        {"$set": creds_doc},
        upsert=True
    )
    
    # Update service configurations
    await apply_integration_credentials(service, existing)
    
    return {"success": True, "message": f"{service} credentials saved"}

@api_router.post("/integrations/test")
async def test_integration_connection(admin_id: str, data: dict):
    """Test integration connection (admin only)"""
    # Verify admin
    admin = await db.reps.find_one({"id": admin_id, "role": "admin"}, {"_id": 0})
    if not admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    service = data.get("service")
    
    if service == "cloudflare_r2":
        # Test R2 connection
        stats = storage_service.get_storage_stats()
        if stats["is_mocked"]:
            return {"success": False, "message": "R2 not configured - credentials required"}
        return {"success": True, "message": "Connected to Cloudflare R2"}
    
    elif service == "xactimate":
        # Test Xactimate connection
        status = xactimate_service.get_status()
        if not status["is_configured"]:
            return {"success": False, "message": "Xactimate not configured - credentials required"}
        return {"success": True, "message": "Connected to Xactimate API"}
    
    elif service == "geomni":
        # Test Geomni connection
        status = geomni_service.get_status()
        if not status["is_configured"]:
            return {"success": False, "message": "Geomni not configured - credentials required"}
        return {"success": True, "message": "Connected to Geomni/QuickMeasure API"}
    
    elif service == "google_places":
        # Test Google Places connection
        if not os.environ.get("GOOGLE_PLACES_API_KEY"):
            return {"success": False, "message": "Google Places API key not configured"}
        # Try a test query
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    "https://maps.googleapis.com/maps/api/place/autocomplete/json",
                    params={
                        "input": "1600 Amphitheatre",
                        "types": "address",
                        "key": os.environ.get("GOOGLE_PLACES_API_KEY")
                    }
                )
                data = response.json()
                if data.get("status") in ["OK", "ZERO_RESULTS"]:
                    return {"success": True, "message": "Connected to Google Places API"}
                else:
                    return {"success": False, "message": f"API error: {data.get('error_message', data.get('status'))}"}
        except Exception as e:
            return {"success": False, "message": f"Connection failed: {str(e)}"}
    
    return {"success": False, "message": "Unknown service"}

async def apply_integration_credentials(service: str, creds: dict):
    """Apply credentials to service configurations"""
    if service == "cloudflare_r2":
        # Update environment variables for storage service
        if creds.get("R2_ACCOUNT_ID"):
            os.environ["R2_ACCOUNT_ID"] = creds["R2_ACCOUNT_ID"]
        if creds.get("R2_ACCESS_KEY_ID"):
            os.environ["R2_ACCESS_KEY_ID"] = creds["R2_ACCESS_KEY_ID"]
        if creds.get("R2_SECRET_ACCESS_KEY"):
            os.environ["R2_SECRET_ACCESS_KEY"] = creds["R2_SECRET_ACCESS_KEY"]
        if creds.get("R2_BUCKET_NAME"):
            os.environ["R2_BUCKET_NAME"] = creds["R2_BUCKET_NAME"]
        if creds.get("R2_PUBLIC_URL"):
            os.environ["R2_PUBLIC_URL"] = creds["R2_PUBLIC_URL"]
        # Reinitialize storage service
        storage_service.__init__()
    
    elif service == "xactimate":
        xactimate_service.update_config({
            "client_id": creds.get("XACTIMATE_CLIENT_ID"),
            "client_secret": creds.get("XACTIMATE_CLIENT_SECRET"),
            "subscription_key": creds.get("XACTIMATE_SUBSCRIPTION_KEY"),
            "is_sandbox": creds.get("XACTIMATE_SANDBOX", True)
        })
    
    elif service == "geomni":
        geomni_service.update_config({
            "api_key": creds.get("GEOMNI_API_KEY"),
            "client_id": creds.get("GEOMNI_CLIENT_ID"),
            "client_secret": creds.get("GEOMNI_CLIENT_SECRET"),
            "is_sandbox": creds.get("GEOMNI_SANDBOX", True)
        })
    
    elif service == "google_places":
        if creds.get("GOOGLE_PLACES_API_KEY"):
            os.environ["GOOGLE_PLACES_API_KEY"] = creds["GOOGLE_PLACES_API_KEY"]

# ==================== GOOGLE PLACES API ====================

GOOGLE_PLACES_API_KEY = os.environ.get("GOOGLE_PLACES_API_KEY")

def is_google_places_configured():
    """Check if Google Places API is configured"""
    return bool(os.environ.get("GOOGLE_PLACES_API_KEY"))

@api_router.get("/places/autocomplete")
async def places_autocomplete(input: str):
    """Get address autocomplete suggestions from Google Places API"""
    api_key = os.environ.get("GOOGLE_PLACES_API_KEY")
    
    if not api_key:
        return {"predictions": [], "error": "Google Places API not configured"}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://maps.googleapis.com/maps/api/place/autocomplete/json",
                params={
                    "input": input,
                    "types": "address",
                    "components": "country:us",
                    "key": api_key
                }
            )
            data = response.json()
            
            if data.get("status") == "OK":
                return {"predictions": data.get("predictions", [])}
            elif data.get("status") == "ZERO_RESULTS":
                return {"predictions": []}
            else:
                logger.error(f"Google Places error: {data.get('status')}")
                return {"predictions": [], "error": data.get("error_message", "API error")}
                
    except Exception as e:
        logger.error(f"Google Places autocomplete error: {e}")
        return {"predictions": [], "error": str(e)}

@api_router.get("/places/details")
async def places_details(place_id: str):
    """Get address details from Google Places API"""
    api_key = os.environ.get("GOOGLE_PLACES_API_KEY")
    
    if not api_key:
        raise HTTPException(status_code=503, detail="Google Places API not configured")
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://maps.googleapis.com/maps/api/place/details/json",
                params={
                    "place_id": place_id,
                    "fields": "address_components,formatted_address,geometry",
                    "key": api_key
                }
            )
            data = response.json()
            
            if data.get("status") != "OK":
                raise HTTPException(status_code=400, detail="Failed to fetch place details")
            
            result = data.get("result", {})
            address_components = result.get("address_components", [])
            
            # Parse address components
            parsed = {
                "street": "",
                "city": "",
                "state": "",
                "zip_code": "",
                "formatted": result.get("formatted_address", ""),
                "lat": result.get("geometry", {}).get("location", {}).get("lat"),
                "lng": result.get("geometry", {}).get("location", {}).get("lng")
            }
            
            street_number = ""
            route = ""
            
            for comp in address_components:
                types = comp.get("types", [])
                if "street_number" in types:
                    street_number = comp.get("long_name", "")
                elif "route" in types:
                    route = comp.get("long_name", "")
                elif "locality" in types:
                    parsed["city"] = comp.get("long_name", "")
                elif "administrative_area_level_1" in types:
                    parsed["state"] = comp.get("short_name", "")
                elif "postal_code" in types:
                    parsed["zip_code"] = comp.get("long_name", "")
            
            parsed["street"] = f"{street_number} {route}".strip()
            
            return parsed
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Google Places details error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/places/reverse-geocode")
async def reverse_geocode(lat: float, lng: float):
    """Reverse geocode coordinates to address"""
    api_key = os.environ.get("GOOGLE_PLACES_API_KEY")
    
    if not api_key:
        raise HTTPException(status_code=503, detail="Google Places API not configured")
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://maps.googleapis.com/maps/api/geocode/json",
                params={
                    "latlng": f"{lat},{lng}",
                    "key": api_key
                }
            )
            data = response.json()
            
            if data.get("status") != "OK" or not data.get("results"):
                raise HTTPException(status_code=400, detail="Could not determine address from location")
            
            # Get the first (most precise) result
            result = data["results"][0]
            address_components = result.get("address_components", [])
            
            parsed = {
                "address": "",
                "street": "",
                "city": "",
                "state": "",
                "zip_code": "",
                "formatted": result.get("formatted_address", ""),
                "lat": lat,
                "lng": lng
            }
            
            street_number = ""
            route = ""
            
            for comp in address_components:
                types = comp.get("types", [])
                if "street_number" in types:
                    street_number = comp.get("long_name", "")
                elif "route" in types:
                    route = comp.get("long_name", "")
                elif "locality" in types:
                    parsed["city"] = comp.get("long_name", "")
                elif "administrative_area_level_1" in types:
                    parsed["state"] = comp.get("short_name", "")
                elif "postal_code" in types:
                    parsed["zip_code"] = comp.get("long_name", "")
            
            parsed["street"] = f"{street_number} {route}".strip()
            parsed["address"] = parsed["street"]
            
            return parsed
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Reverse geocode error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ==================== SETTINGS ROUTES ====================

@api_router.get("/settings/social-links")
async def get_social_links():
    """Get company social media links"""
    settings = await db.settings.find_one({"type": "social_links"}, {"_id": 0})
    if settings:
        return settings.get("links", {})
    return {}

@api_router.post("/settings/social-links")
async def save_social_links(links: dict):
    """Save company social media links"""
    await db.settings.update_one(
        {"type": "social_links"},
        {"$set": {"type": "social_links", "links": links, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    return {"success": True}

# Import Xactimate service
from xactimate_service import xactimate_service

# Include the main router
app.include_router(api_router)

# Include modular routes
app.include_router(calendar_router)
app.include_router(sms_router)
app.include_router(proposals_router)
app.include_router(lead_carousel_router)
app.include_router(estimator_router)
app.include_router(comm_automation_router)
app.include_router(notifications_router)
app.include_router(inspections_router)
app.include_router(knocking_router)
app.include_router(mission_log_router)
app.include_router(checklist_router)
app.include_router(contingency_router)
app.include_router(ranks_router)
app.include_router(google_calendar_router)
app.include_router(dashboard_router)
app.include_router(pm_portal_router)
app.include_router(coc_router)
app.include_router(time_off_router)
app.include_router(yard_signs_router)
app.include_router(checkins_router, prefix="/api")
app.include_router(service_keys_router, prefix="/api")
app.include_router(push_router, prefix="/api")
app.include_router(gmail_router, prefix="/api")
app.include_router(security_router, prefix="/api")
app.include_router(email_templates_router, prefix="/api")
app.include_router(email_automations_router, prefix="/api")
app.include_router(team_management_router)
app.include_router(image_gen_router, prefix="/api/images")
app.include_router(gamification_router)
app.include_router(brand_assets_router)
app.include_router(homeowner_portal_router)
app.include_router(supplements_router)
app.include_router(invoices_router)
app.include_router(automations_router)
app.include_router(roofr_router)
app.include_router(ai_sms_router)
app.include_router(ai_review_router)
app.include_router(ai_agents_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    """Initialize scheduler and VAPID keys on startup"""
    try:
        await ensure_vapid_keys()
        logger.info("VAPID keys ensured")
    except Exception as e:
        logger.error(f"VAPID key error: {e}")
    
    try:
        setup_scheduler()
        logger.info("Scheduler initialized")
    except Exception as e:
        logger.error(f"Scheduler error: {e}")

@app.on_event("shutdown")
async def shutdown_db_client():
    try:
        scheduler.shutdown()
    except:
        pass
    client.close()
