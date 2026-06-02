from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from app.db.database import get_db
from app.models.models import Dataset, ReconstructionJob, JobStatus, AuditLog
from app.schemas.schemas import DashboardStats
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _get_auth_user(request: Request, db: Session):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    return get_current_user(auth.split(" ")[1], db)


@router.get("/dashboard", response_model=DashboardStats)
def get_dashboard_stats(request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    week_ago = datetime.utcnow() - timedelta(days=7)

    total_datasets = db.query(Dataset).filter(Dataset.owner_id == user.id).count()
    total_jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id).count()
    completed_jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).count()
    failed_jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.FAILED).count()
    datasets_this_week = db.query(Dataset).filter(Dataset.owner_id == user.id, Dataset.created_at >= week_ago).count()
    jobs_this_week = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.created_at >= week_ago).count()

    completed = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).all()
    total_cells = sum((j.result_summary or {}).get("cells_reconstructed", 0) for j in completed)
    quality_scores = [(j.result_summary or {}).get("avg_quality_score", 0) for j in completed if (j.result_summary or {}).get("avg_quality_score", 0) > 0]
    avg_accuracy = round(sum(quality_scores) / len(quality_scores), 2) if quality_scores else 0.0

    return DashboardStats(total_datasets=total_datasets, total_jobs=total_jobs, completed_jobs=completed_jobs,
        failed_jobs=failed_jobs, total_cells_reconstructed=total_cells, avg_accuracy=avg_accuracy,
        datasets_this_week=datasets_this_week, jobs_this_week=jobs_this_week)


@router.get("/jobs/trend")
def get_jobs_trend(request: Request, days: int = 14, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    result = []
    for i in range(days - 1, -1, -1):
        day = datetime.utcnow() - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day.replace(hour=23, minute=59, second=59)
        count = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id,
            ReconstructionJob.created_at >= day_start, ReconstructionJob.created_at <= day_end).count()
        result.append({"date": day.strftime("%b %d"), "jobs": count})
    return result


@router.get("/methods/distribution")
def get_method_distribution(request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).all()
    dist = {}
    for job in jobs:
        dist[job.method] = dist.get(job.method, 0) + 1
    return [{"method": k, "count": v} for k, v in dist.items()]


@router.get("/quality/trend")
def get_quality_trend(request: Request, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    jobs = db.query(ReconstructionJob).filter(ReconstructionJob.owner_id == user.id, ReconstructionJob.status == JobStatus.COMPLETED).order_by(ReconstructionJob.created_at).limit(20).all()
    return [{"job": j.name[:20], "quality": (j.result_summary or {}).get("avg_quality_score", 0),
             "method": j.method, "date": j.completed_at.strftime("%b %d") if j.completed_at else ""} for j in jobs]


@router.get("/audit-log")
def get_audit_log(request: Request, skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    user = _get_auth_user(request, db)
    logs = db.query(AuditLog).filter(AuditLog.user_id == user.id).order_by(AuditLog.created_at.desc()).offset(skip).limit(limit).all()
    return [{"id": l.id, "action": l.action, "resource_type": l.resource_type,
             "resource_id": l.resource_id, "created_at": l.created_at.isoformat()} for l in logs]
