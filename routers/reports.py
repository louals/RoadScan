"""Public map and authenticated administrator report queries."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, desc, or_
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import Report
from routers.auth import get_current_user
from models import User
from schemas import PublicMapPinResponse, ReportResponse

router = APIRouter(prefix="/api/v1", tags=["Reports"])
PUBLIC_MAP_CONFIDENCE_THRESHOLD = 0.70


def _high_confidence_clause():
    """Support normalized model scores plus legacy percentage-form scores."""
    return or_(
        and_(Report.confidence_score >= PUBLIC_MAP_CONFIDENCE_THRESHOLD, Report.confidence_score <= 1),
        Report.confidence_score >= 70,
    )


def _public_pin(report: Report) -> dict[str, float | int]:
    """Return an approximate map point without photos or report metadata."""
    return {
        "id": report.id,
        "latitude": round(report.latitude, 2),
        "longitude": round(report.longitude, 2),
    }


@router.get("/reports", response_model=List[PublicMapPinResponse])
def get_all_reports(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    """Return coarse red-dot coordinates for high-confidence reports only."""
    safe_skip = max(0, skip)
    safe_limit = min(max(1, limit), 500)
    reports = (
        db.query(Report)
        .filter(Report.detection_count > 0, _high_confidence_clause())
        .order_by(desc(Report.created_at), desc(Report.id))
        .offset(safe_skip)
        .limit(safe_limit)
        .all()
    )
    return [_public_pin(report) for report in reports]


@router.get("/reports/{report_id}", response_model=PublicMapPinResponse)
def get_report_by_id(report_id: int, db: Session = Depends(get_db)):
    """Return a coarse pin only when a report clears the public threshold."""
    report = db.query(Report).filter(
        Report.id == report_id,
        Report.detection_count > 0,
        _high_confidence_clause(),
    ).first()
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return _public_pin(report)


@router.get("/admin/reports", response_model=List[ReportResponse])
def get_admin_reports(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Return full report records only after verifying the administrator role."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required.")
    safe_skip = max(0, skip)
    safe_limit = min(max(1, limit), 250)
    return db.query(Report).order_by(desc(Report.created_at), desc(Report.id)).offset(safe_skip).limit(safe_limit).all()
