"""
AI Agents Generic Configuration API
Handles config, activity logs, and analytics for all AI agents
"""

import os
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ai-agents", tags=["AI Agents"])

# Database connection
def get_db():
    from server import db
    return db

# ==================== MODELS ====================

class AgentConfig(BaseModel):
    enabled: bool = False
    config: Dict[str, Any] = {}

class ActivityLog(BaseModel):
    agent_id: str
    action: str
    details: Optional[str] = None
    type: str = "info"  # info, success, error, warning
    timestamp: str = None

# ==================== API ENDPOINTS ====================

@router.get("/{agent_id}/config")
async def get_agent_config(agent_id: str):
    """Get configuration for an AI agent"""
    db = get_db()
    
    config = await db.ai_agent_configs.find_one({"agent_id": agent_id})
    if not config:
        # Return default config
        return {
            "agent_id": agent_id,
            "enabled": False,
            "config": {},
            "connected": False
        }
    
    config.pop("_id", None)
    return config

@router.post("/{agent_id}/config")
async def update_agent_config(agent_id: str, config_data: Dict[str, Any]):
    """Update configuration for an AI agent"""
    db = get_db()
    
    update_doc = {
        "agent_id": agent_id,
        **config_data,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.ai_agent_configs.update_one(
        {"agent_id": agent_id},
        {"$set": update_doc},
        upsert=True
    )
    
    # Log the config change
    await log_activity(db, agent_id, "config_updated", "Configuration updated", "info")
    
    return {"success": True, "config": update_doc}

@router.get("/{agent_id}/activity")
async def get_agent_activity(agent_id: str, limit: int = 50):
    """Get activity log for an AI agent"""
    db = get_db()
    
    logs = await db.ai_agent_activity.find(
        {"agent_id": agent_id}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    for log in logs:
        log.pop("_id", None)
    
    return {"logs": logs}

@router.post("/{agent_id}/activity")
async def add_activity_log(agent_id: str, log: ActivityLog):
    """Add an activity log entry"""
    db = get_db()
    
    log_doc = {
        "agent_id": agent_id,
        "action": log.action,
        "details": log.details,
        "type": log.type,
        "timestamp": log.timestamp or datetime.now(timezone.utc).isoformat()
    }
    
    await db.ai_agent_activity.insert_one(log_doc)
    return {"success": True}

@router.get("/{agent_id}/analytics")
async def get_agent_analytics(agent_id: str, days: int = 30):
    """Get analytics for an AI agent"""
    db = get_db()
    
    start_date = datetime.now(timezone.utc) - timedelta(days=days)
    
    # Get activity counts by type
    pipeline = [
        {"$match": {"agent_id": agent_id, "timestamp": {"$gte": start_date.isoformat()}}},
        {"$group": {"_id": "$type", "count": {"$sum": 1}}}
    ]
    
    type_counts = {}
    async for doc in db.ai_agent_activity.aggregate(pipeline):
        type_counts[doc["_id"]] = doc["count"]
    
    # Get total actions
    total_actions = await db.ai_agent_activity.count_documents({
        "agent_id": agent_id,
        "timestamp": {"$gte": start_date.isoformat()}
    })
    
    # Get actions today
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    actions_today = await db.ai_agent_activity.count_documents({
        "agent_id": agent_id,
        "timestamp": {"$gte": today.isoformat()}
    })
    
    return {
        "period_days": days,
        "total_actions": total_actions,
        "actions_today": actions_today,
        "success_count": type_counts.get("success", 0),
        "error_count": type_counts.get("error", 0),
        "info_count": type_counts.get("info", 0)
    }

@router.delete("/{agent_id}/reset")
async def reset_agent(agent_id: str):
    """Reset an AI agent's configuration and activity"""
    db = get_db()
    
    await db.ai_agent_configs.delete_one({"agent_id": agent_id})
    await db.ai_agent_activity.delete_many({"agent_id": agent_id})
    
    return {"success": True, "message": f"Agent {agent_id} has been reset"}

# ==================== HELPER FUNCTIONS ====================

async def log_activity(db, agent_id: str, action: str, details: str = None, log_type: str = "info"):
    """Helper to log activity"""
    log_doc = {
        "agent_id": agent_id,
        "action": action,
        "details": details,
        "type": log_type,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.ai_agent_activity.insert_one(log_doc)
