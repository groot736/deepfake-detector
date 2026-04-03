from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = "ok"


class DetectionResponse(BaseModel):
    label: str = Field(description="Predicted class label")
    confidence: float = Field(ge=0.0, le=1.0, description="Model confidence score")
    message: str = Field(description="Human-readable summary")


class DetectResponse(BaseModel):
    prediction: str = Field(description="Model prediction: Real or Fake")
    confidence: float = Field(ge=0.0, le=1.0, description="Prediction confidence score")
    heatmap_image: str = Field(description="Base64-encoded PNG heatmap image")
    highlighted_image: str = Field(description="Base64-encoded PNG with highlighted suspicious regions")
    explanation_text: str = Field(description="Simple explanation for end users")


class LiveDetectResponse(BaseModel):
    prediction: str = Field(description="Real-time model prediction: Real or Fake")
    confidence: float = Field(ge=0.0, le=1.0, description="Prediction confidence score")
    processing_ms: float = Field(ge=0.0, description="Approximate backend processing latency in milliseconds")


class DetectionHistoryItem(BaseModel):
    file_name: str
    result: str
    confidence: float
    created_at: str


class DetectionHistoryListResponse(BaseModel):
    items: list[DetectionHistoryItem]


class DetectionHistorySummary(BaseModel):
    total_detections: int
    real_count: int
    fake_count: int
    fake_ratio: float = Field(ge=0.0, le=1.0)
    average_confidence: float = Field(ge=0.0, le=1.0)
