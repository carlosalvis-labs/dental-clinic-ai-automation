from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class DoctorCreate(BaseModel):
    full_name: str
    specialty: str
    email: str | None = None
    phone: str | None = None
    active: bool = True


class DoctorResponse(DoctorCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class DoctorBasic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    specialty: str


class AppointmentCreate(BaseModel):
    full_name: str
    email: str
    phone: str
    service: str
    urgency: str
    message: str
    doctor_id: int | None = None
    appointment_date: date | None = None
    appointment_time: str | None = None


class AppointmentResponse(AppointmentCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    ai_classification: str
    created_at: datetime
    doctor: DoctorBasic | None = None


class AppointmentStats(BaseModel):
    total_requests: int
    urgent_cases: int
    pending_appointments: int
    ai_classified: int
    total_doctors: int
    appointments_today: int


class AvailabilityResponse(BaseModel):
    doctor_id: int
    date: date
    available_slots: list[str]
    booked_slots: list[str]


class DailyAppointmentResponse(BaseModel):
    id: int
    patient_name: str
    service: str
    urgency: str
    status: str
    ai_classification: str
    appointment_time: str | None
    created_at: datetime


class DailyDoctorResponse(BaseModel):
    doctor_id: int
    doctor_name: str
    specialty: str
    appointments_count: int
    appointments: list[DailyAppointmentResponse]


class DailyDoctorScheduleResponse(BaseModel):
    date: date
    total_appointments: int
    urgent_cases: int
    pending_appointments: int
    doctors: list[DailyDoctorResponse]
