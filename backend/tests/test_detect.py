from fastapi.testclient import TestClient

from app.main import app
from app.services.detector import detector_service


def test_detect_endpoint_with_image(monkeypatch) -> None:
    monkeypatch.setattr(
        detector_service,
        "detect",
        lambda _path: {
            "prediction": "Real",
            "confidence": 0.91,
            "heatmap_image": "base64-heatmap",
            "highlighted_image": "base64-overlay",
            "explanation_text": "Simple explanation",
        },
    )

    client = TestClient(app)
    files = {"file": ("sample.png", b"dummy", "image/png")}

    response = client.post("/api/v1/detect", files=files)

    assert response.status_code == 200
    payload = response.json()
    assert payload["prediction"] in {"Real", "Fake"}
    assert isinstance(payload["confidence"], float)
    assert isinstance(payload["heatmap_image"], str)
    assert isinstance(payload["highlighted_image"], str)
    assert isinstance(payload["explanation_text"], str)


def test_detect_live_endpoint(monkeypatch) -> None:
    monkeypatch.setattr(
        detector_service,
        "detect_realtime",
        lambda _path: {
            "prediction": "Fake",
            "confidence": 0.82,
        },
    )

    client = TestClient(app)
    files = {"file": ("frame.jpg", b"dummy", "image/jpeg")}

    response = client.post("/api/v1/detect/live", files=files)

    assert response.status_code == 200
    payload = response.json()
    assert payload["prediction"] in {"Real", "Fake"}
    assert isinstance(payload["confidence"], float)
    assert isinstance(payload["processing_ms"], float)
