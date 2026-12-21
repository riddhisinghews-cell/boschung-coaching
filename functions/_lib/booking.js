const ZONE = "Europe/Zurich";
const API = "https://api.cal.com/v2/";

export function configured(env) {
  return env.BOOKING_ENABLED === "true" && Boolean(env.CAL_API_KEY) &&
    /^[1-9][0-9]*$/.test(env.CAL_EVENT_TYPE_ID || "");
}
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
export function swissDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = type => parts.find(item => item.type === type).value;
  return part("year") + "-" + part("month") + "-" + part("day");
}
export function validMonth(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || "")) return false;
  const now = swissDate().slice(0, 7);
  const limit = swissDate(new Date(Date.now() + 366 * 86400000)).slice(0, 7);
  return month >= now && month <= limit;
}
function nextMonth(month) {
  const [year, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(year, m, 1));
  return d.toISOString().slice(0, 10);
}
export async function slots(env, month, fetcher = fetch) {
  const query = new URLSearchParams({
    eventTypeId: env.CAL_EVENT_TYPE_ID, start: month + "-01",
    end: nextMonth(month), timeZone: ZONE
  });
  const response = await fetcher(API + "slots?" + query, {
    headers: { Authorization: "Bearer " + env.CAL_API_KEY, "cal-api-version": "2024-09-04" }
  });
  const result = await response.json();
  if (!response.ok || result.status !== "success" || !result.data) throw new Error("provider");
  const days = {};
  for (const [day, entries] of Object.entries(result.data)) {
    if (!day.startsWith(month + "-") || !Array.isArray(entries)) continue;
    const times = entries.map(item => typeof item === "string" ? item : item && item.start)
      .filter(start => typeof start === "string" && Number.isFinite(Date.parse(start)) &&
        Date.parse(start) > Date.now() && swissDate(new Date(start)) === day);
    if (times.length) days[day] = [...new Set(times)].sort();
  }
  return days;
}
export function validateBooking(body) {
  if (!body || typeof body !== "object") return false;
  const bounded = (v, max) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;
  return bounded(body.firstName, 80) && bounded(body.lastName, 80) &&
    bounded(body.email, 254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) &&
    (body.phone == null || (typeof body.phone === "string" && body.phone.length <= 40)) &&
    (body.message == null || (typeof body.message === "string" && body.message.length <= 2000)) &&
    body.consent === true && typeof body.start === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/.test(body.start) &&
    Number.isFinite(Date.parse(body.start)) && Date.parse(body.start) > Date.now();
}
export async function createBooking(env, body, fetcher = fetch) {
  const date = swissDate(new Date(body.start));
  if (!validMonth(date.slice(0, 7))) return { status: 400, error: "Bitte wählen Sie einen gültigen Termin." };
  const available = await slots(env, date.slice(0, 7), fetcher);
  if (!(available[date] || []).some(t => Date.parse(t) === Date.parse(body.start))) {
    return { status: 409, error: "Dieser Termin ist nicht mehr verfügbar. Bitte wählen Sie einen anderen." };
  }
  const attendee = {
    name: body.firstName.trim() + " " + body.lastName.trim(),
    email: body.email.trim(), timeZone: ZONE, language: "de"
  };
  if (body.phone && body.phone.trim()) attendee.phoneNumber = body.phone.trim();
  const payload = {
    eventTypeId: Number(env.CAL_EVENT_TYPE_ID), start: new Date(body.start).toISOString(),
    attendee, leadEnrichmentOptOut: true
  };
  if (body.message && body.message.trim()) payload.bookingFieldsResponses = { notes: body.message.trim() };
  const response = await fetcher(API + "bookings", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.CAL_API_KEY, "Content-Type": "application/json", "cal-api-version": "2024-08-13" },
    body: JSON.stringify(payload)
  });
  if (response.status === 409) return { status: 409, error: "Dieser Termin ist nicht mehr verfügbar. Bitte wählen Sie einen anderen." };
  const result = await response.json();
  if (!response.ok || result.status !== "success" || !result.data || !result.data.uid) throw new Error("provider");
  if (result.data.status === "accepted") return { status: 201, state: "confirmed", start: result.data.start || body.start };
  if (result.data.status === "pending") return { status: 201, state: "pending", start: result.data.start || body.start };
  throw new Error("provider");
}
