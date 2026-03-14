"""Turf War Points-Based Competition System
New points calculation:
- Revenue: 1 point per $1
- Jobs over 45% margin: 1.25x points
- Referral jobs: 1.25x points
- Yard sign photos: 250 points each
- No yard sign photo: -500 points penalty
- Closing within 48 hours of lead creation: 2x points
- COC not sent next day after install: -500 points
- Not contacting lead within 1 hour of carousel assignment: -100 points
- Qualification threshold: 2,000,000 points
"""
from datetime import datetime, timezone, timedelta
from typing import Dict, List, Optional
import logging

logger = logging.getLogger(__name__)

# Points Configuration
POINTS_CONFIG = {
    "revenue_multiplier": 1,  # 1 point per $1 revenue
    "high_margin_multiplier": 1.25,  # Jobs over 45% margin
    "high_margin_threshold": 0.45,  # 45%
    "referral_multiplier": 1.25,  # Referral jobs
    "yard_sign_points": 500,  # Per yard sign photo
    "no_yard_sign_after_checkin_penalty": -2000,  # No yard sign photo after check-in
    "fast_close_multiplier": 2.0,  # Closing within 48 hours
    "fast_close_hours": 48,
    "coc_penalty": -2000,  # COC not sent next day after install
    "slow_contact_penalty": -2000,  # Not contacting within 1 hour (during business hours)
    "qualification_threshold": 2000000,  # 2 Million points to qualify
    "five_star_review_points": 500,  # 5-star review bonus
    "inspection_report_sent_points": 500,  # Inspection report sent bonus
    "contact_hours_start": 7.5,  # 7:30 AM ET
    "contact_hours_end": 20,  # 8:00 PM ET
}

# Bonus pool remains the same
TEAM_BONUS_POOL = 20000
LOSING_TEAM_TOP_BONUS = 5000
LOSING_TEAM_TOP_MINIMUM_POINTS = 750000  # 750K points minimum


async def calculate_rep_turf_war_points(db, rep_id: str, start_date: str = None, end_date: str = None) -> Dict:
    """Calculate total Turf War points for a rep"""
    if db is None:
        return {"points": 0, "breakdown": {}}
    
    # Default to current year
    now = datetime.now(timezone.utc)
    if not start_date:
        start_date = f"{now.year}-01-01"
    if not end_date:
        end_date = now.isoformat()
    
    points_breakdown = {
        "base_revenue_points": 0,
        "high_margin_bonus": 0,
        "referral_bonus": 0,
        "yard_sign_points": 0,
        "no_yard_sign_penalties": 0,
        "fast_close_bonus": 0,
        "checkin_points": 0,
        "coc_penalties": 0,
        "slow_contact_penalties": 0,
        "five_star_review_points": 0,
        "inspection_report_sent_points": 0,
        "total_bonuses": 0,
        "total_penalties": 0
    }
    
    # Get all signed/completed jobs for this rep in the period
    jobs = await db.contacts.find({
        "$and": [
            {"$or": [
                {"rep_id": rep_id},
                {"assigned_rep_id": rep_id}
            ]},
            {"pipeline_stage": {"$in": ["Signed", "signed", "In Progress", "Completed", "completed", "Project Closed"]}},
            {"$or": [
                {"signed_at": {"$gte": start_date, "$lte": end_date}},
                {"date_updated": {"$gte": start_date, "$lte": end_date}}
            ]}
        ]
    }, {"_id": 0}).to_list(500)
    
    # Also get from proposals
    proposals = await db.proposals.find({
        "rep_id": rep_id,
        "status": {"$in": ["signed", "paid"]},
        "signed_at": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).to_list(500)
    
    # Calculate points for each job
    for job in jobs:
        job_value = job.get("job_value", 0) or job.get("proposal_total", 0) or 0
        if job_value <= 0:
            continue
        
        # Base revenue points
        base_points = job_value * POINTS_CONFIG["revenue_multiplier"]
        points_breakdown["base_revenue_points"] += base_points
        
        # Check for high margin (45%+)
        pm_data = await db.pm_jobs.find_one({"job_id": job.get("id")}, {"_id": 0})
        if pm_data:
            material_cost = pm_data.get("actual_material_cost", 0) or 0
            labor_cost = pm_data.get("actual_labor_cost", 0) or 0
            total_cost = material_cost + labor_cost
            if total_cost > 0 and job_value > 0:
                margin = (job_value - total_cost) / job_value
                if margin >= POINTS_CONFIG["high_margin_threshold"]:
                    bonus = base_points * (POINTS_CONFIG["high_margin_multiplier"] - 1)
                    points_breakdown["high_margin_bonus"] += bonus
        
        # Check for referral
        lead_source = job.get("lead_source", "").lower()
        if "referral" in lead_source or "referred" in lead_source:
            bonus = base_points * (POINTS_CONFIG["referral_multiplier"] - 1)
            points_breakdown["referral_bonus"] += bonus
        
        # Check for fast close (within 48 hours)
        created_at = job.get("date_created") or job.get("created_at")
        signed_at = job.get("signed_at") or job.get("date_updated")
        if created_at and signed_at:
            try:
                created = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
                signed = datetime.fromisoformat(signed_at.replace('Z', '+00:00'))
                hours_to_close = (signed - created).total_seconds() / 3600
                if hours_to_close <= POINTS_CONFIG["fast_close_hours"]:
                    # Double the base points for fast close
                    bonus = base_points * (POINTS_CONFIG["fast_close_multiplier"] - 1)
                    points_breakdown["fast_close_bonus"] += bonus
            except Exception as e:
                logger.warning(f"Error calculating close time: {e}")
    
    # Add proposal revenue
    for proposal in proposals:
        price = proposal.get("total_price", 0) or 0
        if price > 0:
            base_points = price * POINTS_CONFIG["revenue_multiplier"]
            points_breakdown["base_revenue_points"] += base_points
    
    # Calculate yard sign points and penalties
    yard_signs = await db.yard_sign_photos.count_documents({
        "rep_id": rep_id,
        "created_at": {"$gte": start_date, "$lte": end_date}
    })
    points_breakdown["yard_sign_points"] = yard_signs * POINTS_CONFIG["yard_sign_points"]
    
    # Calculate no yard sign penalties for completed jobs without yard sign photos
    no_yard_sign_penalties = await calculate_no_yard_sign_penalties(db, rep_id, start_date, end_date)
    points_breakdown["no_yard_sign_penalties"] = no_yard_sign_penalties
    
    # Calculate check-in points (early = +500, late = -1000)
    checkin_points = await calculate_checkin_points(db, rep_id, start_date, end_date)
    points_breakdown["checkin_points"] = checkin_points
    
    # Calculate COC penalties (COC not sent within 24 hours after install)
    coc_penalties = await calculate_coc_penalties(db, rep_id, start_date, end_date)
    points_breakdown["coc_penalties"] = coc_penalties
    
    # Calculate slow contact penalties (respects 7:30 AM - 8 PM ET contact hours)
    slow_contact_penalties = await calculate_slow_contact_penalties(db, rep_id, start_date, end_date)
    points_breakdown["slow_contact_penalties"] = slow_contact_penalties
    
    # Calculate 5-star review points (500 points each)
    five_star_reviews = await db.turf_war_bonuses.count_documents({
        "rep_id": rep_id,
        "bonus_type": "five_star_review",
        "created_at": {"$gte": start_date, "$lte": end_date}
    })
    points_breakdown["five_star_review_points"] = five_star_reviews * POINTS_CONFIG["five_star_review_points"]
    
    # Calculate inspection report sent points (500 points each)
    inspection_reports = await db.turf_war_bonuses.count_documents({
        "rep_id": rep_id,
        "bonus_type": "inspection_report_sent",
        "created_at": {"$gte": start_date, "$lte": end_date}
    })
    points_breakdown["inspection_report_sent_points"] = inspection_reports * POINTS_CONFIG["inspection_report_sent_points"]
    
    # Calculate totals
    points_breakdown["total_bonuses"] = (
        points_breakdown["high_margin_bonus"] +
        points_breakdown["referral_bonus"] +
        points_breakdown["yard_sign_points"] +
        points_breakdown["fast_close_bonus"] +
        points_breakdown["five_star_review_points"] +
        points_breakdown["inspection_report_sent_points"] +
        (points_breakdown["checkin_points"] if points_breakdown["checkin_points"] > 0 else 0)
    )
    
    points_breakdown["total_penalties"] = (
        points_breakdown["coc_penalties"] +
        points_breakdown["slow_contact_penalties"] +
        points_breakdown["no_yard_sign_penalties"] +
        (points_breakdown["checkin_points"] if points_breakdown["checkin_points"] < 0 else 0)
    )
    
    total_points = (
        points_breakdown["base_revenue_points"] +
        points_breakdown["total_bonuses"] +
        points_breakdown["total_penalties"]  # Penalties are negative
    )
    
    return {
        "points": round(total_points),
        "breakdown": points_breakdown,
        "config": POINTS_CONFIG
    }


async def calculate_coc_penalties(db, rep_id: str, start_date: str, end_date: str) -> int:
    """Calculate COC penalty points for COCs not sent within 24 hours of install"""
    if db is None:
        return 0
    
    penalties = 0
    
    # Get all completed jobs that should have COC sent
    pm_jobs = await db.pm_jobs.find({
        "tasks.install_complete.completed": True,
        "tasks.install_complete.completed_at": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).to_list(500)
    
    for pm_job in pm_jobs:
        # Get the contact to check if this rep's job
        job_id = pm_job.get("job_id")
        contact = await db.contacts.find_one({"id": job_id}, {"_id": 0, "rep_id": 1, "assigned_rep_id": 1})
        
        if not contact:
            continue
        
        contact_rep_id = contact.get("rep_id") or contact.get("assigned_rep_id")
        if contact_rep_id != rep_id:
            continue
        
        install_complete_at = pm_job.get("tasks", {}).get("install_complete", {}).get("completed_at")
        coc_sent_at = pm_job.get("coc_data", {}).get("sent_at")
        
        if install_complete_at:
            try:
                install_time = datetime.fromisoformat(install_complete_at.replace('Z', '+00:00'))
                deadline = install_time + timedelta(hours=24)
                now = datetime.now(timezone.utc)
                
                # Check if COC was sent late or not at all
                if coc_sent_at:
                    sent_time = datetime.fromisoformat(coc_sent_at.replace('Z', '+00:00'))
                    if sent_time > deadline:
                        penalties += POINTS_CONFIG["coc_penalty"]
                elif now > deadline:
                    # COC not sent and deadline passed
                    penalties += POINTS_CONFIG["coc_penalty"]
            except Exception as e:
                logger.warning(f"Error calculating COC penalty: {e}")
    
    return penalties


async def calculate_slow_contact_penalties(db, rep_id: str, start_date: str, end_date: str) -> int:
    """Calculate penalty points for not contacting leads within 1 hour of carousel assignment.
    Only applies during business hours (7:30 AM - 8:00 PM ET).
    """
    if db is None:
        return 0
    
    import pytz
    eastern = pytz.timezone('America/New_York')
    
    penalties = 0
    
    # Get lead assignments for this rep from the carousel
    lead_assignments = await db.lead_assignments.find({
        "assigned_to_id": rep_id,
        "assigned_at": {"$gte": datetime.fromisoformat(start_date.replace('Z', '+00:00')), 
                        "$lte": datetime.fromisoformat(end_date.replace('Z', '+00:00'))}
    }, {"_id": 0}).to_list(500)
    
    def is_within_contact_hours(dt):
        """Check if datetime is within contact hours (7:30 AM - 8:00 PM ET)"""
        try:
            et_time = dt.astimezone(eastern)
            hour_decimal = et_time.hour + et_time.minute / 60.0
            return POINTS_CONFIG["contact_hours_start"] <= hour_decimal <= POINTS_CONFIG["contact_hours_end"]
        except:
            return True  # Default to within hours if timezone conversion fails
    
    def get_next_contact_window_start(dt):
        """Get the start of the next contact window (7:30 AM ET)"""
        et_time = dt.astimezone(eastern)
        next_day = et_time.date() + timedelta(days=1)
        start_hour = int(POINTS_CONFIG["contact_hours_start"])
        start_minute = int((POINTS_CONFIG["contact_hours_start"] % 1) * 60)
        return eastern.localize(datetime(next_day.year, next_day.month, next_day.day, start_hour, start_minute))
    
    for assignment in lead_assignments:
        assigned_at = assignment.get("assigned_at")
        first_contact_at = assignment.get("first_contact_at")
        
        if assigned_at:
            try:
                # Handle both datetime objects and strings
                if isinstance(assigned_at, str):
                    assign_time = datetime.fromisoformat(assigned_at.replace('Z', '+00:00'))
                else:
                    assign_time = assigned_at if assigned_at.tzinfo else assigned_at.replace(tzinfo=timezone.utc)
                
                # Calculate deadline based on contact hours
                if is_within_contact_hours(assign_time):
                    # Lead assigned during business hours - 1 hour deadline
                    deadline = assign_time + timedelta(hours=1)
                    # If deadline extends past 8 PM, extend to next day 8:30 AM
                    if not is_within_contact_hours(deadline):
                        deadline = get_next_contact_window_start(assign_time) + timedelta(hours=1)
                else:
                    # Lead assigned outside business hours - deadline is 1 hour after next 7:30 AM
                    deadline = get_next_contact_window_start(assign_time) + timedelta(hours=1)
                
                if first_contact_at:
                    # Handle both datetime objects and strings
                    if isinstance(first_contact_at, str):
                        contact_time = datetime.fromisoformat(first_contact_at.replace('Z', '+00:00'))
                    else:
                        contact_time = first_contact_at if first_contact_at.tzinfo else first_contact_at.replace(tzinfo=timezone.utc)
                    
                    if contact_time > deadline:
                        penalties += POINTS_CONFIG["slow_contact_penalty"]
                else:
                    # Never contacted - check if deadline has passed
                    if datetime.now(timezone.utc) > deadline:
                        penalties += POINTS_CONFIG["slow_contact_penalty"]
            except Exception as e:
                logger.warning(f"Error calculating contact penalty: {e}")
    
    return penalties



async def calculate_no_yard_sign_penalties(db, rep_id: str, start_date: str, end_date: str) -> int:
    """Calculate penalty points for check-ins without yard sign photos uploaded after"""
    if db is None:
        return 0
    
    penalties = 0
    
    # Get all check-ins for this rep in the period
    checkins = await db.job_checkins.find({
        "rep_id": rep_id,
        "checked_in_at": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0, "contact_id": 1, "photo_id": 1, "checked_in_at": 1}).to_list(500)
    
    # For each check-in, verify there's an associated yard sign photo
    for checkin in checkins:
        # Check-ins that already include a photo (from the check-in process) are fine
        if checkin.get("photo_id"):
            continue
            
        contact_id = checkin.get("contact_id")
        if not contact_id:
            continue
        
        # Check if there's a yard sign photo for this job uploaded after check-in
        yard_sign = await db.yard_sign_photos.find_one({
            "contact_id": contact_id,
            "rep_id": rep_id
        })
        
        # Also check in photos collection with yard_sign category
        yard_sign_photo = await db.photos.find_one({
            "contact_id": contact_id,
            "category": "yard_sign"
        })
        
        if not yard_sign and not yard_sign_photo:
            penalties += POINTS_CONFIG["no_yard_sign_after_checkin_penalty"]
    
    return penalties



async def calculate_checkin_points(db, rep_id: str, start_date: str, end_date: str) -> int:
    """Calculate check-in points (early = +500, late = -2000)"""
    if db is None:
        return 0
    
    # Check-in points configuration
    EARLY_CHECKIN_BONUS = 500
    LATE_CHECKIN_PENALTY = -2000
    
    total_points = 0
    
    # Get all check-ins for this rep in the period
    checkins = await db.job_checkins.find({
        "rep_id": rep_id,
        "checked_in_at": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).to_list(1000)
    
    for checkin in checkins:
        if checkin.get("is_early"):
            total_points += EARLY_CHECKIN_BONUS
        else:
            total_points += LATE_CHECKIN_PENALTY
    
    return total_points


async def get_team_turf_war_standings(db, teams: Dict) -> List[Dict]:
    """Get team standings with new points-based system"""
    if db is None:
        return []
    
    # Get all reps
    all_reps = await db.reps.find({}, {"_id": 0, "pin": 0}).to_list(100)
    reps_by_id = {r["id"]: r for r in all_reps}
    
    team_results = []
    
    for team_id, team_config in teams.items():
        team_members = []
        team_total_points = 0
        team_total_revenue = 0
        
        for member_id in team_config["members"]:
            rep = reps_by_id.get(member_id)
            if rep:
                # Calculate points for this rep
                points_data = await calculate_rep_turf_war_points(db, member_id)
                points = points_data["points"]
                breakdown = points_data["breakdown"]
                
                # Also get raw revenue for display
                stats = rep.get("stats", {})
                revenue = stats.get("revenue", 0)
                
                team_members.append({
                    "id": rep.get("id"),
                    "name": rep.get("name"),
                    "avatar": rep.get("avatar"),
                    "points": points,
                    "points_breakdown": breakdown,
                    "revenue": revenue,
                    "projected_bonus": 0
                })
                
                team_total_points += points
                team_total_revenue += revenue
        
        # Sort by points (highest first)
        team_members.sort(key=lambda x: x["points"], reverse=True)
        
        team_results.append({
            "team_id": team_id,
            "name": team_config["name"],
            "color": team_config["color"],
            "icon": team_config["icon"],
            "members": team_members,
            "total_points": team_total_points,
            "total_revenue": team_total_revenue,
            "member_count": len(team_members)
        })
    
    # Sort teams by points
    team_results.sort(key=lambda x: x["total_points"], reverse=True)
    
    # Calculate percentages and bonuses
    total_all_points = sum(t["total_points"] for t in team_results)
    
    for i, team in enumerate(team_results):
        team["position"] = i + 1
        team["is_winning"] = i == 0
        
        # Check qualification (2M points)
        team["is_qualified"] = team["total_points"] >= POINTS_CONFIG["qualification_threshold"]
        team["qualification_threshold"] = POINTS_CONFIG["qualification_threshold"]
        team["points_to_qualify"] = max(0, POINTS_CONFIG["qualification_threshold"] - team["total_points"])
        team["qualification_progress"] = min(100, (team["total_points"] / POINTS_CONFIG["qualification_threshold"]) * 100)
        
        if total_all_points > 0:
            team["points_percentage"] = round((team["total_points"] / total_all_points) * 100, 1)
        else:
            team["points_percentage"] = 50.0
        
        # Calculate bonuses
        if team["is_winning"] and team["is_qualified"]:
            team["projected_bonus"] = TEAM_BONUS_POOL
            team["bonus_type"] = "weighted_individual"
            
            for member in team["members"]:
                if team["total_points"] > 0:
                    member_pct = member["points"] / team["total_points"]
                    member["points_percentage"] = round(member_pct * 100, 1)
                    member["projected_bonus"] = round(member_pct * TEAM_BONUS_POOL, 2)
                else:
                    member["points_percentage"] = 0
                    member["projected_bonus"] = 0
        
        elif not team["is_winning"]:
            team["bonus_type"] = "top_performer_only"
            team["losing_team_bonus"] = LOSING_TEAM_TOP_BONUS
            team["losing_team_minimum_points"] = LOSING_TEAM_TOP_MINIMUM_POINTS
            
            if team["members"]:
                top_member = team["members"][0]
                top_member["is_top_performer"] = True
                
                if top_member["points"] >= LOSING_TEAM_TOP_MINIMUM_POINTS:
                    top_member["projected_bonus"] = LOSING_TEAM_TOP_BONUS
                    top_member["qualifies_for_bonus"] = True
                    team["projected_bonus"] = LOSING_TEAM_TOP_BONUS
                else:
                    top_member["projected_bonus"] = 0
                    top_member["qualifies_for_bonus"] = False
                    top_member["points_to_qualify"] = LOSING_TEAM_TOP_MINIMUM_POINTS - top_member["points"]
                    team["projected_bonus"] = 0
    
    return team_results
