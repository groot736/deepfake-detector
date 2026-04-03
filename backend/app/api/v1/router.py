from fastapi import APIRouter

from app.api.v1.endpoints import detection, health, history

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(detection.router)
api_router.include_router(history.router)
