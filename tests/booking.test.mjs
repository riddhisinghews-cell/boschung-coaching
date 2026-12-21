import assert from "node:assert/strict";
import { test } from "node:test";
import { configured, swissDate, validMonth, validateBooking, createBooking } from "../functions/_lib/booking.js";
const env = { BOOKING_ENABLED: "true", CAL_API_KEY: "test-only", CAL_EVENT_TYPE_ID: "123" };
const start = new Date(Date.now() + 3 * 86400000).toISOString();
const day = swissDate(new Date(start));
const body = { firstName: "Test", lastName: "Person", email: "test@example.org", start, consent: true };
const response = (data, status = 200) => new Response(JSON.stringify(data), { status });
test("configuration, dates and validation", () => {
  assert.equal(configured({}), false);
  assert.equal(configured(env), true);
  assert.match(day, /^\d{4}-\d\d-\d\d$/);
  assert.equal(validMonth(day.slice(0, 7)), true);
  assert.equal(validMonth("2020-99"), false);
  assert.equal(validateBooking(body), true);
  assert.equal(validateBooking({ ...body, consent: false }), false);
  assert.equal(validateBooking({ ...body, email: "invalid" }), false);
  assert.equal(validateBooking({ ...body, start: "2000-01-01T00:00:00Z" }), false);
});
test("only provider-confirmed bookings are confirmed", async () => {
  for (const [providerStatus, expected] of [["accepted", "confirmed"], ["pending", "pending"]]) {
    let posts = 0;
    const fetcher = async (url, options) => {
      if (url.includes("/slots?")) return response({ status: "success", data: { [day]: [{ start }] } });
      posts++;
      assert.equal(JSON.parse(options.body).eventTypeId, 123);
      return response({ status: "success", data: { uid: "test", status: providerStatus, start } });
    };
    assert.equal((await createBooking(env, body, fetcher)).state, expected);
    assert.equal(posts, 1);
  }
});
test("unavailable slots never create a booking", async () => {
  let calls = 0;
  const result = await createBooking(env, body, async () => {
    calls++; return response({ status: "success", data: {} });
  });
  assert.equal(result.status, 409);
  assert.equal(calls, 1);
});
test("provider failures do not confirm", async () => {
  await assert.rejects(createBooking(env, body, async url => url.includes("/slots?")
    ? response({ status: "success", data: { [day]: [{ start }] } })
    : response({ status: "error" }, 500)));
});
