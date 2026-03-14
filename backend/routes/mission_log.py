"""Daily Mission Log routes for sales rep activity tracking"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List
import uuid

router = APIRouter(prefix="/api/mission-log", tags=["mission-log"])

db = None

def set_db(database):
    global db
    db = database


class MissionLogUpdate(BaseModel):
    goals: Optional[Dict[str, Dict[str, Any]]] = None
    daily_goals: Optional[Dict[str, Dict[str, Any]]] = None
    weekly_goals: Optional[Dict[str, Dict[str, Any]]] = None
    week_start: Optional[str] = None
    activities: Optional[List[Dict[str, Any]]] = None
    end_time: Optional[str] = None


def is_mission_complete(daily_goals: Dict) -> bool:
    """Check if all daily goals are completed (checkbox style)"""
    if not daily_goals:
        return False
    
    for goal in daily_goals.values():
        if not goal.get("completed", False):
            return False
    
    return True


# IMPORTANT: More specific routes must come BEFORE generic pattern routes
# /stats and /history routes must be defined before /{rep_id}/{date}

@router.get("/{rep_id}/stats")
async def get_mission_stats(rep_id: str):
    """Get kill streak and weekly stats for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Calculate KILL STREAK - consecutive days with ALL daily goals completed
    kill_streak = 0
    check_date = datetime.now(timezone.utc).date() - timedelta(days=1)  # Start from yesterday
    
    # First check yesterday and back
    while True:
        date_str = check_date.strftime("%Y-%m-%d")
        log = await db.mission_logs.find_one({"rep_id": rep_id, "date": date_str})
        
        # Check daily_goals for completion (new format)
        daily_goals = log.get("daily_goals", {}) if log else {}
        if log and is_mission_complete(daily_goals):
            kill_streak += 1
            check_date -= timedelta(days=1)
        else:
            break
        
        # Limit check to 365 days
        if kill_streak > 365:
            break
    
    # Check if today is also complete (add to streak but don't break if not)
    today_str = datetime.now(timezone.utc).date().strftime("%Y-%m-%d")
    today_log = await db.mission_logs.find_one({"rep_id": rep_id, "date": today_str})
    today_daily_goals = today_log.get("daily_goals", {}) if today_log else {}
    today_complete = today_log and is_mission_complete(today_daily_goals)
    
    if today_complete:
        kill_streak += 1
    
    # Get best kill streak from user stats
    user_stats = await db.user_stats.find_one({"rep_id": rep_id})
    best_streak = user_stats.get("best_kill_streak", 0) if user_stats else 0
    
    # Update best streak if current is higher
    if kill_streak > best_streak:
        await db.user_stats.update_one(
            {"rep_id": rep_id},
            {"$set": {"best_kill_streak": kill_streak, "updated_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True
        )
        best_streak = kill_streak
    
    # Get weekly stats (last 7 days, Mon-Sun of current week)
    today = datetime.now(timezone.utc).date()
    monday = today - timedelta(days=today.weekday())
    
    weekly = []
    for i in range(7):
        day = monday + timedelta(days=i)
        date_str = day.strftime("%Y-%m-%d")
        log = await db.mission_logs.find_one({"rep_id": rep_id, "date": date_str})
        
        if log and log.get("daily_goals"):
            daily_goals = log.get("daily_goals", {})
            # Calculate progress as percentage of completed daily goals
            total = len(daily_goals) if daily_goals else 1
            completed_count = sum(1 for g in daily_goals.values() if g.get("completed", False))
            avg_progress = (completed_count / total) * 100 if total > 0 else 0
            completed = is_mission_complete(daily_goals)
            weekly.append({"date": date_str, "progress": round(avg_progress), "completed": completed})
        else:
            weekly.append({"date": date_str, "progress": 0, "completed": False})
    
    return {
        "kill_streak": kill_streak,
        "best_kill_streak": best_streak,
        "today_complete": today_complete,
        "weekly": weekly
    }


@router.get("/{rep_id}/history")
async def get_mission_history(rep_id: str, limit: int = 30):
    """Get mission log history"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    logs = await db.mission_logs.find(
        {"rep_id": rep_id},
        {"_id": 0}
    ).sort("date", -1).limit(limit).to_list(limit)
    
    return {"logs": logs}


# Generic date-based routes AFTER specific routes
@router.get("/{rep_id}/{date}")
async def get_mission_log(rep_id: str, date: str):
    """Get mission log for a specific date"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    log = await db.mission_logs.find_one(
        {"rep_id": rep_id, "date": date},
        {"_id": 0}
    )
    
    if not log:
        # Return empty log template
        return {"log": None}
    
    return {"log": log}


@router.put("/{rep_id}/{date}")
async def update_mission_log(rep_id: str, date: str, update: MissionLogUpdate):
    """Update or create mission log for a date"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get existing user info
    user = await db.users.find_one({"id": rep_id}, {"_id": 0, "name": 1})
    rep_name = user.get("name", "Unknown") if user else "Unknown"
    
    update_doc = {"updated_at": datetime.now(timezone.utc).isoformat()}
    
    if update.goals is not None:
        update_doc["goals"] = update.goals
    if update.daily_goals is not None:
        update_doc["daily_goals"] = update.daily_goals
    if update.weekly_goals is not None:
        update_doc["weekly_goals"] = update.weekly_goals
    if update.week_start is not None:
        update_doc["week_start"] = update.week_start
    if update.activities is not None:
        update_doc["activities"] = update.activities
    if update.end_time:
        update_doc["end_time"] = update.end_time
    
    result = await db.mission_logs.update_one(
        {"rep_id": rep_id, "date": date},
        {
            "$set": update_doc,
            "$setOnInsert": {
                "id": str(uuid.uuid4()),
                "rep_id": rep_id,
                "rep_name": rep_name,
                "date": date,
                "start_time": datetime.now(timezone.utc).isoformat(),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    return {"success": True}


class DailyGoalUpdate(BaseModel):
    goal_id: str
    completed: bool


@router.put("/{rep_id}/{date}/daily-goal")
async def update_daily_goal(rep_id: str, date: str, update: DailyGoalUpdate):
    """Toggle a single daily goal completion status"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get existing log
    log = await db.mission_logs.find_one({"rep_id": rep_id, "date": date})
    
    # Get existing daily_goals or create empty dict
    daily_goals = log.get("daily_goals", {}) if log else {}
    
    # Update the specific goal
    daily_goals[update.goal_id] = {
        "completed": update.completed,
        "completed_at": datetime.now(timezone.utc).isoformat() if update.completed else None
    }
    
    # Get user info
    user = await db.users.find_one({"id": rep_id}, {"_id": 0, "name": 1})
    if not user:
        # Try reps collection
        user = await db.reps.find_one({"id": rep_id}, {"_id": 0, "name": 1})
    rep_name = user.get("name", "Unknown") if user else "Unknown"
    
    # Upsert the mission log
    await db.mission_logs.update_one(
        {"rep_id": rep_id, "date": date},
        {
            "$set": {
                "daily_goals": daily_goals,
                "updated_at": datetime.now(timezone.utc).isoformat()
            },
            "$setOnInsert": {
                "id": str(uuid.uuid4()),
                "rep_id": rep_id,
                "rep_name": rep_name,
                "date": date,
                "start_time": datetime.now(timezone.utc).isoformat(),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    return {"success": True, "goal_id": update.goal_id, "completed": update.completed}
