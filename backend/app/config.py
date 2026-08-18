import os
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"

# Resolve the backend environment file explicitly, regardless of the process cwd.
load_dotenv(dotenv_path=ENV_FILE)

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./dental_clinic.db")
N8N_WEBHOOK_URL = os.getenv("N8N_WEBHOOK_URL") or None


def get_n8n_webhook_host() -> str | None:
    """Return only the hostname so diagnostics never expose the full webhook URL."""
    return urlsplit(N8N_WEBHOOK_URL).hostname if N8N_WEBHOOK_URL else None
