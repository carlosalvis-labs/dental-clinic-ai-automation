import logging
from typing import Any

import requests

from .config import N8N_WEBHOOK_URL


logger = logging.getLogger("uvicorn.error")


def _automation_context(urgency: str) -> dict[str, Any]:
    contexts = {
        "high": {
            "recommended_action": "Immediate clinic follow-up",
            "priority": "high",
            "requires_human_review": True,
        },
        "medium": {
            "recommended_action": "Schedule follow-up",
            "priority": "medium",
            "requires_human_review": False,
        },
        "low": {
            "recommended_action": "Standard appointment workflow",
            "priority": "low",
            "requires_human_review": False,
        },
    }
    return contexts.get(
        urgency.casefold(),
        {
            "recommended_action": "Review appointment request",
            "priority": "normal",
            "requires_human_review": False,
        },
    )


def _build_appointment_payload(appointment: Any) -> dict[str, Any]:
    created_at = appointment.created_at
    created_at_iso = (
        created_at.isoformat() if hasattr(created_at, "isoformat") else str(created_at)
    )
    appointment_date = appointment.appointment_date
    appointment_date_iso = (
        appointment_date.isoformat()
        if hasattr(appointment_date, "isoformat")
        else appointment_date
    )
    doctor = appointment.doctor
    return {
        "event": "appointment.created",
        "source": "dental-clinic-ai-automation",
        "environment": "local-demo",
        "appointment": {
            "id": appointment.id,
            "full_name": appointment.full_name,
            "email": appointment.email,
            "phone": appointment.phone,
            "service": appointment.service,
            "urgency": appointment.urgency,
            "message": appointment.message,
            "status": appointment.status,
            "ai_classification": appointment.ai_classification,
            "doctor_id": appointment.doctor_id,
            "doctor_name": doctor.full_name if doctor else None,
            "doctor_specialty": doctor.specialty if doctor else None,
            "appointment_date": appointment_date_iso,
            "appointment_time": appointment.appointment_time,
            "created_at": created_at_iso,
        },
        "automation_context": _automation_context(appointment.urgency),
    }


def _post_to_n8n(payload: dict[str, Any]) -> dict[str, Any]:
    configured = bool(N8N_WEBHOOK_URL)
    logger.info("n8n webhook configured: %s", str(configured).lower())

    if not N8N_WEBHOOK_URL:
        error = "N8N_WEBHOOK_URL not configured"
        result = {"sent": False, "status_code": None, "error": error}
        logger.info(
            "n8n webhook result: sent=false, status_code=None, error=%s", error
        )
        return result

    try:
        response = requests.post(N8N_WEBHOOK_URL, json=payload, timeout=5)
        response.raise_for_status()
        result = {"sent": True, "status_code": response.status_code, "error": None}
        logger.info(
            "n8n webhook result: sent=true, status_code=%s, error=None",
            response.status_code,
        )
        return result
    except requests.Timeout:
        status_code = None
        error = "n8n request timed out after 5 seconds"
    except requests.HTTPError as exc:
        status_code = exc.response.status_code if exc.response is not None else None
        error = f"n8n returned HTTP {status_code}"
    except requests.ConnectionError:
        status_code = None
        error = "Could not connect to n8n"
    except requests.RequestException as exc:
        status_code = exc.response.status_code if exc.response is not None else None
        error = f"{type(exc).__name__}: n8n request failed"

    logger.warning(
        "n8n webhook result: sent=false, status_code=%s, error=%s",
        status_code,
        error,
    )
    return {"sent": False, "status_code": status_code, "error": error}


def send_appointment_to_n8n(appointment: Any) -> dict[str, Any]:
    """Send a created appointment without allowing n8n failures to affect the API."""
    return _post_to_n8n(_build_appointment_payload(appointment))


def send_n8n_debug_event() -> dict[str, Any]:
    """Send a minimal, non-patient event to validate webhook connectivity."""
    return _post_to_n8n(
        {
            "event": "debug.test",
            "source": "dental-clinic-ai-automation",
            "environment": "local-demo",
        }
    )
