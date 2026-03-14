"""
Gamification Routes
Handles arena challenges, trash talk, and competitive features
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import uuid
from datetime import datetime, timedelta

router = APIRouter(prefix="/api", tags=["Gamification"])

# Database reference (set by server.py)
db = None

def set_db(database):
    global db
    db = database


# ==================== MODELS ====================

class TrashTalk(BaseModel):
    id: str
    rep_id: str
    rep_name: str
    message: str
    target_rep_id: Optional[str] = None
    target_rep_name: Optional[str] = None
    created_at: str
    likes: int = 0
    type: str = "general"  # general, challenge, victory


class TrashTalkCreate(BaseModel):
    rep_id: str
    rep_name: str
    message: str
    target_rep_id: Optional[str] = None
    target_rep_name: Optional[str] = None
    type: str = "general"


class ArenaChallenge(BaseModel):
    id: str
    challenger_id: str
    challenger_name: str
    opponent_id: str
    opponent_name: str
    challenge_type: str  # sales_count, revenue, appointments, closes
    stake: str  # what's at stake (bragging rights, coffee, etc.)
    duration_days: int = 7
    start_date: str
    end_date: str
    status: str = "pending"  # pending, active, completed, declined
    winner_id: Optional[str] = None
    challenger_score: float = 0
    opponent_score: float = 0
    created_at: str


class ChallengeCreate(BaseModel):
    challenger_id: str
    challenger_name: str
    opponent_id: str
    opponent_name: str
    challenge_type: str
    stake: str
    duration_days: int = 7


# ==================== TRASH TALK ENDPOINTS ====================

@router.get("/trash-talk")
async def get_trash_talk(limit: int = 50):
    """Get recent trash talk messages"""
    cursor = db.trash_talk.find({}, {"_id": 0}).sort("created_at", -1).limit(limit)
    messages = await cursor.to_list(length=limit)
    return messages


@router.post("/trash-talk")
async def create_trash_talk(data: TrashTalkCreate):
    """Post a new trash talk message"""
    message = data.dict()
    message["id"] = str(uuid.uuid4())
    message["created_at"] = datetime.utcnow().isoformat()
    message["likes"] = 0
    
    await db.trash_talk.insert_one(message)
    message.pop("_id", None)
    return message


@router.post("/trash-talk/{message_id}/like")
async def like_trash_talk(message_id: str, rep_id: str):
    """Like a trash talk message"""
    result = await db.trash_talk.update_one(
        {"id": message_id},
        {"$inc": {"likes": 1}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Message not found")
    return {"success": True}


@router.delete("/trash-talk/{message_id}")
async def delete_trash_talk(message_id: str):
    """Delete a trash talk message"""
    result = await db.trash_talk.delete_one({"id": message_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Message not found")
    return {"deleted": True}


# ==================== ARENA CHALLENGE ENDPOINTS ====================

@router.get("/arena/challenges")
async def get_challenges(
    rep_id: Optional[str] = None,
    status: Optional[str] = None
):
    """Get arena challenges"""
    query = {}
    
    if rep_id:
        query["$or"] = [
            {"challenger_id": rep_id},
            {"opponent_id": rep_id}
        ]
    
    if status:
        query["status"] = status
    
    cursor = db.arena_challenges.find(query, {"_id": 0}).sort("created_at", -1)
    challenges = await cursor.to_list(length=100)
    return challenges


@router.get("/arena/challenges/{challenge_id}")
async def get_challenge(challenge_id: str):
    """Get a single challenge"""
    challenge = await db.arena_challenges.find_one({"id": challenge_id}, {"_id": 0})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    return challenge


@router.post("/arena/challenges")
async def create_challenge(data: ChallengeCreate):
    """Create a new arena challenge"""
    challenge = data.dict()
    challenge["id"] = str(uuid.uuid4())
    challenge["created_at"] = datetime.utcnow().isoformat()
    challenge["status"] = "pending"
    challenge["challenger_score"] = 0
    challenge["opponent_score"] = 0
    
    # Calculate end date
    start = datetime.utcnow()
    end = start + timedelta(days=data.duration_days)
    challenge["start_date"] = start.isoformat()[:10]
    challenge["end_date"] = end.isoformat()[:10]
    
    await db.arena_challenges.insert_one(challenge)
    challenge.pop("_id", None)
    return challenge


@router.post("/arena/challenges/{challenge_id}/accept")
async def accept_challenge(challenge_id: str):
    """Accept a challenge"""
    result = await db.arena_challenges.update_one(
        {"id": challenge_id, "status": "pending"},
        {"$set": {"status": "active", "accepted_at": datetime.utcnow().isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Challenge not found or already accepted")
    
    challenge = await db.arena_challenges.find_one({"id": challenge_id}, {"_id": 0})
    return challenge


@router.post("/arena/challenges/{challenge_id}/decline")
async def decline_challenge(challenge_id: str):
    """Decline a challenge"""
    result = await db.arena_challenges.update_one(
        {"id": challenge_id, "status": "pending"},
        {"$set": {"status": "declined", "declined_at": datetime.utcnow().isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Challenge not found or already responded")
    return {"declined": True}


@router.get("/arena/leaderboard")
async def get_arena_leaderboard():
    """Get arena wins leaderboard"""
    pipeline = [
        {"$match": {"status": "completed"}},
        {"$group": {
            "_id": "$winner_id",
            "wins": {"$sum": 1}
        }},
        {"$sort": {"wins": -1}},
        {"$limit": 10}
    ]
    
    cursor = db.arena_challenges.aggregate(pipeline)
    results = await cursor.to_list(length=10)
    
    # Enrich with rep names
    leaderboard = []
    for result in results:
        if result["_id"]:
            rep = await db.reps.find_one({"id": result["_id"]}, {"_id": 0, "name": 1})
            leaderboard.append({
                "rep_id": result["_id"],
                "rep_name": rep.get("name", "Unknown") if rep else "Unknown",
                "wins": result["wins"]
            })
    
    return leaderboard
