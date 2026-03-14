"""Schedule models"""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
from datetime import datetime, timezone
import uuid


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
    google_calendar_event_id: Optional[str] = None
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
