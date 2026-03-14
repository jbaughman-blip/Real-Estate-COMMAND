"""Call of Duty style rank system and goals tracker with cash incentives"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ranks", tags=["ranks"])

db = None

def set_db(database):
    global db
    db = database

# Call of Duty style ranks based on current year revenue
COD_RANKS = [
    {"rank": "Recruit", "min_revenue": 0, "icon": "🎖️", "color": "#6B7280"},
    {"rank": "Private", "min_revenue": 25000, "icon": "🔰", "color": "#9CA3AF"},
    {"rank": "Private First Class", "min_revenue": 50000, "icon": "⚔️", "color": "#D1D5DB"},
    {"rank": "Specialist", "min_revenue": 75000, "icon": "🛡️", "color": "#34D399"},
    {"rank": "Corporal", "min_revenue": 100000, "icon": "🎯", "color": "#10B981"},
    {"rank": "Sergeant", "min_revenue": 150000, "icon": "💪", "color": "#3B82F6"},
    {"rank": "Staff Sergeant", "min_revenue": 200000, "icon": "🔥", "color": "#2563EB"},
    {"rank": "Sergeant First Class", "min_revenue": 275000, "icon": "⚡", "color": "#8B5CF6"},
    {"rank": "Master Sergeant", "min_revenue": 350000, "icon": "💎", "color": "#7C3AED"},
    {"rank": "First Sergeant", "min_revenue": 450000, "icon": "👑", "color": "#EC4899"},
    {"rank": "Sergeant Major", "min_revenue": 550000, "icon": "🏅", "color": "#F59E0B"},
    {"rank": "Command Sergeant Major", "min_revenue": 650000, "icon": "🎖️", "color": "#F97316"},
    {"rank": "Lieutenant", "min_revenue": 750000, "icon": "⭐", "color": "#EF4444"},
    {"rank": "Captain", "min_revenue": 850000, "icon": "🌟", "color": "#DC2626"},
    {"rank": "Major", "min_revenue": 925000, "icon": "💫", "color": "#B91C1C"},
    {"rank": "General", "min_revenue": 975000, "icon": "🦅", "color": "#991B1B"},
    {"rank": "PRESTIGE", "min_revenue": 1000000, "icon": "🏆", "color": "#FFD700", "prestige": True},
]

# Cash bonus milestones - CoD Killstreak style
CASH_MILESTONES = [
    {"revenue": 100000, "bonus": 250, "title": "First Blood", "description": "Hit $100K in revenue"},
    {"revenue": 200000, "bonus": 500, "title": "Double Kill", "description": "Hit $200K in revenue"},
    {"revenue": 300000, "bonus": 750, "title": "UAV", "description": "Hit $300K in revenue"},
    {"revenue": 500000, "bonus": 1500, "title": "Care Package", "description": "Hit $500K in revenue"},
    {"revenue": 650000, "bonus": 2000, "title": "Predator Missile", "description": "Hit $650K in revenue"},
    {"revenue": 800000, "bonus": 3000, "title": "AC-130", "description": "Hit $800K in revenue"},
    {"revenue": 1000000, "bonus": 10000, "title": "NUKE", "description": "Hit $1 MILLION in revenue!"},
]

# Races - First to hit wins (only one person can claim each)
RACES = [
    # Retail Job Races
    {"id": "race_5_retail", "jobs_required": 5, "bonus": 500, "title": "Race to 5", "description": "First to 5 Retail Jobs", "category": "jobs", "metric": "retail_jobs"},
    {"id": "race_10_retail", "jobs_required": 10, "bonus": 1000, "title": "Race to 10", "description": "First to 10 Retail Jobs", "category": "jobs", "metric": "retail_jobs"},
    {"id": "race_20_retail", "jobs_required": 20, "bonus": 1500, "title": "Race to 20", "description": "First to 20 Retail Jobs", "category": "jobs", "metric": "retail_jobs"},
    # Google Review Races
    {"id": "race_5_google", "reviews_required": 5, "bonus": 100, "title": "Google 5", "description": "First to 5 Google Reviews", "category": "reviews", "metric": "google_reviews", "icon": "⭐"},
    {"id": "race_10_google", "reviews_required": 10, "bonus": 250, "title": "Google 10", "description": "First to 10 Google Reviews", "category": "reviews", "metric": "google_reviews", "icon": "⭐"},
    {"id": "race_20_google", "reviews_required": 20, "bonus": 500, "title": "Google 20", "description": "First to 20 Google Reviews", "category": "reviews", "metric": "google_reviews", "icon": "⭐"},
    # Facebook Review Races
    {"id": "race_5_facebook", "reviews_required": 5, "bonus": 100, "title": "Facebook 5", "description": "First to 5 Facebook Reviews", "category": "reviews", "metric": "facebook_reviews", "icon": "👍"},
    {"id": "race_10_facebook", "reviews_required": 10, "bonus": 250, "title": "Facebook 10", "description": "First to 10 Facebook Reviews", "category": "reviews", "metric": "facebook_reviews", "icon": "👍"},
    {"id": "race_20_facebook", "reviews_required": 20, "bonus": 500, "title": "Facebook 20", "description": "First to 20 Facebook Reviews", "category": "reviews", "metric": "facebook_reviews", "icon": "👍"},
]

# End of Year Bounty Rewards
BOUNTY_REWARDS = [
    {"id": "biggest_job", "bonus": 500, "title": "Biggest Job", "description": "Largest single job revenue", "icon": "🏆"},
    {"id": "most_claims", "bonus": 1000, "title": "Most Claims Filed", "description": "Most insurance claims filed", "icon": "📋"},
    {"id": "best_margin", "bonus": 1000, "title": "Best Profit Margin", "description": "Highest profit margin (min 25 jobs)", "min_jobs": 25, "icon": "📈"},
    {"id": "fastest_closer", "bonus": 2000, "title": "Speed Demon", "description": "Lowest avg time Lead to Complete (min 25 jobs)", "min_jobs": 25, "icon": "⚡"},
]

# Team Competition Configuration
# $20,000 End of Year Bonus Pool - Teams must hit $1.5M to qualify
# Winning team: splits $20K based on individual's % of team revenue
# Losing team: Top salesman gets $5K bonus if they hit $750K minimum
TEAM_BONUS_POOL = 20000
TEAM_QUALIFICATION_THRESHOLD = 1500000  # $1.5 Million to qualify
LOSING_TEAM_TOP_BONUS = 5000  # $5K for losing team's top performer
LOSING_TEAM_TOP_MINIMUM = 750000  # $750K minimum to qualify for losing team bonus
# $20,000 End of Year Bonus Pool
TEAM_BONUS_POOL = 20000

TEAMS = {
    "team1": {
        "name": "Bloods",
        "color": "#EF4444",  # Red
        "icon": "🩸",
        "members": [
            "1e3cf1be-5ea8-43bf-8400-6cc292eff568",  # Trey Shaffer
            "3f6b0cd4-5cbf-445a-8536-a571a234af3e",  # Mason Fortner
            "12d4cdf6-eadc-4e7a-b3dc-8de734c9d917",  # Jake Justice
        ]
    },
    "team2": {
        "name": "Crips",
        "color": "#3B82F6",  # Blue
        "icon": "💎",
        "members": [
            "4612c245-3fa5-4e08-97ca-f1c905db02f2",  # Quentin Griffin
            "373635b1-2b0d-4515-a942-9ddbc198d3f1",  # Micheal Callow
            "dbe58112-c216-4225-a04f-bc36772fcf6d",  # Kyle Arrowsmith
        ]
    }
}


def get_rank_for_revenue(revenue: float) -> Dict:
    """Get the rank info for a given revenue amount"""
    current_rank = COD_RANKS[0]
    for rank in COD_RANKS:
        if revenue >= rank["min_revenue"]:
            current_rank = rank
        else:
            break
    return current_rank


def get_next_rank(revenue: float) -> Optional[Dict]:
    """Get the next rank and progress towards it"""
    for i, rank in enumerate(COD_RANKS):
        if revenue < rank["min_revenue"]:
            return rank
    return None  # Already at max rank (PRESTIGE)


def get_earned_milestones(revenue: float) -> List[Dict]:
    """Get all milestones earned at a revenue level"""
    return [m for m in CASH_MILESTONES if revenue >= m["revenue"]]


def get_next_milestone(revenue: float) -> Optional[Dict]:
    """Get the next milestone to achieve"""
    for milestone in CASH_MILESTONES:
        if revenue < milestone["revenue"]:
            return milestone
    return None


# ==================== API ROUTES ====================

@router.get("/config")
async def get_ranks_config():
    """Get all ranks and milestones configuration"""
    return {
        "ranks": COD_RANKS,
        "milestones": CASH_MILESTONES,
        "races": RACES,
        "bounties": BOUNTY_REWARDS
    }


@router.get("/leaderboard")
async def get_leaderboard():
    """Get the team leaderboard with ranks - visible to everyone"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    current_year = datetime.now(timezone.utc).year
    
    # Get all reps
    reps = await db.reps.find(
        {},
        {"_id": 0, "pin": 0}
    ).to_list(100)
    
    leaderboard = []
    for rep in reps:
        # Get current year revenue from stats or calculate from jobs
        stats = rep.get("stats", {})
        ytd_revenue = stats.get("revenue", 0)
        
        # Get rank info
        rank_info = get_rank_for_revenue(ytd_revenue)
        next_rank = get_next_rank(ytd_revenue)
        
        # Calculate progress to next rank
        progress_percent = 100
        revenue_to_next = 0
        if next_rank:
            current_rank_min = rank_info["min_revenue"]
            next_rank_min = next_rank["min_revenue"]
            range_size = next_rank_min - current_rank_min
            progress_in_range = ytd_revenue - current_rank_min
            progress_percent = min(100, (progress_in_range / range_size) * 100) if range_size > 0 else 100
            revenue_to_next = next_rank_min - ytd_revenue
        
        leaderboard.append({
            "id": rep.get("id"),
            "name": rep.get("name"),
            "avatar": rep.get("avatar"),
            "role": rep.get("role"),
            "ytd_revenue": ytd_revenue,
            "jobs_completed": stats.get("jobs_completed", 0),
            "leads": stats.get("leads", 0),
            "rank": rank_info["rank"],
            "rank_icon": rank_info["icon"],
            "rank_color": rank_info["color"],
            "is_prestige": rank_info.get("prestige", False),
            "next_rank": next_rank["rank"] if next_rank else None,
            "next_rank_revenue": next_rank["min_revenue"] if next_rank else None,
            "progress_to_next": round(progress_percent, 1),
            "revenue_to_next": revenue_to_next
        })
    
    # Sort by revenue (highest first)
    leaderboard.sort(key=lambda x: x["ytd_revenue"], reverse=True)
    
    # Add position
    for i, entry in enumerate(leaderboard):
        entry["position"] = i + 1
    
    return {
        "leaderboard": leaderboard,
        "year": current_year,
        "total_team_revenue": sum(e["ytd_revenue"] for e in leaderboard)
    }


@router.get("/rep/{rep_id}")
async def get_rep_rank_details(rep_id: str):
    """Get detailed rank info for a specific rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "pin": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    stats = rep.get("stats", {})
    ytd_revenue = stats.get("revenue", 0)
    
    # Get rank info
    rank_info = get_rank_for_revenue(ytd_revenue)
    next_rank = get_next_rank(ytd_revenue)
    
    # Get milestones
    earned_milestones = get_earned_milestones(ytd_revenue)
    next_milestone = get_next_milestone(ytd_revenue)
    total_bonus_earned = sum(m["bonus"] for m in earned_milestones)
    
    # Calculate progress
    progress_percent = 100
    revenue_to_next = 0
    if next_rank:
        current_rank_min = rank_info["min_revenue"]
        next_rank_min = next_rank["min_revenue"]
        range_size = next_rank_min - current_rank_min
        progress_in_range = ytd_revenue - current_rank_min
        progress_percent = min(100, (progress_in_range / range_size) * 100) if range_size > 0 else 100
        revenue_to_next = next_rank_min - ytd_revenue
    
    return {
        "rep": {
            "id": rep.get("id"),
            "name": rep.get("name"),
            "avatar": rep.get("avatar"),
            "role": rep.get("role")
        },
        "stats": {
            "ytd_revenue": ytd_revenue,
            "jobs_completed": stats.get("jobs_completed", 0),
            "leads": stats.get("leads", 0),
            "monthly_revenue": stats.get("monthly_revenue", 0)
        },
        "rank": {
            "current": rank_info["rank"],
            "icon": rank_info["icon"],
            "color": rank_info["color"],
            "is_prestige": rank_info.get("prestige", False),
            "next_rank": next_rank["rank"] if next_rank else None,
            "next_rank_min": next_rank["min_revenue"] if next_rank else None,
            "progress_percent": round(progress_percent, 1),
            "revenue_to_next": revenue_to_next
        },
        "milestones": {
            "earned": earned_milestones,
            "next": next_milestone,
            "total_bonus_earned": total_bonus_earned,
            "next_bonus": next_milestone["bonus"] if next_milestone else 0
        },
        "all_ranks": COD_RANKS
    }


@router.get("/milestones/{rep_id}")
async def get_rep_milestones(rep_id: str):
    """Get milestone progress for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "pin": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    stats = rep.get("stats", {})
    ytd_revenue = stats.get("revenue", 0)
    
    # Mark each milestone as earned or not
    milestones_status = []
    for milestone in CASH_MILESTONES:
        earned = ytd_revenue >= milestone["revenue"]
        progress = min(100, (ytd_revenue / milestone["revenue"]) * 100) if milestone["revenue"] > 0 else 100
        milestones_status.append({
            **milestone,
            "earned": earned,
            "progress": round(progress, 1)
        })
    
    return {
        "rep_id": rep_id,
        "ytd_revenue": ytd_revenue,
        "milestones": milestones_status,
        "total_earned": sum(m["bonus"] for m in CASH_MILESTONES if ytd_revenue >= m["revenue"])
    }


@router.post("/update-revenue/{rep_id}")
async def update_rep_revenue(rep_id: str, revenue: float):
    """Update a rep's YTD revenue (admin function)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    result = await db.reps.update_one(
        {"id": rep_id},
        {"$set": {"stats.revenue": revenue, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    return {"success": True, "message": f"Revenue updated to ${revenue:,.2f}"}



# ==================== TEAM COMPETITION ====================

@router.get("/teams")
async def get_team_competition():
    """Get team competition standings for the $20K end-of-year bonus"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    current_year = datetime.now(timezone.utc).year
    
    # Get all reps
    all_reps = await db.reps.find({}, {"_id": 0, "pin": 0}).to_list(100)
    reps_by_id = {r["id"]: r for r in all_reps}
    
    team_results = []
    
    for team_id, team_config in TEAMS.items():
        team_members = []
        team_total_revenue = 0
        team_total_jobs = 0
        
        for member_id in team_config["members"]:
            rep = reps_by_id.get(member_id)
            if rep:
                stats = rep.get("stats", {})
                revenue = stats.get("revenue", 0)
                jobs = stats.get("jobs_completed", 0)
                rank_info = get_rank_for_revenue(revenue)
                
                team_members.append({
                    "id": rep.get("id"),
                    "name": rep.get("name"),
                    "avatar": rep.get("avatar"),
                    "revenue": revenue,
                    "jobs_completed": jobs,
                    "rank": rank_info["rank"],
                    "rank_icon": rank_info["icon"],
                    "rank_color": rank_info["color"],
                    "projected_bonus": 0  # Will be calculated below
                })
                team_total_revenue += revenue
                team_total_jobs += jobs
        
        # Sort members by revenue (highest first)
        team_members.sort(key=lambda x: x["revenue"], reverse=True)
        
        team_results.append({
            "team_id": team_id,
            "name": team_config["name"],
            "color": team_config["color"],
            "icon": team_config["icon"],
            "members": team_members,
            "total_revenue": team_total_revenue,
            "total_jobs": team_total_jobs,
            "member_count": len(team_members)
        })
    
    # Sort teams by total revenue (winning team first)
    team_results.sort(key=lambda x: x["total_revenue"], reverse=True)
    
    # Calculate bonus split
    total_all_teams_revenue = sum(t["total_revenue"] for t in team_results)
    
    for i, team in enumerate(team_results):
        team["position"] = i + 1
        team["is_winning"] = i == 0
        
        # Check if team qualifies (must hit $1.5M)
        team["is_qualified"] = team["total_revenue"] >= TEAM_QUALIFICATION_THRESHOLD
        team["qualification_threshold"] = TEAM_QUALIFICATION_THRESHOLD
        team["revenue_to_qualify"] = max(0, TEAM_QUALIFICATION_THRESHOLD - team["total_revenue"])
        team["qualification_progress"] = min(100, (team["total_revenue"] / TEAM_QUALIFICATION_THRESHOLD) * 100)
        
        if total_all_teams_revenue > 0:
            team["revenue_percentage"] = round((team["total_revenue"] / total_all_teams_revenue) * 100, 1)
        else:
            team["revenue_percentage"] = 50.0
        
        # Calculate individual bonuses based on new rules
        if team["is_winning"] and team["is_qualified"]:
            # WINNING TEAM: Each member gets % of $20K based on their % of team revenue
            team["projected_bonus"] = TEAM_BONUS_POOL
            team["bonus_type"] = "weighted_individual"
            
            for member in team["members"]:
                if team["total_revenue"] > 0:
                    member_pct = member["revenue"] / team["total_revenue"]
                    member["revenue_percentage"] = round(member_pct * 100, 1)
                    member["projected_bonus"] = round(member_pct * TEAM_BONUS_POOL, 2)
                else:
                    member["revenue_percentage"] = 0
                    member["projected_bonus"] = 0
        
        elif not team["is_winning"]:
            # LOSING TEAM: Only top performer gets $5K if they hit $750K minimum
            team["bonus_type"] = "top_performer_only"
            team["losing_team_bonus"] = LOSING_TEAM_TOP_BONUS
            team["losing_team_minimum"] = LOSING_TEAM_TOP_MINIMUM
            
            if team["members"]:
                top_member = team["members"][0]  # Already sorted by revenue
                top_member["is_top_performer"] = True
                
                if top_member["revenue"] >= LOSING_TEAM_TOP_MINIMUM:
                    top_member["projected_bonus"] = LOSING_TEAM_TOP_BONUS
                    top_member["qualifies_for_bonus"] = True
                    team["projected_bonus"] = LOSING_TEAM_TOP_BONUS
                else:
                    top_member["projected_bonus"] = 0
                    top_member["qualifies_for_bonus"] = False
                    top_member["revenue_to_qualify"] = LOSING_TEAM_TOP_MINIMUM - top_member["revenue"]
                    team["projected_bonus"] = 0
                
                # Other members on losing team get nothing
                for member in team["members"][1:]:
                    member["projected_bonus"] = 0
                    member["revenue_percentage"] = round((member["revenue"] / team["total_revenue"]) * 100, 1) if team["total_revenue"] > 0 else 0
        else:
            # Not qualified winning team
            team["projected_bonus"] = 0
            team["bonus_type"] = "not_qualified"
            for member in team["members"]:
                member["projected_bonus"] = 0
                member["revenue_percentage"] = round((member["revenue"] / team["total_revenue"]) * 100, 1) if team["total_revenue"] > 0 else 0
    
    # Calculate lead
    if len(team_results) >= 2:
        lead_amount = team_results[0]["total_revenue"] - team_results[1]["total_revenue"]
    else:
        lead_amount = 0
    
    return {
        "year": current_year,
        "bonus_pool": TEAM_BONUS_POOL,
        "qualification_threshold": TEAM_QUALIFICATION_THRESHOLD,
        "losing_team_bonus": LOSING_TEAM_TOP_BONUS,
        "losing_team_minimum": LOSING_TEAM_TOP_MINIMUM,
        "teams": team_results,
        "total_revenue": total_all_teams_revenue,
        "lead_amount": lead_amount,
        "days_remaining": (datetime(current_year, 12, 31) - datetime.now()).days
    }


@router.get("/teams/config")
async def get_teams_config():
    """Get team configuration"""
    return {
        "teams": TEAMS,
        "bonus_pool": TEAM_BONUS_POOL
    }


@router.get("/teams/points")
async def get_team_competition_points():
    """Get team competition standings using points-based system (Turf War)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    from routes.turf_war_points import get_team_turf_war_standings, POINTS_CONFIG
    
    current_year = datetime.now(timezone.utc).year
    
    team_results = await get_team_turf_war_standings(db, TEAMS)
    
    # Calculate total points for lead calculation
    total_all_points = sum(t["total_points"] for t in team_results)
    
    # Calculate lead
    lead_points = 0
    if len(team_results) >= 2:
        lead_points = team_results[0]["total_points"] - team_results[1]["total_points"]
    
    return {
        "year": current_year,
        "bonus_pool": TEAM_BONUS_POOL,
        "qualification_threshold": POINTS_CONFIG["qualification_threshold"],
        "losing_team_bonus": LOSING_TEAM_TOP_BONUS,
        "losing_team_minimum_points": 750000,
        "teams": team_results,
        "total_points": total_all_points,
        "lead_points": lead_points,
        "days_remaining": (datetime(current_year, 12, 31) - datetime.now()).days,
        "points_config": POINTS_CONFIG
    }


@router.get("/teams/points/{rep_id}")
async def get_rep_turf_war_points(rep_id: str):
    """Get detailed points breakdown for a specific rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    from routes.turf_war_points import calculate_rep_turf_war_points, POINTS_CONFIG
    
    points_data = await calculate_rep_turf_war_points(db, rep_id)
    
    return {
        "rep_id": rep_id,
        **points_data
    }


# ==================== RACES ====================

@router.get("/races")
async def get_races_status():
    """Get race status - who's winning each race"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get race winners from database (if any have been claimed)
    race_winners_doc = await db.race_winners.find_one({"year": datetime.now(timezone.utc).year})
    race_winners = race_winners_doc.get("winners", {}) if race_winners_doc else {}
    
    # Get all reps and their stats
    all_reps = await db.reps.find({}, {"_id": 0, "pin": 0}).to_list(100)
    
    races_status = []
    for race in RACES:
        race_id = race["id"]
        winner = race_winners.get(race_id)
        
        # Determine metric type and threshold
        category = race.get("category", "jobs")
        metric = race.get("metric", "retail_jobs")
        threshold = race.get("jobs_required") or race.get("reviews_required", 0)
        
        # Find current leader if no winner yet
        leader = None
        leader_count = 0
        
        for rep in all_reps:
            stats = rep.get("stats", {})
            
            # Get appropriate count based on race category
            if category == "jobs":
                count = stats.get("jobs_completed", 0)
            elif category == "reviews":
                if metric == "google_reviews":
                    count = stats.get("google_reviews", 0)
                elif metric == "facebook_reviews":
                    count = stats.get("facebook_reviews", 0)
                else:
                    count = 0
            else:
                count = 0
            
            if count > leader_count:
                leader_count = count
                leader = {
                    "id": rep.get("id"),
                    "name": rep.get("name"),
                    "count": count,
                    "metric": metric
                }
        
        # Check if race should be auto-won
        if not winner and leader and leader_count >= threshold:
            # First person to hit the target wins
            winner = leader
            # Save winner to database
            await db.race_winners.update_one(
                {"year": datetime.now(timezone.utc).year},
                {"$set": {f"winners.{race_id}": winner}},
                upsert=True
            )
        
        races_status.append({
            **race,
            "winner": winner,
            "is_claimed": winner is not None,
            "current_leader": leader if not winner else None,
            "leader_progress": min(100, (leader_count / threshold) * 100) if leader and not winner and threshold > 0 else None,
            "threshold": threshold
        })
    
    return {"races": races_status}


@router.get("/bounties")
async def get_bounties_status():
    """Get end of year bounty status - current leaders for each bounty"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    all_reps = await db.reps.find({}, {"_id": 0, "pin": 0}).to_list(100)
    
    # Get all jobs to calculate bounty leaders
    all_jobs = await db.contacts.find(
        {"pipeline_stage": {"$in": ["completed", "Completed"]}},
        {"_id": 0}
    ).to_list(1000)
    
    bounties_status = []
    
    for bounty in BOUNTY_REWARDS:
        leader = None
        leader_value = 0
        
        if bounty["id"] == "biggest_job":
            # Find biggest single job
            for job in all_jobs:
                job_value = job.get("job_value", 0) or job.get("proposal_total", 0) or 0
                if job_value > leader_value:
                    leader_value = job_value
                    rep_id = job.get("assigned_rep_id") or job.get("rep_id")
                    rep = next((r for r in all_reps if r.get("id") == rep_id), None)
                    if rep:
                        leader = {
                            "id": rep.get("id"),
                            "name": rep.get("name"),
                            "value": job_value,
                            "display": f"${job_value:,.0f}"
                        }
        
        elif bounty["id"] == "most_claims":
            # Count claims per rep
            claims_by_rep = {}
            for job in all_jobs:
                if job.get("has_insurance_claim") or job.get("claim_number"):
                    rep_id = job.get("assigned_rep_id") or job.get("rep_id")
                    if rep_id:
                        claims_by_rep[rep_id] = claims_by_rep.get(rep_id, 0) + 1
            
            for rep_id, claims in claims_by_rep.items():
                if claims > leader_value:
                    leader_value = claims
                    rep = next((r for r in all_reps if r.get("id") == rep_id), None)
                    if rep:
                        leader = {
                            "id": rep.get("id"),
                            "name": rep.get("name"),
                            "value": claims,
                            "display": f"{claims} claims"
                        }
        
        elif bounty["id"] == "best_margin":
            # Calculate profit margin per rep (only those with 25+ jobs)
            for rep in all_reps:
                jobs_count = rep.get("stats", {}).get("jobs_completed", 0)
                if jobs_count >= bounty.get("min_jobs", 25):
                    # Use a mock margin calculation (would need real cost data)
                    margin = rep.get("stats", {}).get("profit_margin", 0)
                    if margin > leader_value:
                        leader_value = margin
                        leader = {
                            "id": rep.get("id"),
                            "name": rep.get("name"),
                            "value": margin,
                            "display": f"{margin:.1f}%"
                        }
        
        elif bounty["id"] == "fastest_closer":
            # Calculate average time from lead to complete (only those with 25+ jobs)
            # Lower is better for this one
            leader_value = float('inf')  # Start with infinity since lower is better
            for rep in all_reps:
                jobs_count = rep.get("stats", {}).get("jobs_completed", 0)
                if jobs_count >= bounty.get("min_jobs", 25):
                    avg_days = rep.get("stats", {}).get("avg_close_time", 0)
                    if avg_days > 0 and avg_days < leader_value:
                        leader_value = avg_days
                        leader = {
                            "id": rep.get("id"),
                            "name": rep.get("name"),
                            "value": avg_days,
                            "display": f"{avg_days:.1f} days avg"
                        }
            # Reset leader_value for display if no one qualified
            if leader_value == float('inf'):
                leader_value = 0
        
        bounties_status.append({
            **bounty,
            "current_leader": leader,
            "leader_value": leader_value
        })
    
    return {
        "bounties": bounties_status,
        "note": "Final winners determined December 31st"
    }
