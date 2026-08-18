# Dental Clinic AI Automation API

Backend local para recibir solicitudes de citas odontológicas, almacenarlas en
SQLite y exponerlas mediante una API REST. La integración con n8n es opcional y
queda desactivada mientras no se configure su URL.

## Stack técnico

- Python 3.10+
- FastAPI y Uvicorn
- SQLAlchemy
- Pydantic
- SQLite

## Instalación y ejecución

Desde la carpeta `backend`:

```bash
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Doctor availability

The availability endpoint returns the demo schedule for a doctor and removes
times already used by existing appointments:

```http
GET /api/availability?doctor_id=1&date=2026-08-18
```

Example response:

```json
{
  "doctor_id": 1,
  "date": "2026-08-18",
  "available_slots": ["09:00", "10:00", "11:00", "14:00", "16:00"],
  "booked_slots": ["15:00"]
}
```

Demo slots are `09:00`, `10:00`, `11:00`, `14:00`, `15:00` and `16:00`.
When `POST /api/appointments` receives the same `doctor_id`,
`appointment_date` and `appointment_time` as an existing appointment, it does
not create or automate the duplicate and responds with HTTP `409`:

```json
{
  "detail": "Selected time slot is already booked."
}
```

## Doctors and daily scheduling

The local data model now includes active doctors and optional scheduling fields
on each appointment:

- `Doctor`: name, specialty, optional contact details and active status.
- `Appointment`: optional `doctor_id`, `appointment_date` and
  `appointment_time`, in addition to the existing patient and classification
  fields.

Four demo doctors are created automatically on startup when they do not already
exist. The seed is idempotent and does not duplicate doctors by name.

Available scheduling endpoints:

- `GET /api/doctors`: lists active doctors.
- `POST /api/doctors`: creates a doctor.
- `GET /api/dashboard/daily?date=2026-08-18`: returns daily totals and schedules
  grouped by doctor.
- `GET /api/appointments`: accepts optional `date`, `doctor_id`, `urgency` and
  `status` filters.

Example appointment with a doctor and schedule:

```json
{
  "full_name": "Laura Gómez",
  "email": "laura.demo@example.com",
  "phone": "+57 300 123 4567",
  "service": "Emergency care",
  "urgency": "High",
  "message": "I have strong dental pain and need an appointment.",
  "doctor_id": 3,
  "appointment_date": "2026-08-18",
  "appointment_time": "14:30"
}
```

### Existing SQLite databases

This demo does not use Alembic migrations. SQLAlchemy creates new tables but
does not add columns to an existing table. If `backend/dental_clinic.db` was
created with the previous schema, stop the backend and delete that file to let
the application regenerate the current structure. Deleting it also removes all
locally stored demo appointments.

### n8n troubleshooting

- Confirma que `backend/.env` existe y contiene una variable
  `N8N_WEBHOOK_URL` no vacía.
- Reinicia Uvicorn después de modificar `.env`; la configuración se carga al
  importar la aplicación.
- Consulta `GET /api/debug/config` para comprobar la configuración y el host
  sin revelar la URL completa.
- Ejecuta `POST /api/debug/test-n8n` para probar la conexión con un evento de
  diagnóstico que no contiene datos de pacientes.
- Verifica que el workflow esté **Published/Active** en n8n.
- Usa la **Production URL** para un workflow activo. Si utilizas la **Test URL**,
  activa primero **Listen for test event** en n8n.

La API estará disponible en `http://127.0.0.1:8000` y la documentación
interactiva en `http://127.0.0.1:8000/docs`. El archivo
`dental_clinic.db` se crea automáticamente en esta carpeta.

Opcionalmente se puede crear un archivo `.env` con:

```env
N8N_WEBHOOK_URL=https://example.com/webhook/appointment
```

Si la variable no existe o está vacía, no se realiza ninguna petición a n8n.

## Endpoints

- `GET /api/health`: comprueba el estado de la API.
- `POST /api/appointments`: crea una solicitud de cita.
- `GET /api/appointments`: lista las solicitudes de la más reciente a la más antigua.
- `GET /api/appointments/stats`: devuelve estadísticas resumidas.

### Ejemplo de creación

```json
{
  "full_name": "Laura Gómez",
  "email": "laura.demo@example.com",
  "phone": "+57 300 123 4567",
  "service": "Emergency care",
  "urgency": "High",
  "message": "I have strong dental pain and need an appointment."
}
```

La respuesta incluye `id`, `status`, `ai_classification` y `created_at`, además
de los datos enviados.

## n8n Webhook Integration

La integración con n8n es opcional. Para activarla, copia `.env.example` como
`.env` dentro de `backend` y configura la URL de tu instancia:

```env
N8N_WEBHOOK_URL=https://your-n8n-domain.com/webhook/portfolio-dental-appointment
```

El nombre recomendado para el workflow es
`PORTFOLIO_DENTAL_appointment_automation` y el webhook path recomendado es
`/webhook/portfolio-dental-appointment`.

Cada cita guardada genera un intento de envío con timeout de cinco segundos. La
cita permanece guardada y la API mantiene su respuesta normal cuando n8n no
está configurado, no responde o devuelve un error.

Ejemplo del payload enviado:

```json
{
  "event": "appointment.created",
  "source": "dental-clinic-ai-automation",
  "environment": "local-demo",
  "appointment": {
    "id": 1,
    "full_name": "Laura Gómez",
    "email": "laura.demo@example.com",
    "phone": "+57 300 123 4567",
    "service": "Emergency care",
    "urgency": "High",
    "message": "I have strong dental pain and need an appointment.",
    "status": "Pending",
    "ai_classification": "Emergency / High priority",
    "created_at": "2026-08-18T15:00:00"
  },
  "automation_context": {
    "recommended_action": "Immediate clinic follow-up",
    "priority": "high",
    "requires_human_review": true
  }
}
```
