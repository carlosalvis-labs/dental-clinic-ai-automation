const API_BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

async function apiRequest(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options)
  } catch {
    throw new Error("Unable to connect to the API. Confirm that the backend is running.")
  }

  if (!response.ok) {
    let message = `API request failed with status ${response.status}.`
    try {
      const errorBody = await response.json()
      if (typeof errorBody.detail === "string") message = errorBody.detail
    } catch {
      // Keep the status-based message when the server does not return JSON.
    }
    throw new Error(message)
  }

  return response.json()
}

export function createAppointment(payload) {
  return apiRequest("/api/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
}

export function getAppointments() {
  return apiRequest("/api/appointments")
}

export function getAppointmentStats() {
  return apiRequest("/api/appointments/stats")
}

export function getDoctors() {
  return apiRequest("/api/doctors")
}

export function getDailyDashboard(date) {
  const query = date ? `?date=${encodeURIComponent(date)}` : ""
  return apiRequest(`/api/dashboard/daily${query}`)
}

export function healthCheck() {
  return apiRequest("/api/health")
}
