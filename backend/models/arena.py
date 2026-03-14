"""Arena and gamification models"""
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone
import uuid


class ArenaChallenge(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    type: str  # head_to_head, team, individual
    challenger_id: str
    challenger_name: str
    opponent_id: Optional[str] = None
    opponent_name: Optional[str] = None
    metric: str  # sales, leads, jobs
    target: float
    stakes: str
    status: str = "pending"  # pending, active, completed
    winner_id: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    expires_at: Optional[str] = None


class ChallengeCreate(BaseModel):
    title: str
    description: str
    type: str
    challenger_id: str
    challenger_name: str
    metric: str
    target: float
    stakes: str


class TrashTalk(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    challenge_id: str
    sender_id: str
    sender_name: str
    message: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class TrashTalkCreate(BaseModel):
    challenge_id: str
    sender_id: str
    sender_name: str
    message: str


class TeamGoal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    target: float
    current: float = 0
    type: str = "sales"  # sales, jobs, leads
    deadline: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class SalesChallenge(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    type: str  # daily, weekly, monthly
    metric: str  # jobs_closed, revenue, leads_generated
    target: float
    reward_xp: int = 100
    reward_badge: Optional[str] = None
    start_date: str
    end_date: str
    status: str = "active"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class RepChallengeProgress(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    challenge_id: str
    rep_id: str
    rep_name: str
    progress: float = 0
    completed: bool = False
    completed_at: Optional[str] = None


class GalleryImage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    rep_name: str
    title: str
    description: Optional[str] = None
    image_url: str
    thumbnail_url: Optional[str] = None
    job_type: str = "completed"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class GalleryUpload(BaseModel):
    rep_id: str
    rep_name: str
    title: str
    description: Optional[str] = None
    image_data: str  # Base64 encoded
    job_type: str = "completed"
