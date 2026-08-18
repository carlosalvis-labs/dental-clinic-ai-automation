import logging
from datetime import date as date_type

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session

from . import models, schemas
from .config import N8N_WEBHOOK_URL, get_n8n_webhook_host
from .database import Base, SessionLocal, engine, get_db
from .integrations import send_appointment_to_n8n, send_n8n_debug_event


Base.metadata.create_all(bind=engine)


def seed_demo_doctors() -> None:
    demo_doctors = [
        ("Dr. Andrés Martínez", "General Dentistry"),
        ("Dra. Laura Sánchez", "Orthodontics"),
        ("Dr. Miguel Torres", "Emergency Care"),
        ("Dra. Camila Rojas", "Dental Cleaning"),
    ]
    db = SessionLocal()
    try:
        existing_names = {
            name for (name,) in db.query(models.Doctor.full_name).all()
        }
        for full_name, specialty in demo_doctors:
            if full_name not in existing_names:
                db.add(models.Doctor(full_name=full_name, specialty=specialty))
        db.commit()
    finally:
        db.close()


seed_demo_doctors()

logger = logging.getLogger("uvicorn.error")
app = FastAPI(title="Dental Clinic AI Automation API")
logger.info(
    "Backend configuration loaded; n8n webhook configured: %s",
    str(bool(N8N_WEBHOOK_URL)).lower(),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEMO_APPOINTMENT_SLOTS = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"]


def classify_appointment(urgency: str, service: str) -> str:
    """Apply the initial rule-based classification until an AI service is added."""
    if urgency.casefold() == "high":
        return "Emergency / High priority"

    normalized_service = service.casefold()
    if "emergency" in normalized_service:
        return "Emergency request"
    if "orthodontics" in normalized_service:
        return "Orthodontics appointment"
    if "cleaning" in normalized_service:
        return "Dental cleaning request"
    return "Appointment request"


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "Dental Clinic AI Automation API"}


@app.get("/api/debug/config")
def debug_config():
    return {
        "n8n_webhook_configured": bool(N8N_WEBHOOK_URL),
        "n8n_webhook_host": get_n8n_webhook_host(),
    }


@app.post("/api/debug/test-n8n")
def test_n8n_webhook():
    return send_n8n_debug_event()


@app.get("/api/doctors", response_model=list[schemas.DoctorResponse])
def list_doctors(db: Session = Depends(get_db)):
    return (
        db.query(models.Doctor)
        .filter(models.Doctor.active.is_(True))
        .order_by(models.Doctor.full_name.asc())
        .all()
    )


@app.post("/api/doctors", response_model=schemas.DoctorResponse, status_code=201)
def create_doctor(doctor: schemas.DoctorCreate, db: Session = Depends(get_db)):
    db_doctor = models.Doctor(**doctor.model_dump())
    db.add(db_doctor)
    db.commit()
    db.refresh(db_doctor)
    return db_doctor


@app.get("/api/availability", response_model=schemas.AvailabilityResponse)
def get_availability(
    doctor_id: int = Query(...),
    date: date_type = Query(...),
    db: Session = Depends(get_db),
):
    if db.get(models.Doctor, doctor_id) is None:
        raise HTTPException(status_code=404, detail="Doctor not found")

    booked_times = {
        appointment_time
        for (appointment_time,) in (
            db.query(models.Appointment.appointment_time)
            .filter(
                models.Appointment.doctor_id == doctor_id,
                models.Appointment.appointment_date == date,
                models.Appointment.appointment_time.is_not(None),
            )
            .all()
        )
    }
    booked_slots = [
        slot for slot in DEMO_APPOINTMENT_SLOTS if slot in booked_times
    ]
    available_slots = [
        slot for slot in DEMO_APPOINTMENT_SLOTS if slot not in booked_times
    ]
    return schemas.AvailabilityResponse(
        doctor_id=doctor_id,
        date=date,
        available_slots=available_slots,
        booked_slots=booked_slots,
    )


@app.post(
    "/api/appointments",
    response_model=schemas.AppointmentResponse,
    status_code=201,
)
def create_appointment(
    appointment: schemas.AppointmentCreate, db: Session = Depends(get_db)
):
    if appointment.doctor_id is not None:
        doctor = db.get(models.Doctor, appointment.doctor_id)
        if doctor is None:
            raise HTTPException(status_code=404, detail="Doctor not found")

    if (
        appointment.doctor_id is not None
        and appointment.appointment_date is not None
        and appointment.appointment_time is not None
    ):
        slot_is_booked = (
            db.query(models.Appointment.id)
            .filter(
                models.Appointment.doctor_id == appointment.doctor_id,
                models.Appointment.appointment_date == appointment.appointment_date,
                models.Appointment.appointment_time == appointment.appointment_time,
            )
            .first()
            is not None
        )
        if slot_is_booked:
            raise HTTPException(
                status_code=409,
                detail="Selected time slot is already booked.",
            )

    db_appointment = models.Appointment(
        **appointment.model_dump(),
        ai_classification=classify_appointment(
            appointment.urgency, appointment.service
        ),
    )
    db.add(db_appointment)
    db.commit()
    db.refresh(db_appointment)

    send_appointment_to_n8n(db_appointment)

    return db_appointment


@app.get("/api/appointments", response_model=list[schemas.AppointmentResponse])
def list_appointments(
    date: date_type | None = Query(default=None),
    doctor_id: int | None = Query(default=None),
    urgency: str | None = Query(default=None),
    status: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Appointment)
    if date is not None:
        query = query.filter(models.Appointment.appointment_date == date)
    if doctor_id is not None:
        query = query.filter(models.Appointment.doctor_id == doctor_id)
    if urgency is not None:
        query = query.filter(func.lower(models.Appointment.urgency) == urgency.lower())
    if status is not None:
        query = query.filter(func.lower(models.Appointment.status) == status.lower())

    return query.order_by(
        models.Appointment.appointment_date.asc().nulls_last(),
        models.Appointment.appointment_time.asc().nulls_last(),
        models.Appointment.created_at.desc(),
    ).all()


@app.get("/api/appointments/stats", response_model=schemas.AppointmentStats)
def appointment_stats(db: Session = Depends(get_db)):
    today = date_type.today()
    total_requests = db.query(func.count(models.Appointment.id)).scalar() or 0
    urgent_cases = (
        db.query(func.count(models.Appointment.id))
        .filter(func.lower(models.Appointment.urgency) == "high")
        .scalar()
        or 0
    )
    pending_appointments = (
        db.query(func.count(models.Appointment.id))
        .filter(models.Appointment.status == "Pending")
        .scalar()
        or 0
    )
    ai_classified = (
        db.query(func.count(models.Appointment.id))
        .filter(models.Appointment.ai_classification.is_not(None))
        .scalar()
        or 0
    )
    total_doctors = (
        db.query(func.count(models.Doctor.id))
        .filter(models.Doctor.active.is_(True))
        .scalar()
        or 0
    )
    appointments_today = (
        db.query(func.count(models.Appointment.id))
        .filter(models.Appointment.appointment_date == today)
        .scalar()
        or 0
    )

    return schemas.AppointmentStats(
        total_requests=total_requests,
        urgent_cases=urgent_cases,
        pending_appointments=pending_appointments,
        ai_classified=ai_classified,
        total_doctors=total_doctors,
        appointments_today=appointments_today,
    )


@app.get(
    "/api/dashboard/daily", response_model=schemas.DailyDoctorScheduleResponse
)
def daily_doctor_schedule(
    date: date_type | None = Query(default=None), db: Session = Depends(get_db)
):
    target_date = date or date_type.today()
    doctors = (
        db.query(models.Doctor)
        .filter(models.Doctor.active.is_(True))
        .order_by(models.Doctor.full_name.asc())
        .all()
    )
    appointments = (
        db.query(models.Appointment)
        .filter(models.Appointment.appointment_date == target_date)
        .order_by(
            models.Appointment.appointment_time.asc().nulls_last(),
            models.Appointment.created_at.desc(),
        )
        .all()
    )
    appointments_by_doctor = {doctor.id: [] for doctor in doctors}
    for appointment in appointments:
        if appointment.doctor_id in appointments_by_doctor:
            appointments_by_doctor[appointment.doctor_id].append(appointment)

    doctor_schedules = []
    for doctor in doctors:
        doctor_appointments = appointments_by_doctor[doctor.id]
        doctor_schedules.append(
            schemas.DailyDoctorResponse(
                doctor_id=doctor.id,
                doctor_name=doctor.full_name,
                specialty=doctor.specialty,
                appointments_count=len(doctor_appointments),
                appointments=[
                    schemas.DailyAppointmentResponse(
                        id=item.id,
                        patient_name=item.full_name,
                        service=item.service,
                        urgency=item.urgency,
                        status=item.status,
                        ai_classification=item.ai_classification,
                        appointment_time=item.appointment_time,
                        created_at=item.created_at,
                    )
                    for item in doctor_appointments
                ],
            )
        )

    return schemas.DailyDoctorScheduleResponse(
        date=target_date,
        total_appointments=len(appointments),
        urgent_cases=sum(item.urgency.casefold() == "high" for item in appointments),
        pending_appointments=sum(
            item.status.casefold() == "pending" for item in appointments
        ),
        doctors=doctor_schedules,
    )
