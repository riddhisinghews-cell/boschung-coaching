import { configured, json, validateBooking, createBooking } from "../_lib/booking.js";
export async function onRequestPost({ request, env }) {
  if (!configured(env)) return json({ error: "Die Online-Buchung ist noch nicht freigeschaltet." }, 503);
  if (request.headers.get("Origin") !== new URL(request.url).origin ||
      !request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return json({ error: "Ungültige Anfrage." }, 403);
  }
  try {
    const raw = await request.text();
    if (raw.length > 12000) return json({ error: "Die Anfrage ist zu gross." }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ error: "Ungültige Angaben." }, 400); }
    if (!validateBooking(body)) return json({ error: "Bitte prüfen Sie Ihre Angaben und die Einwilligung." }, 400);
    const result = await createBooking(env, body);
    return json(result, result.status);
  } catch { return json({ error: "Die Buchung konnte nicht verlässlich abgeschlossen werden. Bitte kontaktieren Sie mich, bevor Sie erneut buchen." }, 502); }
}
