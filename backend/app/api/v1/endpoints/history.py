import logging
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from app.models.schemas import DetectionHistoryListResponse, DetectionHistorySummary
from app.services.history import history_service

router = APIRouter(tags=["history"])
logger = logging.getLogger(__name__)


@router.get("/history", response_model=DetectionHistoryListResponse)
async def get_detection_history(
    limit: int = 50,
    result: str | None = Query(default=None),
    query: str | None = Query(default=None),
    start_date: str | None = Query(default=None, description="ISO datetime lower bound"),
    end_date: str | None = Query(default=None, description="ISO datetime upper bound"),
) -> DetectionHistoryListResponse:
    safe_limit = max(1, min(limit, 200))

    parsed_start: datetime | None = None
    parsed_end: datetime | None = None
    try:
        parsed_start = datetime.fromisoformat(start_date.replace("Z", "+00:00")) if start_date else None
        parsed_end = datetime.fromisoformat(end_date.replace("Z", "+00:00")) if end_date else None
    except ValueError as err:
        raise HTTPException(status_code=400, detail="Invalid date format. Use ISO datetime.") from err

    try:
        items = await history_service.list_history(
            limit=safe_limit,
            result=result,
            query=query,
            start_date=parsed_start,
            end_date=parsed_end,
        )
    except Exception:
        logger.exception("Failed to fetch detection history")
        items = []
    return DetectionHistoryListResponse(items=items)


@router.get("/history/summary", response_model=DetectionHistorySummary)
async def get_history_summary() -> DetectionHistorySummary:
    try:
        summary = await history_service.get_summary()
    except Exception:
        logger.exception("Failed to fetch detection summary")
        summary = {
            "total_detections": 0,
            "real_count": 0,
            "fake_count": 0,
            "fake_ratio": 0.0,
            "average_confidence": 0.0,
        }
    return DetectionHistorySummary(**summary)


@router.get("/history/export.csv")
async def export_history_csv(
    limit: int = 1000,
    result: str | None = Query(default=None),
    query: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
) -> Response:
    safe_limit = max(1, min(limit, 5000))

    parsed_start: datetime | None = None
    parsed_end: datetime | None = None
    try:
        parsed_start = datetime.fromisoformat(start_date.replace("Z", "+00:00")) if start_date else None
        parsed_end = datetime.fromisoformat(end_date.replace("Z", "+00:00")) if end_date else None
    except ValueError as err:
        raise HTTPException(status_code=400, detail="Invalid date format. Use ISO datetime.") from err

    try:
        csv_data = await history_service.export_history_csv(
            limit=safe_limit,
            result=result,
            query=query,
            start_date=parsed_start,
            end_date=parsed_end,
        )
    except Exception as err:
        logger.exception("Failed to export history CSV")
        raise HTTPException(status_code=500, detail="Unable to export CSV") from err

    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=detection-history.csv"},
    )
