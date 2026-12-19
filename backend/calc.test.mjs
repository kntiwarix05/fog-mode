import { test } from "node:test";
import assert from "node:assert/strict";
import { assess, validateInput, parseTime, formatClock } from "./calc.mjs";
import { handler } from "./handler.mjs";

const base = { arrival: "18:00", departure: "18:30", platformMinutes: 5, delayMinutes: 0 };
const run = (over) => {
  const r = assess({ ...base, ...over });
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.result;
};

test("parseTime accepts valid and rejects malformed times", () => {
  assert.equal(parseTime("00:00"), 0);
  assert.equal(parseTime("23:59"), 1439);
  for (const bad of ["24:00", "9:30", "12:60", "abc", "", null, 1230]) assert.equal(parseTime(bad), null);
});

test("formatClock wraps past midnight", () => {
  assert.deepEqual(formatClock(1450), { time: "00:10", dayOffset: 1 });
  assert.deepEqual(formatClock(60), { time: "01:00", dayOffset: 0 });
});

test("zero delay with ample buffer is Safe", () => {
  const r = run({});
  assert.equal(r.outcome, "Safe");
  assert.equal(r.scheduledTransferMinutes, 30);
  assert.equal(r.availableMinutes, 30);
  assert.equal(r.bufferMinutes, 25);
  assert.equal(r.delayedArrival, "18:00");
});

test("boundary: buffer of exactly 5 is Safe, 4 is At risk, 0 is At risk, -1 is Missed", () => {
  assert.equal(run({ delayMinutes: 20 }).outcome, "Safe"); // buffer 5
  assert.equal(run({ delayMinutes: 21 }).outcome, "At risk"); // buffer 4
  assert.equal(run({ delayMinutes: 25 }).outcome, "At risk"); // buffer 0
  assert.equal(run({ delayMinutes: 26 }).outcome, "Missed"); // buffer -1
});

test("delay larger than the whole transfer is Missed with negative available time", () => {
  const r = run({ delayMinutes: 45 });
  assert.equal(r.outcome, "Missed");
  assert.equal(r.availableMinutes, -15);
  assert.equal(r.bufferMinutes, -20);
});

test("journey crossing midnight: 23:50 arrival, 00:10 departure", () => {
  const r = run({ arrival: "23:50", departure: "00:10", platformMinutes: 6, delayMinutes: 12 });
  assert.equal(r.scheduledTransferMinutes, 20);
  assert.equal(r.delayedArrival, "00:02");
  assert.equal(r.delayedArrivalDayOffset, 1);
  assert.equal(r.availableMinutes, 8);
  assert.equal(r.bufferMinutes, 2);
  assert.equal(r.outcome, "At risk");
});

test("delay that pushes arrival past midnight still computes against a post-midnight departure", () => {
  const r = run({ arrival: "23:30", departure: "00:40", platformMinutes: 5, delayMinutes: 50 });
  assert.equal(r.delayedArrival, "00:20");
  assert.equal(r.bufferMinutes, 15);
  assert.equal(r.outcome, "Safe");
});

test("departure equal to arrival means a zero-minute connection, not 24 hours", () => {
  const r = run({ arrival: "10:00", departure: "10:00", platformMinutes: 0 });
  assert.equal(r.scheduledTransferMinutes, 0);
  assert.equal(r.bufferMinutes, 0);
  assert.equal(r.outcome, "At risk");
});

test("next service suggestion: catchable after a miss, across midnight", () => {
  const r = run({ arrival: "23:50", departure: "00:10", laterDeparture: "00:40", platformMinutes: 6, delayMinutes: 25 });
  assert.equal(r.outcome, "Missed");
  assert.equal(r.nextService.departure, "00:40");
  assert.equal(r.nextService.departureDayOffset, 1);
  assert.equal(r.nextService.bufferMinutes, 50 - 25 - 6);
  assert.equal(r.nextService.catchable, true);
});

test("next service is also reported as missed when the delay is too long", () => {
  const r = run({ laterDeparture: "18:45", delayMinutes: 60 });
  assert.equal(r.nextService.catchable, false);
});

test("explanation mentions the required figures", () => {
  const text = run({ delayMinutes: 10 }).explanation.join(" ");
  assert.match(text, /arrive at about 18:10/);
  assert.match(text, /20 minutes between arriving and departure/);
  assert.match(text, /5 minutes/);
  assert.match(text, /buffer of 15 minutes/);
});

test("validation: missing fields", () => {
  const r = validateInput({});
  assert.equal(r.ok, false);
  for (const f of ["arrival", "departure", "platformMinutes", "delayMinutes"]) assert.ok(r.errors[f], f);
});

test("validation: malformed, negative and impossible values", () => {
  let r = validateInput({ ...base, arrival: "25:00", delayMinutes: -3, platformMinutes: "abc" });
  assert.equal(r.ok, false);
  assert.ok(r.errors.arrival && r.errors.delayMinutes && r.errors.platformMinutes);
  assert.match(r.errors.delayMinutes, /cannot be negative/);
  r = validateInput({ ...base, delayMinutes: 1.5 });
  assert.ok(r.errors.delayMinutes);
  r = validateInput({ ...base, delayMinutes: 5000 });
  assert.ok(r.errors.delayMinutes);
  r = validateInput({ ...base, platformMinutes: 600 });
  assert.ok(r.errors.platformMinutes);
});

test("validation: departure implausibly long after arrival is rejected", () => {
  const r = validateInput({ ...base, arrival: "18:00", departure: "17:00" });
  assert.equal(r.ok, false);
  assert.ok(r.errors.departure);
});

test("validation: next service must leave after the connecting train", () => {
  const r = validateInput({ ...base, laterDeparture: "18:10" });
  assert.equal(r.ok, false);
  assert.match(r.errors.laterDeparture, /must leave after/);
});

test("numeric strings from form fields are accepted", () => {
  const r = run({ delayMinutes: "10", platformMinutes: "5" });
  assert.equal(r.delayMinutes, 10);
});

// Lambda handler
const call = (body, extra = {}) => handler({ body: typeof body === "string" ? body : JSON.stringify(body), ...extra });

test("handler: 200 with result JSON", async () => {
  const res = await call(base);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["Content-Type"], "application/json");
  assert.equal(JSON.parse(res.body).outcome, "Safe");
});

test("handler: 422 with field errors for bad values", async () => {
  const res = await call({ ...base, delayMinutes: -1 });
  assert.equal(res.statusCode, 422);
  assert.ok(JSON.parse(res.body).errors.delayMinutes);
});

test("handler: 400 for invalid JSON and non-objects, 413 for huge bodies", async () => {
  assert.equal((await call("{not json")).statusCode, 400);
  assert.equal((await call("[]")).statusCode, 400);
  assert.equal((await call("")).statusCode, 400);
  assert.equal((await call("x".repeat(5000))).statusCode, 413);
});

test("handler: base64 bodies are decoded", async () => {
  const res = await handler({ body: Buffer.from(JSON.stringify(base)).toString("base64"), isBase64Encoded: true });
  assert.equal(res.statusCode, 200);
});
