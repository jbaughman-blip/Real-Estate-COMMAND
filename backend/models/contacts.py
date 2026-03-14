"""Contact and CRM models"""
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone
import uuid


class Contact(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    notes: Optional[str] = None
    status: str = "lead"  # lead, inspection_scheduled, approved, in_progress, completed, lost
    stage: str = "lead"  # For Kanban pipeline
    source: Optional[str] = None
    rep_id: str
    rep_name: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: Optional[str] = None
    track: str = "retail"  # retail or insurance
    insurance_company: Optional[str] = None


class ContactCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    notes: Optional[str] = None
    source: Optional[str] = None
    rep_id: str
    rep_name: Optional[str] = None
    track: str = "retail"
    insurance_company: Optional[str] = None


class ContactUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None
    stage: Optional[str] = None
    source: Optional[str] = None
    track: Optional[str] = None
    insurance_company: Optional[str] = None


class Job(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    contact_id: str
    rep_id: str
    type: str
    status: str = "pending"
    total: float = 0
    description: Optional[str] = None
    notes: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    completed_at: Optional[str] = None


class JobCreate(BaseModel):
    contact_id: str
    rep_id: str
    type: str
    total: float = 0
    description: Optional[str] = None


class JobCost(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    job_name: str
    customer_name: Optional[str] = None
    address: Optional[str] = None
    materials: float = 0
    labor: float = 0
    equipment: float = 0
    permits: float = 0
    overhead: float = 0
    profit_margin: float = 20
    total_cost: float = 0
    sale_price: float = 0
    notes: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class JobCostCreate(BaseModel):
    rep_id: str
    job_name: str
    customer_name: Optional[str] = None
    address: Optional[str] = None
    materials: float = 0
    labor: float = 0
    equipment: float = 0
    permits: float = 0
    overhead: float = 0
    profit_margin: float = 20
    notes: Optional[str] = None
