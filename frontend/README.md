# Dental Clinic AI Automation Frontend

Responsive healthtech landing page with a real appointment form and operational
dashboard connected to the Dental Clinic AI Automation FastAPI backend.

## Stack

- React
- Vite
- Tailwind CSS
- Native Fetch API

## Installation and development

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in the browser.

## API configuration

The frontend uses `http://127.0.0.1:8000` by default. To use another API URL,
copy `.env.example` to `.env` and update:

```env
VITE_API_URL=http://127.0.0.1:8000
```

The FastAPI backend must be running on port `8000` before loading or submitting
dashboard data:

```powershell
cd ..\backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

## Production build

```bash
npm run build
```
