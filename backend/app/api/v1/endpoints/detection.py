from pathlib import Path
from tempfile import NamedTemporaryFile
import time

from fastapi import APIRouter, File, HTTPException, UploadFile, status
import logging

from app.models.schemas import DetectResponse, DetectionResponse, LiveDetectResponse
from app.services.detector import detector_service
from app.services import history as history_module
from app.utils.file_utils import is_allowed_file

router = APIRouter(tags=["detection"])
logger = logging.getLogger(__name__)


async def _persist_upload_and_detect(file: UploadFile) -> dict:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File name is missing")

    if not is_allowed_file(file.filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type"
        )

    suffix = Path(file.filename).suffix
    with NamedTemporaryFile(delete=True, suffix=suffix) as tmp_file:
        content = await file.read()
        tmp_file.write(content)
        tmp_file.flush()
        try:
            return detector_service.detect(Path(tmp_file.name))
        except ValueError as err:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(err)
            ) from err


@router.post("/detect", response_model=DetectResponse)
async def detect_deepfake(file: UploadFile = File(...)) -> DetectResponse:
    result = await _persist_upload_and_detect(file)
    file_name = file.filename or "unknown"
    try:
        await history_module.history_service.save_detection(
            file_name=file_name,
            result=result["prediction"],
            confidence=result["confidence"],
        )
    except Exception:
        logger.exception("Failed to save detection history")
    return DetectResponse(**result)


@router.post("/detect/live", response_model=LiveDetectResponse)
async def detect_live_frame(file: UploadFile = File(...)) -> LiveDetectResponse:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File name is missing")

    suffix = Path(file.filename).suffix.lower() or ".jpg"
    if suffix not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Live detection supports image frames only"
        )

    start_time = time.perf_counter()
    with NamedTemporaryFile(delete=True, suffix=suffix) as tmp_file:
        content = await file.read()
        tmp_file.write(content)
        tmp_file.flush()
        try:
            result = detector_service.detect_realtime(Path(tmp_file.name))
        except ValueError as err:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(err)
            ) from err

    processing_ms = (time.perf_counter() - start_time) * 1000.0
    return LiveDetectResponse(
        prediction=result["prediction"],
        confidence=result["confidence"],
        processing_ms=round(processing_ms, 2),
    )


@router.post("/detection/predict", response_model=DetectionResponse)
async def predict_deepfake(file: UploadFile = File(...)) -> DetectionResponse:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File name is missing")

    if not is_allowed_file(file.filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type"
        )

    suffix = Path(file.filename).suffix
    with NamedTemporaryFile(delete=True, suffix=suffix) as tmp_file:
        content = await file.read()
        tmp_file.write(content)
        tmp_file.flush()
        try:
            label, confidence, message = detector_service.predict(Path(tmp_file.name))
        except ValueError as err:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(err)
            ) from err

    return DetectionResponse(label=label, confidence=confidence, message=message)
