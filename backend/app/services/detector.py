from pathlib import Path
from typing import Any
import base64
import io

import numpy as np


class DeepfakeDetectorService:
    """Encapsulates model loading and inference for easier future replacement."""

    VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv"}

    @staticmethod
    def _to_uint8_image(frame: np.ndarray) -> np.ndarray:
        if frame.dtype == np.uint8:
            return frame
        clipped = np.clip(frame, 0, 255)
        return clipped.astype(np.uint8)

    def _encode_base64_png(self, image: np.ndarray) -> str:
        from PIL import Image

        image_uint8 = self._to_uint8_image(image)
        pil_img = Image.fromarray(image_uint8)
        buffer = io.BytesIO()
        pil_img.save(buffer, format="PNG")
        return base64.b64encode(buffer.getvalue()).decode("utf-8")

    def _generate_gradcam_heatmap(self, frame: np.ndarray) -> np.ndarray:
        """Generates a Grad-CAM-style heatmap from a frame.

        Placeholder saliency map until real model Grad-CAM is wired.
        """
        frame_f = frame.astype(np.float32)
        if frame_f.ndim == 3:
            gray = np.mean(frame_f, axis=2)
        else:
            gray = frame_f

        gy, gx = np.gradient(gray)
        saliency = np.sqrt(gx ** 2 + gy ** 2)
        saliency -= saliency.min()
        max_val = saliency.max()
        if max_val > 0:
            saliency = saliency / max_val

        return saliency

    def _highlight_manipulated_regions(self, frame: np.ndarray, heatmap: np.ndarray) -> np.ndarray:
        """Highlights suspicious regions on top of original frame."""
        try:
            import cv2
        except ModuleNotFoundError as err:
            raise ValueError("OpenCV is required for explainability overlays. Install opencv-python-headless.") from err

        frame_uint8 = self._to_uint8_image(frame)
        heat_uint8 = np.uint8(np.clip(heatmap, 0, 1) * 255)
        color_map = cv2.applyColorMap(heat_uint8, cv2.COLORMAP_JET)
        color_map = cv2.cvtColor(color_map, cv2.COLOR_BGR2RGB)
        overlay = cv2.addWeighted(frame_uint8, 0.6, color_map, 0.4, 0)

        mask = (heatmap > 0.65).astype(np.uint8) * 255
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for contour in contours:
            x, y, w, h = cv2.boundingRect(contour)
            if w * h < 300:
                continue
            cv2.rectangle(overlay, (x, y), (x + w, y + h), (255, 70, 70), 2)
        return overlay

    def _explanation_text(self, prediction: str, confidence: float, media_type: str, frames_used: int | None = None) -> str:
        confidence_pct = round(confidence * 100, 2)
        if media_type == "video" and frames_used is not None:
            return (
                f"The model analyzed {frames_used} sampled frames and marked high-attention zones. "
                f"Final result is {prediction} with {confidence_pct}% confidence based on average frame-level evidence."
            )
        return (
            f"The highlighted heatmap shows regions that influenced the decision most. "
            f"Final result is {prediction} with {confidence_pct}% confidence."
        )

    def _score_frame(self, frame: np.ndarray) -> float:
        """Returns fake probability in [0, 1] for a single frame.

        This is a placeholder heuristic until a trained model is wired in.
        """
        if frame.ndim == 3:
            gray = np.mean(frame, axis=2)
        else:
            gray = frame
        brightness = float(np.mean(gray)) / 255.0
        fake_probability = 1.0 - brightness
        return float(np.clip(fake_probability, 0.0, 1.0))

    def _extract_video_frames(self, video_path: Path, max_frames: int = 16) -> list[np.ndarray]:
        """Extracts evenly spaced frames from a video using OpenCV."""
        try:
            import cv2
        except ModuleNotFoundError as err:
            raise ValueError("OpenCV is required for video detection. Install opencv-python-headless.") from err

        capture = cv2.VideoCapture(str(video_path))
        if not capture.isOpened():
            raise ValueError("Unable to open video file")

        frame_count = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
        if frame_count <= 0:
            capture.release()
            raise ValueError("Video has no readable frames")

        sample_count = min(max_frames, frame_count)
        frame_indexes = np.linspace(0, frame_count - 1, num=sample_count, dtype=int)

        frames: list[np.ndarray] = []
        for index in frame_indexes:
            capture.set(cv2.CAP_PROP_POS_FRAMES, int(index))
            ok, frame = capture.read()
            if ok and frame is not None:
                frames.append(frame)

        capture.release()

        if not frames:
            raise ValueError("Failed to extract frames from video")

        return frames

    def _predict_image(self, file_path: Path) -> tuple[str, float, str, str, str]:
        try:
            from PIL import Image, UnidentifiedImageError
        except ModuleNotFoundError as err:
            raise ValueError("Pillow is required for image detection. Install pillow.") from err

        try:
            with Image.open(file_path) as img:
                image = np.array(img.convert("RGB"))
        except (UnidentifiedImageError, OSError) as err:
            raise ValueError("Unable to read image file") from err

        fake_probability = self._score_frame(image)
        prediction = "Fake" if fake_probability >= 0.5 else "Real"
        confidence = fake_probability if prediction == "Fake" else 1.0 - fake_probability
        heatmap = self._generate_gradcam_heatmap(image)
        overlay = self._highlight_manipulated_regions(image, heatmap)
        heatmap_rgb = np.stack([heatmap * 255] * 3, axis=-1)
        explanation_text = self._explanation_text(prediction, float(confidence), media_type="image")

        return (
            prediction,
            float(confidence),
            self._encode_base64_png(heatmap_rgb),
            self._encode_base64_png(overlay),
            explanation_text,
        )

    def _predict_video(self, file_path: Path) -> tuple[str, float, str, str, str]:
        frames = self._extract_video_frames(file_path)
        frame_scores = [self._score_frame(frame) for frame in frames]

        average_fake_probability = float(np.mean(frame_scores))
        prediction = "Fake" if average_fake_probability >= 0.5 else "Real"
        confidence = average_fake_probability if prediction == "Fake" else 1.0 - average_fake_probability

        representative_idx = int(np.argmax(frame_scores))
        representative_frame = frames[representative_idx]
        heatmap = self._generate_gradcam_heatmap(representative_frame)
        overlay = self._highlight_manipulated_regions(representative_frame, heatmap)
        heatmap_rgb = np.stack([heatmap * 255] * 3, axis=-1)
        explanation_text = self._explanation_text(
            prediction,
            float(confidence),
            media_type="video",
            frames_used=len(frame_scores),
        )

        return (
            prediction,
            float(confidence),
            self._encode_base64_png(heatmap_rgb),
            self._encode_base64_png(overlay),
            explanation_text,
        )

    def _infer(self, file_path: Path) -> tuple[str, float, str, str, str]:
        # Placeholder inference pipeline. Replace frame scoring with real model inference.
        suffix = file_path.suffix.lower()
        if suffix in self.VIDEO_EXTENSIONS:
            return self._predict_video(file_path)
        return self._predict_image(file_path)

    def detect(self, file_path: Path) -> dict[str, Any]:
        prediction, confidence, heatmap_image, highlighted_image, explanation_text = self._infer(file_path)
        return {
            "prediction": prediction,
            "confidence": confidence,
            "heatmap_image": heatmap_image,
            "highlighted_image": highlighted_image,
            "explanation_text": explanation_text,
        }

    def detect_realtime(self, file_path: Path) -> dict[str, Any]:
        """Fast frame-level detection for webcam usage.

        This intentionally skips heatmap/overlay generation for lower latency.
        """
        try:
            from PIL import Image, UnidentifiedImageError
        except ModuleNotFoundError as err:
            raise ValueError("Pillow is required for image detection. Install pillow.") from err

        try:
            with Image.open(file_path) as img:
                image = np.array(img.convert("RGB"))
        except (UnidentifiedImageError, OSError) as err:
            raise ValueError("Unable to read image frame") from err

        fake_probability = self._score_frame(image)
        prediction = "Fake" if fake_probability >= 0.5 else "Real"
        confidence = fake_probability if prediction == "Fake" else 1.0 - fake_probability
        return {
            "prediction": prediction,
            "confidence": float(confidence),
        }

    def predict(self, file_path: Path) -> tuple[str, float, str]:
        # Backward-compatible method used by older API routes.
        prediction, confidence, _, _, explanation_text = self._infer(file_path)
        label = "likely_fake" if prediction == "Fake" else "likely_real"
        return label, confidence, explanation_text


detector_service = DeepfakeDetectorService()
