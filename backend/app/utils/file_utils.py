from pathlib import Path


def is_allowed_file(file_name: str) -> bool:
    allowed_extensions = {
        ".jpg", ".jpeg", ".png", ".webp",
        ".mp4", ".mov", ".avi", ".mkv"
    }
    return Path(file_name).suffix.lower() in allowed_extensions
