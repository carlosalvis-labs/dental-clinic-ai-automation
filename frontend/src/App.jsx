import { useEffect, useState } from 'react'
import './App.css'
import dentalHeader from "./assets/dental-header.jpg"
import dentalFlowLogo from "./assets/dentalflow-logo-transparent.png"
import N8nChatWidget from './components/N8nChatWidget'
import {
  createAppointment,
  getAppointments,
  getAppointmentStats,
  getDailyDashboard,
  getDoctors,
} from './services/api'

const services = ['Emergency care', 'Orthodontics', 'General dentistry', 'Dental cleaning']
const urgencies = ['High', 'Medium', 'Low']

const initialFormData = {
  full_name: '',
  email: '',
  phone: '',
  service: '',
  urgency: '',
  doctor_id: '',
  appointment_date: '',
  appointment_time: '',
  message: '',
}

const emptyStats = {
  total_requests: 0,
  urgent_cases: 0,
  pending_appointments: 0,
  total_doctors: 0,
  appointments_today: 0,
  ai_classified: 0,
}

const urgencyBadge = {
  High: 'border-rose-400/20 bg-rose-400/15 text-rose-300',
  Medium: 'border-amber-400/20 bg-amber-400/15 text-amber-300',
  Low: 'border-emerald-400/20 bg-emerald-400/15 text-emerald-300',
}

function localDateString() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

function navigateTo(path) {
  if (window.location.pathname !== path) window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function AppNavigation({ dashboard = false, theme = 'dark', onToggleTheme }) {
  return (
    <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-8">
      <button type="button" onClick={() => navigateTo('/')} className="flex items-center gap-3 text-left">
        <img src={dentalFlowLogo} alt="DentalFlow AI logo" className="h-12 w-12 object-contain drop-shadow-lg" />
        <span>
          <span className="block text-xs font-semibold uppercase tracking-[0.3em] text-cyan-300">DentalFlow AI</span>
          <span className="mt-1 block font-bold text-white">Automation Platform</span>
        </span>
      </button>
      <div className="flex items-center gap-2">
        {onToggleTheme && <button type="button" onClick={onToggleTheme} className="rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20" aria-label="Toggle color theme">{theme === 'dark' ? '☀ Light' : '☾ Dark'}</button>}
        <button
          type="button"
          onClick={() => navigateTo(dashboard ? '/' : '/dashboard')}
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-cyan-400/40 hover:bg-cyan-400/10"
        >
          {dashboard ? 'Back to landing' : 'View admin dashboard'}
        </button>
      </div>
    </nav>
  )
}

function AppointmentForm() {
  const [formData, setFormData] = useState(initialFormData)
  const [doctors, setDoctors] = useState([])
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let active = true
    getDoctors()
      .then((data) => { if (active) setDoctors(data) })
      .catch((error) => { if (active) setMessage({ type: 'error', text: error.message }) })
      .finally(() => { if (active) setIsLoadingDoctors(false) })
    return () => { active = false }
  }, [])

  const getExpectedSpecialty = (service) => ({
    'Emergency care': 'Emergency Care',
    Orthodontics: 'Orthodontics',
    'General dentistry': 'General Dentistry',
    'Dental cleaning': 'Dental Cleaning',
  })[service] || null

  const expectedSpecialty = getExpectedSpecialty(formData.service)
  const filteredDoctors = expectedSpecialty
    ? doctors.filter((doctor) => doctor.specialty === expectedSpecialty)
    : doctors

  const handleChange = ({ target: { name, value } }) => {
    setFormData((current) => ({
      ...current,
      [name]: value,
      ...(name === 'service' ? { doctor_id: '' } : {}),
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setMessage(null)
    if (Object.values(formData).some((value) => !String(value).trim())) {
      setMessage({ type: 'error', text: 'Please complete all required fields.' })
      return
    }

    const selectedDoctor = doctors.find((doctor) => doctor.id === Number(formData.doctor_id))
    if (!selectedDoctor || selectedDoctor.specialty !== getExpectedSpecialty(formData.service)) {
      setMessage({ type: 'error', text: 'Selected doctor does not match the requested service.' })
      return
    }

    setIsSubmitting(true)
    try {
      await createAppointment({ ...formData, doctor_id: Number(formData.doctor_id) })
      setFormData(initialFormData)
      setMessage({ type: 'success', text: 'Appointment request submitted successfully.' })
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Unable to submit the appointment request.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const fieldClass = 'rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/60'

  return (
    <form onSubmit={handleSubmit} className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl shadow-slate-950/30 sm:p-8">
      <div className="mb-6"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-300">Appointment request</p><h3 className="mt-2 text-2xl font-bold">Plan your visit</h3></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <input name="full_name" value={formData.full_name} onChange={handleChange} required className={fieldClass} placeholder="Full name" />
        <input name="email" type="email" value={formData.email} onChange={handleChange} required className={fieldClass} placeholder="Email" />
        <input name="phone" type="tel" value={formData.phone} onChange={handleChange} required className={fieldClass} placeholder="Phone" />
        <select name="service" value={formData.service} onChange={handleChange} required className={fieldClass}><option value="" disabled>Select service</option>{services.map((service) => <option key={service}>{service}</option>)}</select>
        <select name="urgency" value={formData.urgency} onChange={handleChange} required className={fieldClass}><option value="" disabled>Select urgency</option>{urgencies.map((urgency) => <option key={urgency}>{urgency}</option>)}</select>
        <div>
          <select name="doctor_id" value={formData.doctor_id} onChange={handleChange} required disabled={isLoadingDoctors || !formData.service || filteredDoctors.length === 0} className={`${fieldClass} w-full disabled:cursor-not-allowed disabled:opacity-60`}>
            <option value="" disabled>
              {isLoadingDoctors
                ? 'Loading doctors...'
                : !formData.service
                  ? 'Select a service first'
                  : filteredDoctors.length === 0
                    ? 'No doctors available for this service'
                    : 'Select doctor'}
            </option>
            {formData.service && filteredDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.full_name} — {doctor.specialty}</option>)}
          </select>
          <p className="mt-2 px-1 text-xs text-slate-500">Doctors are filtered based on the selected service.</p>
        </div>
        <input name="appointment_date" type="date" min={localDateString()} value={formData.appointment_date} onChange={handleChange} required className={fieldClass} />
        <input name="appointment_time" type="time" value={formData.appointment_time} onChange={handleChange} required className={fieldClass} />
        <textarea name="message" value={formData.message} onChange={handleChange} required className={`${fieldClass} min-h-32 sm:col-span-2`} placeholder="Describe your request" />
      </div>
      {message && <p role="status" className={`mt-4 rounded-xl border px-4 py-3 text-sm ${message.type === 'success' ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200' : 'border-rose-400/25 bg-rose-400/10 text-rose-200'}`}>{message.text}</p>}
      <button disabled={isSubmitting || isLoadingDoctors} className="mt-5 w-full rounded-xl bg-cyan-400 px-6 py-3.5 font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? 'Submitting request...' : 'Request appointment'}</button>
    </form>
  )
}

function LandingPage({ theme, onToggleTheme }) {
  return (
    <main className={`min-h-screen ${theme === 'dark' ? 'bg-slate-950 text-white' : 'landing-light bg-slate-100 text-slate-900'}`}>
      <header id="automation" className="landing-theme-header relative h-[600px] w-full overflow-hidden">
        <img src={dentalHeader} alt="Modern automated dental clinic" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/75 to-slate-950/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/35" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
          <nav className="flex items-center justify-between gap-4 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 shadow-2xl shadow-slate-950/30 backdrop-blur-xl sm:px-5">
            <button type="button" onClick={() => navigateTo('/')} className="flex min-w-0 items-center gap-3 text-left">
              <img src={dentalFlowLogo} alt="DentalFlow AI logo" className="h-11 w-11 shrink-0 object-contain drop-shadow-lg" />
              <span className="min-w-0">
                <span className="block truncate text-base font-bold text-white">DentalFlow AI</span>
                <span className="hidden truncate text-xs text-slate-300 sm:block">Smart Appointments &amp; Automation</span>
              </span>
            </button>

            <div className="hidden items-center gap-7 text-sm font-medium text-slate-200 lg:flex">
              <button type="button" onClick={() => navigateTo('/')} className="transition hover:text-cyan-300">Inicio</button>
              <a href="#services" className="transition hover:text-cyan-300">Servicios</a>
              <a href="#automation" className="transition hover:text-cyan-300">Automatización</a>
              <button type="button" onClick={() => navigateTo('/dashboard')} className="transition hover:text-cyan-300">Dashboard</button>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={onToggleTheme} className="rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20" aria-label="Toggle color theme">{theme === 'dark' ? '☀' : '☾'}</button>
              <a href="#appointment" className="rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300 sm:px-5">Reservar cita</a>
            </div>
          </nav>

          <div className="max-w-3xl pt-24 sm:pt-28 lg:pt-32">
            <span className="inline-flex rounded-full border border-cyan-300/30 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-100 backdrop-blur-md sm:text-sm">Clínica dental + automatización inteligente</span>
            <h1 className="mt-5 max-w-3xl text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">Gestiona citas dentales con una experiencia moderna y automatizada</h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">Plataforma demo para agendamiento, clasificación de solicitudes, panel operativo y automatización con IA y n8n.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#appointment" className="rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300">Solicitar cita</a>
              <button type="button" onClick={() => navigateTo('/dashboard')} className="rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/20">Ver dashboard</button>
            </div>
          </div>
        </div>
      </header>

      <section id="services" className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-300">Clinical services</p><h2 className="mt-3 text-3xl font-bold">Care matched to every request</h2>
        <div className="mt-9 grid gap-5 md:grid-cols-2 lg:grid-cols-4">{services.map((service, index) => <article key={service} className="rounded-2xl border border-white/10 bg-white/5 p-6"><span className="text-sm font-semibold text-violet-300">0{index + 1}</span><h3 className="mt-4 text-lg font-bold">{service}</h3><p className="mt-2 text-sm leading-6 text-slate-400">Specialized intake and automated routing to the right clinical workflow.</p></article>)}</div>
      </section>

      <section id="appointment" className="border-y border-white/5 bg-slate-900/40">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <div><p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-300">Your healthiest smile starts here</p><h2 className="mt-3 text-4xl font-bold">Ready to book your next dental visit?</h2><p className="mt-5 leading-7 text-slate-300">Getting the dental care you need should feel simple, comfortable and completely transparent. Choose the service that fits your needs, select your preferred specialist and reserve the date and time that work best for you.</p><p className="mt-4 leading-7 text-slate-400">Once your request is submitted, our intelligent workflow securely organizes your information, identifies its priority and helps the clinic prepare the right follow-up. It only takes a few moments to take the first step toward a healthier, more confident smile.</p><div className="mt-7 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">{['Choose your specialist', 'Pick a convenient time', 'Receive faster follow-up'].map((benefit, index) => <div key={benefit} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-slate-300"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-400/15 text-xs font-bold text-cyan-300">{index + 1}</span>{benefit}</div>)}</div></div>
          <AppointmentForm />
        </div>
      </section>

      <section id="location" className="relative overflow-hidden py-20">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-cyan-500/5 via-transparent to-violet-500/10" />
        <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-300">Ubicación</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">Encuentra nuestra clínica</h2><p className="mt-3 max-w-2xl text-slate-400">Visítanos en Bogotá. Consulta el mapa, planifica tu ruta y agenda tu cita con anticipación.</p></div>
            <a href="https://www.google.com/maps/search/?api=1&query=Bogota%2C%20Colombia" target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 px-5 py-3 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/20">Abrir en Google Maps ↗</a>
          </div>

          <div className="group relative left-1/2 w-screen -translate-x-1/2 overflow-hidden border-y border-white/15 bg-white/5 shadow-[0_35px_100px_-35px_rgba(6,182,212,0.45)] backdrop-blur-xl">
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-slate-950/45 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-cyan-950/25 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-violet-950/30 to-transparent" />
            <iframe
              title="DentalFlow AI clinic location in Bogotá"
              src="https://www.google.com/maps?q=Bogota%2C%20Colombia&z=13&output=embed"
              className="block h-[420px] w-full border-0 saturate-75 transition duration-500 group-hover:saturate-100 sm:h-[500px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <div className="map-theme-label pointer-events-none absolute bottom-6 left-6 z-20 rounded-2xl border border-white/20 bg-slate-950/75 px-5 py-4 text-white shadow-xl backdrop-blur-xl">
              <p className="text-sm font-bold">DentalFlow AI Clinic</p><p className="mt-1 text-xs text-slate-300">Bogotá, Colombia</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="landing-footer relative overflow-hidden border-t border-white/10 bg-slate-950 text-white">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-cyan-500/10 via-transparent to-violet-500/10" />
        <div className="relative mx-auto max-w-7xl px-6 py-14 lg:px-8">
          <div className="grid gap-10 border-b border-white/10 pb-12 md:grid-cols-2 lg:grid-cols-[1.5fr_0.8fr_0.8fr_1fr]">
            <div>
              <button type="button" onClick={() => navigateTo('/')} className="flex items-center gap-3 text-left">
                <img src={dentalFlowLogo} alt="DentalFlow AI logo" className="h-14 w-14 object-contain drop-shadow-lg" />
                <span><span className="block text-lg font-bold">DentalFlow AI</span><span className="mt-1 block text-xs text-slate-400">Smart Appointments &amp; Automation</span></span>
              </button>
              <p className="mt-5 max-w-sm text-sm leading-6 text-slate-400">A modern dental scheduling experience connecting patients, doctors and intelligent clinic operations in one reliable platform.</p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Platform operational</div>
            </div>

            <div><h3 className="text-sm font-semibold uppercase tracking-wider text-white">Explore</h3><div className="mt-5 space-y-3 text-sm text-slate-400"><a href="#services" className="block transition hover:text-cyan-300">Services</a><a href="#appointment" className="block transition hover:text-cyan-300">Book an appointment</a><a href="#location" className="block transition hover:text-cyan-300">Location</a></div></div>

            <div><h3 className="text-sm font-semibold uppercase tracking-wider text-white">Platform</h3><div className="mt-5 space-y-3 text-sm text-slate-400"><button type="button" onClick={() => navigateTo('/dashboard')} className="block transition hover:text-cyan-300">Admin dashboard</button><a href="#automation" className="block transition hover:text-cyan-300">Automation</a><span className="block">AI classification</span></div></div>

            <div><h3 className="text-sm font-semibold uppercase tracking-wider text-white">Visit us</h3><div className="mt-5 space-y-3 text-sm leading-6 text-slate-400"><p>Bogotá, Colombia</p><p>Monday–Friday<br />8:00 AM–6:00 PM</p><a href="https://www.google.com/maps/search/?api=1&query=Bogota%2C%20Colombia" target="_blank" rel="noreferrer" className="inline-block font-semibold text-cyan-300 transition hover:text-cyan-200">Get directions ↗</a></div></div>
          </div>

          <div className="flex flex-col gap-4 pt-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><p>© {new Date().getFullYear()} DentalFlow AI. Demo healthcare automation platform.</p><div className="flex flex-wrap gap-5"><span>Privacy-first design</span><span>Powered by FastAPI · SQLite · n8n</span></div></div>
        </div>
      </footer>
      <N8nChatWidget />
    </main>
  )
}

function DashboardMetrics({ stats }) {
  const metrics = [
    ['Total Requests', stats.total_requests ?? 0, 'text-cyan-300'],
    ['Urgent Cases', stats.urgent_cases ?? 0, 'text-rose-300'],
    ['Pending Appointments', stats.pending_appointments ?? 0, 'text-amber-300'],
    ['Total Doctors', stats.total_doctors ?? 0, 'text-emerald-300'],
    ['Appointments Today', stats.appointments_today ?? 0, 'text-blue-300'],
    ['AI Classified', stats.ai_classified ?? 0, 'text-violet-300'],
  ]
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">{metrics.map(([label, value, color]) => <article key={label} className="rounded-2xl border border-white/10 bg-white/5 p-5"><p className={`text-3xl font-bold ${color}`}>{value}</p><p className="mt-2 text-sm text-slate-400">{label}</p></article>)}</div>
}

function DoctorDailySchedule({ doctors }) {
  return (
    <section className="mt-8"><div className="mb-5"><h2 className="text-2xl font-bold">Doctor Daily Schedule</h2><p className="mt-1 text-sm text-slate-400">Appointments organized by active clinician</p></div>
      <div className="grid gap-6 [perspective:1200px] xl:grid-cols-2">{doctors.map((doctor) => <article key={doctor.doctor_id} className="doctor-glass-card group relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-white/15 via-white/5 to-cyan-400/5 p-6 shadow-[0_25px_70px_-30px_rgba(6,182,212,0.45)] backdrop-blur-xl transition duration-500 [transform-style:preserve-3d] hover:-translate-y-2 hover:border-cyan-300/30 hover:shadow-[0_35px_90px_-28px_rgba(124,58,237,0.5)]">
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-cyan-400/10 blur-3xl transition group-hover:bg-violet-400/15" />
        <div className="relative flex flex-col gap-3 border-b border-white/10 pb-5 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-400 to-violet-500 text-sm font-black text-white shadow-lg shadow-cyan-500/20">{doctor.doctor_name.split(' ').slice(0, 2).map((part) => part[0]).join('')}</span><div><h3 className="text-xl font-semibold">{doctor.doctor_name}</h3><p className="mt-1 text-sm text-cyan-300">{doctor.specialty}</p></div></div></div><span className="rounded-full border border-violet-400/15 bg-violet-400/10 px-3 py-1 text-sm text-violet-300 backdrop-blur">{doctor.appointments_count} appointments</span></div>
        {doctor.appointments.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">No appointments scheduled for this date.</p> : <div className="mt-4 space-y-3">{doctor.appointments.map((appointment) => <div key={appointment.id} className="rounded-2xl border border-white/5 bg-slate-950/50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold text-white">{appointment.patient_name}</p><p className="mt-1 text-sm text-slate-400">{appointment.appointment_time || 'Time pending'} · {appointment.service}</p></div><span className={`rounded-full border px-3 py-1 text-xs font-semibold ${urgencyBadge[appointment.urgency] || 'border-white/10 text-slate-300'}`}>{appointment.urgency}</span></div><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-lg bg-cyan-400/10 px-2.5 py-1 text-xs text-cyan-300">{appointment.status}</span><span className="rounded-lg bg-violet-400/10 px-2.5 py-1 text-xs text-violet-300">{appointment.ai_classification}</span></div></div>)}</div>}
      </article>)}</div>
    </section>
  )
}

function RecentAppointmentsTable({ appointments, onSelectPatient }) {
  return (
    <section className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-white/5"><div className="border-b border-white/10 p-6"><h2 className="text-2xl font-bold">Latest Requests</h2><p className="mt-1 text-sm text-slate-400">Recent patient intake across all doctors</p></div>
      {appointments.length === 0 ? <p className="p-12 text-center text-slate-400">No appointment requests yet. Submit a demo request to populate the dashboard.</p> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-500"><tr>{['Patient', 'Doctor', 'Date', 'Time', 'Service', 'Urgency', 'Status', 'AI Classification'].map((heading) => <th key={heading} className="whitespace-nowrap px-5 py-4">{heading}</th>)}</tr></thead><tbody className="divide-y divide-white/10">{appointments.map((appointment) => <tr key={appointment.id} tabIndex={0} role="button" onClick={() => onSelectPatient(appointment)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelectPatient(appointment) } }} className="cursor-pointer transition hover:bg-cyan-400/5 focus:bg-cyan-400/10 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-cyan-400/40"><td className="whitespace-nowrap px-5 py-4 font-semibold text-white transition group-hover:text-cyan-300">{appointment.full_name}</td><td className="min-w-52 px-5 py-4"><p className="text-slate-200">{appointment.doctor?.full_name || (appointment.doctor_id ? `Doctor #${appointment.doctor_id}` : 'Unassigned')}</p>{appointment.doctor?.specialty && <p className="mt-1 text-xs text-slate-500">{appointment.doctor.specialty}</p>}</td><td className="whitespace-nowrap px-5 py-4 text-slate-300">{appointment.appointment_date || 'Not scheduled'}</td><td className="whitespace-nowrap px-5 py-4 text-slate-300">{appointment.appointment_time || '—'}</td><td className="whitespace-nowrap px-5 py-4 text-slate-300">{appointment.service}</td><td className="px-5 py-4"><span className={`rounded-full border px-3 py-1 text-xs font-semibold ${urgencyBadge[appointment.urgency] || 'border-white/10 text-slate-300'}`}>{appointment.urgency}</span></td><td className="px-5 py-4"><span className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">{appointment.status}</span></td><td className="min-w-56 px-5 py-4"><span className="rounded-lg bg-violet-400/10 px-3 py-1.5 text-xs text-violet-300">{appointment.ai_classification}</span></td></tr>)}</tbody></table></div>}
    </section>
  )
}

function DashboardSidebar({ stats, appointments, daily, onOpenPatients }) {
  const uniquePatients = new Set(
    appointments.map((appointment) => appointment.email?.toLowerCase()).filter(Boolean),
  ).size
  const items = [
    ['OV', 'Overview', null, '#overview'],
    ['PA', 'Patients', uniquePatients, null],
    ['DR', 'Doctors', stats.total_doctors ?? 0, '#schedule'],
    ['AP', 'Appointments', stats.total_requests ?? 0, '#appointments'],
    ['DS', 'Daily Schedule', daily?.total_appointments ?? 0, '#schedule'],
    ['AI', 'Automation', 'Live', '#overview'],
  ]

  return (
    <aside className="w-full shrink-0 lg:sticky lg:top-6 lg:w-72 lg:self-start">
      <div className="overflow-hidden rounded-3xl border border-white/15 bg-slate-950/70 shadow-2xl shadow-slate-950/40 backdrop-blur-xl">
        <div className="border-b border-white/10 bg-gradient-to-br from-cyan-400/10 to-violet-500/10 p-5">
          <div className="flex items-center gap-3">
            <img src={dentalFlowLogo} alt="DentalFlow AI logo" className="h-11 w-11 object-contain drop-shadow-lg" />
            <div><p className="font-bold">DentalFlow AI</p><p className="text-xs text-slate-400">Clinic management</p></div>
          </div>
        </div>
        <nav className="grid gap-1 p-3 sm:grid-cols-2 lg:block">
          {items.map(([icon, label, count, href], index) => {
            const content = <><span className={`flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold ${index === 0 ? 'bg-cyan-400 text-slate-950' : 'border border-white/10 bg-white/5 text-slate-400'}`}>{icon}</span><span className="flex-1 font-medium">{label}</span>{count !== null && <span className="rounded-lg bg-white/5 px-2 py-1 text-xs text-slate-400">{count}</span>}</>
            const className = `flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${index === 0 ? 'bg-cyan-400/10 text-cyan-200' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`
            return href ? <a key={label} href={href} className={className}>{content}</a> : <button key={label} type="button" onClick={onOpenPatients} className={className}>{content}</button>
          })}
        </nav>
        <div className="border-t border-white/10 p-4">
          <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/5 p-4"><p className="flex items-center gap-2 text-sm font-semibold text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Systems operational</p><p className="mt-2 text-xs leading-5 text-slate-500">FastAPI, SQLite and n8n are connected.</p></div>
          <button type="button" onClick={() => navigateTo('/')} className="mt-3 w-full rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/5 hover:text-white">Back to landing</button>
        </div>
      </div>
    </aside>
  )
}

function PatientsModal({ appointments, onClose }) {
  const patientsByContact = new Map()
  appointments.forEach((appointment) => {
    const key = appointment.email?.toLowerCase() || appointment.phone || appointment.full_name
    const existing = patientsByContact.get(key)
    if (existing) existing.appointments.push(appointment)
    else patientsByContact.set(key, { ...appointment, appointments: [appointment] })
  })
  const patients = Array.from(patientsByContact.values())

  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  return (
    <div className="patients-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-md sm:p-6" onMouseDown={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="patients-modal-title" onMouseDown={(event) => event.stopPropagation()} className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-950/95 shadow-[0_40px_120px_-25px_rgba(6,182,212,0.5)] backdrop-blur-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-gradient-to-r from-cyan-400/10 to-violet-500/10 p-5 sm:p-7">
          <div><p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">Patient directory</p><h2 id="patients-modal-title" className="mt-2 text-2xl font-bold text-white sm:text-3xl">Clinic Patients</h2><p className="mt-2 text-sm text-slate-400">Contact details and appointment activity across the clinic.</p></div>
          <button type="button" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xl text-slate-300 transition hover:bg-rose-400/15 hover:text-rose-300" aria-label="Close patient directory">×</button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-7">
          {patients.length === 0 ? <div className="rounded-2xl border border-dashed border-white/15 p-12 text-center text-slate-400">No patients have submitted appointment requests yet.</div> : <div className="grid gap-4 md:grid-cols-2">{patients.map((patient) => {
            const latest = patient.appointments[0]
            return <article key={patient.email || patient.phone || patient.full_name} className="group rounded-2xl border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-cyan-400/25 hover:bg-white/10">
              <div className="flex items-start gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 font-black text-white shadow-lg shadow-cyan-500/20">{patient.full_name.split(' ').slice(0, 2).map((part) => part[0]).join('')}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="truncate text-lg font-semibold text-white">{patient.full_name}</h3><span className="rounded-full bg-violet-400/10 px-2.5 py-1 text-xs text-violet-300">{patient.appointments.length} request{patient.appointments.length === 1 ? '' : 's'}</span></div><p className="mt-2 truncate text-sm text-slate-400">{patient.email}</p><p className="mt-1 text-sm text-slate-400">{patient.phone}</p></div></div>
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-sm"><div><p className="text-xs text-slate-500">Latest service</p><p className="mt-1 font-medium text-slate-200">{latest.service}</p></div><div><p className="text-xs text-slate-500">Doctor</p><p className="mt-1 font-medium text-slate-200">{latest.doctor?.full_name || (latest.doctor_id ? `Doctor #${latest.doctor_id}` : 'Unassigned')}</p></div><div><p className="text-xs text-slate-500">Scheduled</p><p className="mt-1 font-medium text-slate-200">{latest.appointment_date || 'Pending'} {latest.appointment_time || ''}</p></div><div><p className="text-xs text-slate-500">Status</p><span className="mt-1 inline-flex rounded-full bg-cyan-400/10 px-2.5 py-1 text-xs font-semibold text-cyan-300">{latest.status}</span></div></div>
            </article>
          })}</div>}
        </div>
      </section>
    </div>
  )
}

function PatientDetailModal({ appointment, onClose }) {
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  const details = [
    ['Email', appointment.email || 'Not provided'],
    ['Phone', appointment.phone || 'Not provided'],
    ['Doctor', appointment.doctor?.full_name || (appointment.doctor_id ? `Doctor #${appointment.doctor_id}` : 'Unassigned')],
    ['Specialty', appointment.doctor?.specialty || 'Not available'],
    ['Service', appointment.service],
    ['Scheduled date', appointment.appointment_date || 'Not scheduled'],
    ['Scheduled time', appointment.appointment_time || 'Not scheduled'],
    ['AI classification', appointment.ai_classification],
  ]

  return (
    <div className="patients-modal-backdrop fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-md sm:p-6" onMouseDown={onClose}>
      <article role="dialog" aria-modal="true" aria-labelledby="patient-detail-title" onMouseDown={(event) => event.stopPropagation()} className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-slate-950/95 p-5 shadow-[0_40px_120px_-25px_rgba(124,58,237,0.55)] backdrop-blur-2xl sm:p-8">
        <button type="button" onClick={onClose} className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xl text-slate-300 hover:bg-rose-400/15 hover:text-rose-300" aria-label="Close patient details">×</button>
        <div className="flex flex-col gap-5 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-cyan-400 to-violet-500 text-2xl font-black text-white shadow-xl shadow-cyan-500/20">{appointment.full_name.split(' ').slice(0, 2).map((part) => part[0]).join('')}</span>
          <div className="pr-12"><p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">Patient profile</p><h2 id="patient-detail-title" className="mt-2 text-2xl font-bold text-white sm:text-3xl">{appointment.full_name}</h2><div className="mt-3 flex flex-wrap gap-2"><span className={`rounded-full border px-3 py-1 text-xs font-semibold ${urgencyBadge[appointment.urgency] || 'border-white/10 text-slate-300'}`}>{appointment.urgency} urgency</span><span className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-300">{appointment.status}</span></div></div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">{details.map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4"><p className="text-xs uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 break-words font-medium text-slate-200">{value}</p></div>)}</div>
        <div className="mt-5 rounded-2xl border border-violet-400/15 bg-violet-400/5 p-5"><p className="text-xs uppercase tracking-wider text-violet-300">Patient message</p><p className="mt-3 leading-7 text-slate-300">{appointment.message || 'No additional message provided.'}</p></div>
      </article>
    </div>
  )
}

function DashboardPage({ theme, onToggleTheme }) {
  const [selectedDate, setSelectedDate] = useState(localDateString())
  const [daily, setDaily] = useState(null)
  const [stats, setStats] = useState(emptyStats)
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showPatients, setShowPatients] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([getDailyDashboard(selectedDate), getAppointmentStats(), getAppointments()])
      .then(([dailyData, statsData, appointmentData]) => { if (active) { setDaily(dailyData); setStats(statsData); setAppointments(appointmentData); setError('') } })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [selectedDate])

  return (
    <main className={`relative min-h-screen overflow-hidden text-white ${theme === 'dark' ? 'bg-slate-950' : 'dashboard-light bg-slate-100'}`}>
      <div className="fixed inset-0"><img src={dentalHeader} alt="" className={`h-full w-full object-cover ${theme === 'dark' ? 'opacity-20' : 'opacity-10'}`} /><div className={`absolute inset-0 ${theme === 'dark' ? 'bg-gradient-to-br from-slate-950/95 via-slate-950/90 to-violet-950/85' : 'bg-gradient-to-br from-slate-100/95 via-cyan-50/90 to-violet-100/85'}`} /></div>
      <header className="dashboard-theme-header relative z-10 h-[220px] overflow-hidden border-b border-white/10">
        <img src={dentalHeader} alt="Modern DentalFlow AI clinic" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/70 to-violet-950/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/30" />
        <div className="relative z-10"><AppNavigation dashboard theme={theme} onToggleTheme={onToggleTheme} /></div>
        <div className="relative z-10 mx-auto max-w-7xl px-6 pt-5 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-300">DentalFlow AI</p>
          <p className="mt-2 text-xl font-bold text-white sm:text-2xl">Intelligent clinic operations</p>
        </div>
      </header>
      <div className="relative z-10 mx-auto flex max-w-[1800px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:items-start lg:px-8">
        <DashboardSidebar stats={stats} appointments={appointments} daily={daily} onOpenPatients={() => setShowPatients(true)} />
        <div className="min-w-0 flex-1 rounded-3xl border border-white/10 bg-slate-950/45 p-5 shadow-2xl shadow-slate-950/30 backdrop-blur-md sm:p-7">
          <div id="overview" className="mb-8 scroll-mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-300">Admin workspace</p><h1 className="mt-3 text-3xl font-bold sm:text-4xl">Clinic Operations Dashboard</h1><p className="mt-2 text-slate-400">Daily schedule and automation overview</p></div><div className="flex flex-wrap items-center gap-3"><span className={`rounded-full border px-4 py-2 text-sm ${error ? 'border-rose-400/20 bg-rose-400/10 text-rose-300' : 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300'}`}>● {error ? 'API Offline' : 'API Online'}</span><span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-300">● n8n Connected</span></div></div>
          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">Schedule date</p><p className="text-sm text-slate-500">Select a day to review each doctor's agenda</p></div><input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="rounded-xl border border-white/10 bg-slate-950 px-4 py-3 outline-none focus:border-cyan-400/60" /></div>
          {loading ? <div className="rounded-3xl border border-white/10 bg-white/5 p-10 text-slate-400">Loading clinic operations...</div> : error ? <div role="alert" className="rounded-3xl border border-rose-400/25 bg-rose-400/10 p-6 text-rose-200">Unable to load dashboard data. {error}</div> : <><DashboardMetrics stats={stats} /><div id="schedule" className="scroll-mt-6"><DoctorDailySchedule doctors={daily?.doctors || []} /></div><div id="appointments" className="scroll-mt-6"><RecentAppointmentsTable appointments={appointments} onSelectPatient={setSelectedPatient} /></div></>}
        </div>
      </div>
      {showPatients && <PatientsModal appointments={appointments} onClose={() => setShowPatients(false)} />}
      {selectedPatient && <PatientDetailModal appointment={selectedPatient} onClose={() => setSelectedPatient(null)} />}
    </main>
  )
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [theme, setTheme] = useState(() => localStorage.getItem('dentalflow-theme') || 'dark')
  useEffect(() => {
    const handleLocationChange = () => setPath(window.location.pathname)
    window.addEventListener('popstate', handleLocationChange)
    return () => window.removeEventListener('popstate', handleLocationChange)
  }, [])
  const toggleTheme = () => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      localStorage.setItem('dentalflow-theme', next)
      return next
    })
  }
  return path === '/dashboard' ? <DashboardPage theme={theme} onToggleTheme={toggleTheme} /> : <LandingPage theme={theme} onToggleTheme={toggleTheme} />
}

export default App
