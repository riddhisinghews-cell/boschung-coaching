import { configured, json, validMonth, slots } from "../_lib/booking.js";
export async function onRequestGet({ request, env }) {
  if (!configured(env)) return json({ configured: false, days: {} });
  const month = new URL(request.url).searchParams.get("month");
  if (!validMonth(month)) return json({ error: "Ungültiger Monat." }, 400);
  try { return json({ configured: true, days: await slots(env, month) }); }
  catch { return json({ error: "Die Verfügbarkeit konnte nicht geladen werden." }, 502); }
}
