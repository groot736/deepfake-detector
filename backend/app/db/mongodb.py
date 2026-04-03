from functools import lru_cache

from typing import Any

from app.core.config import get_settings


@lru_cache
def get_mongo_client() -> Any:
    from motor.motor_asyncio import AsyncIOMotorClient

    settings = get_settings()
    return AsyncIOMotorClient(settings.mongo_uri)


def get_detection_collection() -> Any:
    settings = get_settings()
    client = get_mongo_client()
    database = client[settings.mongo_database]
    return database[settings.mongo_collection]
