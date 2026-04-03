from datetime import datetime, timezone
import csv
import io
from typing import Any

from app.db.mongodb import get_detection_collection


class DetectionHistoryService:
    async def save_detection(self, file_name: str, result: str, confidence: float) -> None:
        collection = get_detection_collection()
        await collection.insert_one(
            {
                "file_name": file_name,
                "result": result,
                "confidence": confidence,
                "created_at": datetime.now(timezone.utc),
            }
        )

    async def list_history(
        self,
        limit: int = 50,
        result: str | None = None,
        query: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
    ) -> list[dict[str, Any]]:
        collection = get_detection_collection()

        filters: dict[str, Any] = {}
        if result:
            filters["result"] = {"$regex": f"^{result}$", "$options": "i"}
        if query:
            filters["file_name"] = {"$regex": query, "$options": "i"}
        if start_date or end_date:
            created_filter: dict[str, Any] = {}
            if start_date:
                created_filter["$gte"] = start_date
            if end_date:
                created_filter["$lte"] = end_date
            filters["created_at"] = created_filter

        cursor = collection.find(filters, {"_id": 0}).sort("created_at", -1).limit(limit)
        items = await cursor.to_list(length=limit)
        for item in items:
            if "created_at" in item:
                item["created_at"] = item["created_at"].isoformat()
        return items

    async def get_summary(self) -> dict[str, Any]:
        collection = get_detection_collection()

        total = await collection.count_documents({})
        fake_count = await collection.count_documents({"result": {"$regex": "^fake$", "$options": "i"}})
        real_count = await collection.count_documents({"result": {"$regex": "^real$", "$options": "i"}})

        pipeline = [
            {
                "$group": {
                    "_id": None,
                    "avg_confidence": {"$avg": "$confidence"},
                }
            }
        ]
        aggregate_result = await collection.aggregate(pipeline).to_list(length=1)
        avg_confidence = float(aggregate_result[0].get("avg_confidence", 0.0)) if aggregate_result else 0.0

        fake_ratio = float(fake_count / total) if total > 0 else 0.0
        return {
            "total_detections": int(total),
            "real_count": int(real_count),
            "fake_count": int(fake_count),
            "fake_ratio": fake_ratio,
            "average_confidence": max(0.0, min(1.0, avg_confidence)),
        }

    async def export_history_csv(
        self,
        limit: int = 1000,
        result: str | None = None,
        query: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
    ) -> str:
        items = await self.list_history(
            limit=limit,
            result=result,
            query=query,
            start_date=start_date,
            end_date=end_date,
        )

        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(["file_name", "result", "confidence", "created_at"])
        for item in items:
            writer.writerow([
                item.get("file_name", ""),
                item.get("result", ""),
                item.get("confidence", 0),
                item.get("created_at", ""),
            ])
        return buffer.getvalue()


history_service = DetectionHistoryService()
