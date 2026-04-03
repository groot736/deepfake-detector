from fastapi.testclient import TestClient

from app.main import app
from app.services.history import history_service


client = TestClient(app)


def test_history_list_endpoint_default(monkeypatch) -> None:
    async def fake_list_history(limit: int = 50, result=None, query=None, start_date=None, end_date=None):
        assert limit == 50
        assert result is None
        assert query is None
        assert start_date is None
        assert end_date is None
        return [
            {
                "file_name": "sample.png",
                "result": "Real",
                "confidence": 0.91,
                "created_at": "2026-04-04T10:00:00+00:00",
            }
        ]

    monkeypatch.setattr(history_service, "list_history", fake_list_history)

    response = client.get("/api/v1/history")

    assert response.status_code == 200
    payload = response.json()
    assert "items" in payload
    assert len(payload["items"]) == 1
    assert payload["items"][0]["file_name"] == "sample.png"


def test_history_list_endpoint_filters_and_dates(monkeypatch) -> None:
    async def fake_list_history(limit: int = 50, result=None, query=None, start_date=None, end_date=None):
        assert limit == 25
        assert result == "Fake"
        assert query == "clip"
        assert start_date is not None
        assert end_date is not None
        return []

    monkeypatch.setattr(history_service, "list_history", fake_list_history)

    response = client.get(
        "/api/v1/history",
        params={
            "limit": 25,
            "result": "Fake",
            "query": "clip",
            "start_date": "2026-01-01T00:00:00Z",
            "end_date": "2026-01-31T23:59:59Z",
        },
    )

    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_history_list_endpoint_invalid_date() -> None:
    response = client.get("/api/v1/history", params={"start_date": "not-a-date"})

    assert response.status_code == 400
    assert response.json()["detail"] == "Invalid date format. Use ISO datetime."


def test_history_summary_endpoint_success(monkeypatch) -> None:
    async def fake_summary():
        return {
            "total_detections": 10,
            "real_count": 6,
            "fake_count": 4,
            "fake_ratio": 0.4,
            "average_confidence": 0.84,
        }

    monkeypatch.setattr(history_service, "get_summary", fake_summary)

    response = client.get("/api/v1/history/summary")

    assert response.status_code == 200
    assert response.json()["total_detections"] == 10
    assert response.json()["average_confidence"] == 0.84


def test_history_summary_endpoint_fallback(monkeypatch) -> None:
    async def failing_summary():
        raise RuntimeError("db down")

    monkeypatch.setattr(history_service, "get_summary", failing_summary)

    response = client.get("/api/v1/history/summary")

    assert response.status_code == 200
    assert response.json() == {
        "total_detections": 0,
        "real_count": 0,
        "fake_count": 0,
        "fake_ratio": 0.0,
        "average_confidence": 0.0,
    }


def test_history_export_csv_success(monkeypatch) -> None:
    async def fake_export(limit: int = 1000, result=None, query=None, start_date=None, end_date=None):
        assert limit == 1000
        return "file_name,result,confidence,created_at\nsample.png,Real,0.91,2026-04-04T10:00:00+00:00\n"

    monkeypatch.setattr(history_service, "export_history_csv", fake_export)

    response = client.get("/api/v1/history/export.csv")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert response.headers["content-disposition"] == "attachment; filename=detection-history.csv"
    assert "file_name,result,confidence,created_at" in response.text


def test_history_export_csv_invalid_date() -> None:
    response = client.get("/api/v1/history/export.csv", params={"end_date": "invalid-date"})

    assert response.status_code == 400
    assert response.json()["detail"] == "Invalid date format. Use ISO datetime."
