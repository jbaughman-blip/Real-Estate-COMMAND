"""Base models and common imports for the Firestone Restorations API"""
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
import uuid


class SalesRep(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    pin: str
    role: str = "sales_rep"
    avatar: Optional[str] = None
    rank: str = "Rookie"
    xp: int = 0
    level: int = 1
    total_sales: float = 0
    jobs_completed: int = 0
    badges: List[str] = []
    webauthn_credential_id: Optional[str] = None
    webauthn_public_key: Optional[str] = None
    gmail_connected: bool = False
    gmail_email: Optional[str] = None
    gmail_refresh_token: Optional[str] = None


class SalesRepCreate(BaseModel):
    name: str
    email: Optional[str] = None
    pin: str


class LoginRequest(BaseModel):
    pin: str
    rep_id: Optional[str] = None


class LeaderboardStats(BaseModel):
    total_sales: float = 0
    jobs_completed: int = 0
    rank: str = "Rookie"


class APIKey(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    service_name: str
    key_name: str
    encrypted_key: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    created_by: str
    last_used: Optional[str] = None


class APIKeyCreate(BaseModel):
    service_name: str
    key_name: str
    api_key: str


class ChatMessage(BaseModel):
    role: str
    content: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ChatRequest(BaseModel):
    message: str
    session_id: str


class GPSCheckIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    rep_name: str
    latitude: float
    longitude: float
    address: Optional[str] = None
    type: str = "check_in"
    notes: Optional[str] = None
    photo_url: Optional[str] = None
    contact_id: Optional[str] = None
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class CheckInCreate(BaseModel):
    rep_id: str
    rep_name: str
    latitude: float
    longitude: float
    address: Optional[str] = None
    type: str = "check_in"
    notes: Optional[str] = None
    photo_url: Optional[str] = None
    contact_id: Optional[str] = None


class PushNotification(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    title: str
    body: str
    type: str = "general"
    read: bool = False
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
