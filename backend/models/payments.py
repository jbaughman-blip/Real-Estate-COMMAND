"""Payment models"""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
from datetime import datetime, timezone
import uuid


class PaymentTransaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    contact_id: str
    rep_id: str
    amount: float
    currency: str = "usd"
    payment_method: str  # cash, check, insurance, card
    check_number: Optional[str] = None
    insurance_claim_id: Optional[str] = None
    stripe_payment_intent_id: Optional[str] = None
    stripe_session_id: Optional[str] = None
    notes: Optional[str] = None
    invoice_id: Optional[str] = None
    proposal_id: Optional[str] = None
    status: str = "complete"  # pending, complete, failed, refunded
    payment_status: str = "paid"  # pending, paid
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    paid_at: Optional[str] = None
    source: str = "manual"  # manual, stripe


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


class CommissionPayout(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    rep_id: str
    rep_name: str
    job_id: str
    job_name: str
    sale_amount: float
    commission_rate: float = 10
    commission_amount: float
    status: str = "pending"  # pending, scheduled, paid
    notes: Optional[str] = None
    scheduled_pay_date: Optional[str] = None
    paid_date: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class PayoutCreate(BaseModel):
    rep_id: str
    rep_name: str
    job_id: str
    job_name: str
    sale_amount: float
    commission_rate: float = 10
    notes: Optional[str] = None
