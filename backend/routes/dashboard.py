"""Dashboard data aggregation and profitability routes"""
from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
import logging
import os

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

db = None

def set_db(database):
    global db
    db = database


@router.get("/data/{rep_id}")
async def get_dashboard_data(rep_id: str):
    """Get comprehensive dashboard data for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today - timedelta(days=today.weekday())
    two_days_ago = today - timedelta(days=2)
    
    # Get rep info
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "pin": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    # Get today's mission log
    today_str = today.strftime("%Y-%m-%d")
    mission_log = await db.mission_logs.find_one({
        "rep_id": rep_id,
        "date": today_str
    }, {"_id": 0})
    
    # Get weekly mission logs for weekly goals
    week_start_str = week_start.strftime("%Y-%m-%d")
    weekly_logs = await db.mission_logs.find({
        "rep_id": rep_id,
        "date": {"$gte": week_start_str}
    }, {"_id": 0}).to_list(7)
    
    # Aggregate weekly goals
    weekly_totals = {
        "self_gen_leads": 0,
        "close_replacement": 0,
        "knock_doors": 0,
        "social_posts": 0
    }
    for log in weekly_logs:
        wg = log.get("weekly_goals", {})
        for key in weekly_totals:
            weekly_totals[key] += wg.get(key, {}).get("current", 0)
    
    # Get top 5 leaderboard
    all_reps = await db.reps.find({}, {"_id": 0, "pin": 0}).to_list(100)
    leaderboard = sorted(
        [r for r in all_reps if r.get("role") != "admin"],
        key=lambda x: x.get("stats", {}).get("revenue", 0),
        reverse=True
    )[:5]
    
    # Get suggested tasks
    suggested_tasks = await get_suggested_tasks(rep_id, rep, two_days_ago)
    
    # Get my performance snapshot
    stats = rep.get("stats", {})
    performance = {
        "revenue": stats.get("revenue", 0),
        "jobs_completed": stats.get("jobs_completed", 0),
        "leads": stats.get("leads", 0),
        "close_rate": calculate_close_rate(stats),
        "avg_job_value": calculate_avg_job_value(stats),
        "monthly_revenue": stats.get("monthly_revenue", 0)
    }
    
    # Get upcoming appointments (next 7 days)
    upcoming_appointments = await db.contacts.find({
        "$or": [
            {"assigned_rep_id": rep_id},
            {"rep_id": rep_id}
        ],
        "scheduled_date": {
            "$gte": today.isoformat(),
            "$lte": (today + timedelta(days=7)).isoformat()
        }
    }, {"_id": 0, "id": 1, "name": 1, "address": 1, "scheduled_date": 1, "pipeline_stage": 1}).sort("scheduled_date", 1).to_list(10)
    
    # Get Lead Carousel position
    lead_carousel = await get_lead_carousel_snapshot(rep_id)
    
    # Get top QuickQuote
    top_quickquote = await get_top_quickquote(rep_id)
    
    # Get Turf War snapshot
    turf_war = await get_turf_war_snapshot(rep_id)
    
    # Check if rep is on time off
    time_off_status = await get_time_off_status(rep_id, today.isoformat())
    
    return {
        "rep": {
            "id": rep.get("id"),
            "name": rep.get("name"),
            "role": rep.get("role")
        },
        "daily_mission": {
            "log": mission_log,
            "completed_count": sum(1 for g in (mission_log or {}).get("daily_goals", {}).values() if g.get("completed")),
            "total_count": 4,  # Update if more daily goals added
            "scratched": time_off_status.get("on_leave", False)  # Daily goals scratched if on leave
        },
        "time_off": time_off_status,
        "weekly_goals": weekly_totals,
        "leaderboard": [
            {
                "id": r.get("id"),
                "name": r.get("name"),
                "revenue": r.get("stats", {}).get("revenue", 0),
                "jobs": r.get("stats", {}).get("jobs_completed", 0),
                "position": i + 1
            }
            for i, r in enumerate(leaderboard)
        ],
        "suggested_tasks": suggested_tasks,
        "performance": performance,
        "upcoming_appointments": upcoming_appointments,
        "lead_carousel": lead_carousel,
        "top_quickquote": top_quickquote,
        "turf_war": turf_war
    }


async def get_lead_carousel_snapshot(rep_id: str) -> Dict[str, Any]:
    """Get lead carousel position for a rep"""
    try:
        # Get all reps sorted by lead carousel position
        all_reps = await db.reps.find({"role": {"$ne": "admin"}}, {"_id": 0, "id": 1, "name": 1, "carousel_position": 1, "last_lead_at": 1}).to_list(100)
        
        # Sort by carousel position (lower = higher priority)
        sorted_reps = sorted(all_reps, key=lambda x: x.get("carousel_position", 999))
        
        # Find current rep position
        position = 1
        for i, r in enumerate(sorted_reps):
            if r.get("id") == rep_id:
                position = i + 1
                break
        
        # Get next lead info
        next_lead_contact = await db.contacts.find_one(
            {"pipeline_stage": "New", "assigned_rep_id": None},
            {"_id": 0, "id": 1, "name": 1, "source": 1, "created_at": 1}
        )
        
        return {
            "position": position,
            "total_reps": len(sorted_reps),
            "next_lead": next_lead_contact,
            "is_your_turn": position == 1
        }
    except Exception as e:
        return {"position": 0, "total_reps": 0, "next_lead": None, "is_your_turn": False}


async def get_top_quickquote(rep_id: str) -> Dict[str, Any]:
    """Get top performing QuickQuote link for a rep"""
    try:
        # Find the QuickQuote link with most submissions
        quickquote_link = await db.quickquote_links.find_one(
            {"rep_id": rep_id},
            {"_id": 0}
        )
        
        if quickquote_link:
            # Count submissions
            submission_count = await db.quickquote_submissions.count_documents(
                {"link_id": quickquote_link.get("id")}
            )
            
            frontend_url = os.environ.get("REACT_APP_BACKEND_URL", "")
            link_url = f"{frontend_url}/quote/{quickquote_link.get('slug', quickquote_link.get('id'))}"
            
            return {
                "has_link": True,
                "link_url": link_url,
                "submission_count": submission_count,
                "link_id": quickquote_link.get("id"),
                "slug": quickquote_link.get("slug")
            }
        
        return {"has_link": False, "link_url": None, "submission_count": 0}
    except Exception as e:
        return {"has_link": False, "link_url": None, "submission_count": 0}


async def get_time_off_status(rep_id: str, check_date: str) -> Dict[str, Any]:
    """Check if rep is on time off"""
    try:
        time_off = await db.time_off.find_one({
            "rep_id": rep_id,
            "status": "approved",
            "start_date": {"$lte": check_date},
            "end_date": {"$gte": check_date}
        }, {"_id": 0})
        
        if time_off:
            return {
                "on_leave": True,
                "start_date": time_off.get("start_date"),
                "end_date": time_off.get("end_date"),
                "reason": time_off.get("reason")
            }
        return {"on_leave": False}
    except Exception as e:
        logger.error(f"Error checking time off: {e}")
        return {"on_leave": False}


async def get_turf_war_snapshot(rep_id: str) -> Dict[str, Any]:
    """Get Turf War team standings snapshot with points-based system"""
    try:
        from routes.turf_war_points import get_team_turf_war_standings, POINTS_CONFIG
        
        # Team definitions - same as in ranks.py
        teams = {
            "bloods": {
                "name": "Bloods",
                "color": "red",
                "icon": "skull",
                "members": []
            },
            "crips": {
                "name": "Crips",
                "color": "blue",
                "icon": "sword",
                "members": []
            }
        }
        
        # Get team members from reps
        all_reps = await db.reps.find({}, {"_id": 0, "id": 1, "name": 1, "team": 1, "stats": 1}).to_list(100)
        
        user_team = None
        for rep in all_reps:
            team = rep.get("team", "bloods")  # Default to bloods
            if team in teams:
                teams[team]["members"].append(rep.get("id"))
            if rep.get("id") == rep_id:
                user_team = team
        
        # Get points-based standings
        try:
            team_results = await get_team_turf_war_standings(db, teams)
        except Exception as e:
            logger.error(f"Error getting team standings: {e}")
            team_results = []
        
        if team_results and len(team_results) >= 2:
            bloods_data = next((t for t in team_results if t["team_id"] == "bloods"), None)
            crips_data = next((t for t in team_results if t["team_id"] == "crips"), None)
            
            if bloods_data and crips_data:
                total_points = bloods_data["total_points"] + crips_data["total_points"]
                leader = "bloods" if bloods_data["total_points"] > crips_data["total_points"] else \
                         "crips" if crips_data["total_points"] > bloods_data["total_points"] else "tie"
                
                return {
                    "bloods": {
                        "name": "Bloods",
                        "color": "red",
                        "points": bloods_data["total_points"],
                        "revenue": bloods_data["total_revenue"],
                        "is_qualified": bloods_data.get("is_qualified", False)
                    },
                    "crips": {
                        "name": "Crips",
                        "color": "blue",
                        "points": crips_data["total_points"],
                        "revenue": crips_data["total_revenue"],
                        "is_qualified": crips_data.get("is_qualified", False)
                    },
                    "leader": leader,
                    "lead_points": abs(bloods_data["total_points"] - crips_data["total_points"]),
                    "total_points": total_points,
                    "bloods_pct": round((bloods_data["total_points"] / total_points * 100) if total_points > 0 else 50, 1),
                    "crips_pct": round((crips_data["total_points"] / total_points * 100) if total_points > 0 else 50, 1),
                    "user_team": user_team,
                    "qualification_threshold": POINTS_CONFIG["qualification_threshold"],
                    "prize_pool": 20000,
                    "points_based": True
                }
        
        # Fallback to old revenue-based system
        return await get_turf_war_snapshot_legacy(rep_id)
        
    except Exception as e:
        logger.error(f"Error getting turf war snapshot: {e}")
        return await get_turf_war_snapshot_legacy(rep_id)


async def get_turf_war_snapshot_legacy(rep_id: str) -> Dict[str, Any]:
    """Legacy Turf War team standings snapshot (revenue-based)"""
    try:
        # Team definitions
        teams = {
            "bloods": {
                "name": "Bloods",
                "members": ["Trey Shaffer", "Mason Fortner", "Jake Justice"],
                "color": "red"
            },
            "crips": {
                "name": "Crips", 
                "members": ["Quentin Griffin", "Micheal Callow", "Kyle Arrowsmith"],
                "color": "blue"
            }
        }
        
        # Get all reps
        all_reps = await db.reps.find({}, {"_id": 0, "id": 1, "name": 1, "stats": 1}).to_list(100)
        rep_by_name = {r.get("name"): r for r in all_reps}
        
        # Calculate team revenues
        team_data = {}
        user_team = None
        
        for team_id, team_info in teams.items():
            team_revenue = 0
            for member_name in team_info["members"]:
                rep = rep_by_name.get(member_name, {})
                team_revenue += rep.get("stats", {}).get("revenue", 0)
                if rep.get("id") == rep_id:
                    user_team = team_id
            
            team_data[team_id] = {
                "name": team_info["name"],
                "color": team_info["color"],
                "revenue": team_revenue,
                "members_count": len(team_info["members"])
            }
        
        # Determine leader
        bloods_rev = team_data["bloods"]["revenue"]
        crips_rev = team_data["crips"]["revenue"]
        total_rev = bloods_rev + crips_rev
        
        leader = "bloods" if bloods_rev > crips_rev else "crips" if crips_rev > bloods_rev else "tie"
        lead_amount = abs(bloods_rev - crips_rev)
        
        return {
            "bloods": team_data["bloods"],
            "crips": team_data["crips"],
            "leader": leader,
            "lead_amount": lead_amount,
            "total_revenue": total_rev,
            "bloods_pct": round((bloods_rev / total_rev * 100) if total_rev > 0 else 50, 1),
            "crips_pct": round((crips_rev / total_rev * 100) if total_rev > 0 else 50, 1),
            "user_team": user_team,
            "qualification_threshold": 2000000,  # Now 2M points
            "prize_pool": 20000,
            "points_based": False
        }
    except Exception as e:
        logger.error(f"Error in legacy turf war snapshot: {e}")
        return {
            "bloods": {"name": "Bloods", "revenue": 0},
            "crips": {"name": "Crips", "revenue": 0},
            "leader": "tie",
            "lead_amount": 0
        }


async def get_suggested_tasks(rep_id: str, rep: dict, two_days_ago: datetime) -> List[Dict[str, Any]]:
    """Generate suggested tasks based on CRM data"""
    tasks = []
    
    # 1. Follow-up reminders for stale leads (no activity in 3+ days)
    stale_leads = await db.contacts.find({
        "$or": [
            {"assigned_rep_id": rep_id},
            {"rep_id": rep_id}
        ],
        "pipeline_stage": {"$in": ["new", "New", "contacted", "Contacted", "quoted", "Quoted"]},
        "last_activity_date": {"$lt": (datetime.now(timezone.utc) - timedelta(days=3)).isoformat()}
    }, {"_id": 0, "id": 1, "name": 1, "phone": 1, "pipeline_stage": 1, "last_activity_date": 1}).to_list(5)
    
    for lead in stale_leads:
        days_stale = (datetime.now(timezone.utc) - datetime.fromisoformat(lead.get("last_activity_date", datetime.now(timezone.utc).isoformat()).replace("Z", "+00:00"))).days
        tasks.append({
            "type": "follow_up",
            "priority": "high" if days_stale > 5 else "medium",
            "title": f"Follow up with {lead.get('name', 'Unknown')}",
            "description": f"No activity for {days_stale} days - {lead.get('pipeline_stage', '')} stage",
            "contact_id": lead.get("id"),
            "contact_name": lead.get("name"),
            "phone": lead.get("phone"),
            "icon": "phone"
        })
    
    # 2. Upcoming appointments today/tomorrow
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow_end = today + timedelta(days=2)
    
    upcoming = await db.contacts.find({
        "$or": [
            {"assigned_rep_id": rep_id},
            {"rep_id": rep_id}
        ],
        "scheduled_date": {
            "$gte": today.isoformat(),
            "$lt": tomorrow_end.isoformat()
        }
    }, {"_id": 0, "id": 1, "name": 1, "address": 1, "scheduled_date": 1}).to_list(5)
    
    for apt in upcoming:
        apt_date = datetime.fromisoformat(apt.get("scheduled_date", "").replace("Z", "+00:00"))
        is_today = apt_date.date() == today.date()
        tasks.append({
            "type": "appointment",
            "priority": "high" if is_today else "medium",
            "title": f"{'Today' if is_today else 'Tomorrow'}: {apt.get('name', 'Appointment')}",
            "description": apt.get("address", ""),
            "contact_id": apt.get("id"),
            "scheduled_date": apt.get("scheduled_date"),
            "icon": "calendar"
        })
    
    # 3. Suggest knocking if no lead added in 2+ days
    recent_leads = await db.contacts.count_documents({
        "$or": [
            {"assigned_rep_id": rep_id},
            {"rep_id": rep_id}
        ],
        "created_at": {"$gte": two_days_ago.isoformat()}
    })
    
    if recent_leads == 0:
        tasks.append({
            "type": "knocking",
            "priority": "medium",
            "title": "Time to hit the streets!",
            "description": "No new leads in 2+ days. Go knock some doors!",
            "icon": "home",
            "action": "knocking"
        })
    
    # Sort by priority (high first)
    priority_order = {"high": 0, "medium": 1, "low": 2}
    tasks.sort(key=lambda x: priority_order.get(x.get("priority", "low"), 2))
    
    return tasks[:8]  # Limit to 8 tasks


def calculate_close_rate(stats: dict) -> float:
    """Calculate close rate from stats"""
    leads = stats.get("leads", 0)
    jobs = stats.get("jobs_completed", 0)
    if leads == 0:
        return 0
    return round((jobs / leads) * 100, 1)


def calculate_avg_job_value(stats: dict) -> float:
    """Calculate average job value"""
    revenue = stats.get("revenue", 0)
    jobs = stats.get("jobs_completed", 0)
    if jobs == 0:
        return 0
    return round(revenue / jobs, 2)


# ==================== PROFITABILITY ====================

@router.get("/profitability/team")
async def get_team_profitability():
    """Get team-wide profitability metrics"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get all reps
    all_reps = await db.reps.find({"role": {"$ne": "admin"}}, {"_id": 0, "pin": 0}).to_list(100)
    
    team_stats = []
    total_team_revenue = 0
    total_team_profit = 0
    total_team_commission = 0
    
    for rep in all_reps:
        rep_id = rep.get("id")
        
        # Get completed jobs for this rep
        completed_jobs = await db.contacts.find({
            "$or": [
                {"assigned_rep_id": rep_id},
                {"rep_id": rep_id}
            ],
            "pipeline_stage": {"$in": ["completed", "Completed"]}
        }, {"_id": 0, "job_value": 1, "proposal_total": 1, "commission_rate": 1}).to_list(200)
        
        # Get job costs
        job_costs = await db.job_costs.find({"rep_id": rep_id}, {"_id": 0}).to_list(200)
        
        rep_revenue = sum(j.get("job_value") or j.get("proposal_total") or 0 for j in completed_jobs)
        rep_cost = sum(c.get("total_cost", 0) for c in job_costs) or (rep_revenue * 0.7)
        rep_profit = rep_revenue - rep_cost
        
        default_commission_rate = rep.get("commission_rate", 10)
        rep_commission = sum(
            (j.get("job_value") or j.get("proposal_total") or 0) * ((j.get("commission_rate") or default_commission_rate) / 100)
            for j in completed_jobs
        )
        
        team_stats.append({
            "id": rep_id,
            "name": rep.get("name"),
            "revenue": round(rep_revenue, 2),
            "cost": round(rep_cost, 2),
            "profit": round(rep_profit, 2),
            "margin": round((rep_profit / rep_revenue * 100) if rep_revenue > 0 else 0, 1),
            "commission": round(rep_commission, 2),
            "jobs": len(completed_jobs)
        })
        
        total_team_revenue += rep_revenue
        total_team_profit += rep_profit
        total_team_commission += rep_commission
    
    # Sort by revenue
    team_stats.sort(key=lambda x: x["revenue"], reverse=True)
    
    return {
        "team_total": {
            "revenue": round(total_team_revenue, 2),
            "profit": round(total_team_profit, 2),
            "margin": round((total_team_profit / total_team_revenue * 100) if total_team_revenue > 0 else 0, 1),
            "commission": round(total_team_commission, 2)
        },
        "by_rep": team_stats
    }


@router.get("/profitability/{rep_id}")
async def get_profitability_data(rep_id: str):
    """Get profitability metrics for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get rep info
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "pin": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    # Get all job costs for this rep
    job_costs = await db.job_costs.find(
        {"rep_id": rep_id},
        {"_id": 0}
    ).sort("date_created", -1).to_list(100)
    
    # Get completed jobs with values
    completed_jobs = await db.contacts.find({
        "$or": [
            {"assigned_rep_id": rep_id},
            {"rep_id": rep_id}
        ],
        "pipeline_stage": {"$in": ["completed", "Completed"]}
    }, {"_id": 0, "id": 1, "name": 1, "address": 1, "job_value": 1, "proposal_total": 1, "commission_rate": 1, "completed_date": 1}).to_list(200)
    
    # Calculate overall metrics
    total_revenue = 0
    total_cost = 0
    total_profit = 0
    total_commission = 0
    jobs_with_costs = []
    
    # Default commission rate (can be customized per rep)
    default_commission_rate = rep.get("commission_rate", 10)  # 10% default
    
    for job in completed_jobs:
        job_value = job.get("job_value") or job.get("proposal_total") or 0
        total_revenue += job_value
        
        # Find matching cost data
        cost_data = next((c for c in job_costs if c.get("contact_id") == job.get("id")), None)
        
        if cost_data:
            job_cost = cost_data.get("total_cost", 0)
            job_profit = cost_data.get("gross_profit", 0)
            job_margin = cost_data.get("profit_margin", 0)
        else:
            # Estimate costs at 70% of revenue if no cost data
            job_cost = job_value * 0.7
            job_profit = job_value - job_cost
            job_margin = 30 if job_value > 0 else 0
        
        total_cost += job_cost
        total_profit += job_profit
        
        # Calculate commission
        commission_rate = job.get("commission_rate") or default_commission_rate
        job_commission = job_value * (commission_rate / 100)
        total_commission += job_commission
        
        jobs_with_costs.append({
            "id": job.get("id"),
            "name": job.get("name"),
            "address": job.get("address"),
            "revenue": job_value,
            "cost": round(job_cost, 2),
            "profit": round(job_profit, 2),
            "margin": round(job_margin, 1),
            "commission_rate": commission_rate,
            "commission": round(job_commission, 2),
            "completed_date": job.get("completed_date")
        })
    
    # Overall metrics
    overall_margin = (total_profit / total_revenue * 100) if total_revenue > 0 else 0
    commission_rate_overall = (total_commission / total_revenue * 100) if total_revenue > 0 else 0
    
    return {
        "overall": {
            "total_revenue": round(total_revenue, 2),
            "total_cost": round(total_cost, 2),
            "total_profit": round(total_profit, 2),
            "profit_margin": round(overall_margin, 1),
            "total_commission": round(total_commission, 2),
            "commission_rate": round(commission_rate_overall, 1),
            "jobs_count": len(completed_jobs)
        },
        "jobs": jobs_with_costs[:50],  # Limit to 50 most recent
        "default_commission_rate": default_commission_rate
    }
