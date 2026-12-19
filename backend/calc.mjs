// Fog Mode: connection-risk calculation and input validation.
//
// This module is pure (no I/O). It is used by the Lambda handler on the server
// and imported by the web app for instant client-side validation, so both sides
// apply exactly the same rules.

export const MINUTES_PER_DAY = 1440;
export const AT_RISK_BUFFER_MINUTES = 5; // buffer below this (but >= 0) is "At risk"
export const MAX_DELAY_MINUTES = 720;
export const MAX_PLATFORM_CHANGE_MINUTES = 60;
export const MAX_SCHEDULED_TRANSFER_MINUTES = 360;

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** "HH:MM" -> minutes since midnight, or null if malformed. */
export function parseTime(value) {
  if (typeof value !== "string") return null;
  const m = TIME_RE.exec(value.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Minutes since midnight (may exceed 1440) -> { time: "HH:MM", dayOffset }. */
export function formatClock(totalMinutes) {
  const dayOffset = Math.floor(totalMinutes / MINUTES_PER_DAY);
  const m = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return { time: `${hh}:${mm}`, dayOffset };
}

function parseWholeMinutes(value) {
  if (value === "" || value === null || value === undefined) return { missing: true };
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || !Number.isInteger(n)) return { malformed: true };
  return { value: n };
}

/**
 * Validate raw input. Returns { ok: true, value } or { ok: false, errors }
 * where errors maps a field name to a human-readable message.
 *
 * Fields: arrival ("HH:MM"), departure ("HH:MM"), platformMinutes, delayMinutes,
 * and optional laterDeparture ("HH:MM").
 */
export function validateInput(input) {
  const errors = {};
  const src = input && typeof input === "object" ? input : {};

  const arrival = parseTime(src.arrival);
  if (src.arrival === undefined || src.arrival === null || src.arrival === "") {
    errors.arrival = "Enter the first train's scheduled arrival time.";
  } else if (arrival === null) {
    errors.arrival = "Use a 24-hour time like 23:50.";
  }

  const departure = parseTime(src.departure);
  if (src.departure === undefined || src.departure === null || src.departure === "") {
    errors.departure = "Enter the second train's scheduled departure time.";
  } else if (departure === null) {
    errors.departure = "Use a 24-hour time like 00:10.";
  }

  const platform = parseWholeMinutes(src.platformMinutes);
  if (platform.missing) {
    errors.platformMinutes = "Enter the minutes needed to change platforms (0 if none).";
  } else if (platform.malformed) {
    errors.platformMinutes = "Enter a whole number of minutes.";
  } else if (platform.value < 0) {
    errors.platformMinutes = "Platform-change time cannot be negative.";
  } else if (platform.value > MAX_PLATFORM_CHANGE_MINUTES) {
    errors.platformMinutes = `Platform-change time cannot be more than ${MAX_PLATFORM_CHANGE_MINUTES} minutes.`;
  }

  const delay = parseWholeMinutes(src.delayMinutes);
  if (delay.missing) {
    errors.delayMinutes = "Enter the first train's delay in minutes (0 if on time).";
  } else if (delay.malformed) {
    errors.delayMinutes = "Enter a whole number of minutes.";
  } else if (delay.value < 0) {
    errors.delayMinutes = "Delay cannot be negative. Enter 0 if the train is on time.";
  } else if (delay.value > MAX_DELAY_MINUTES) {
    errors.delayMinutes = `Delay cannot be more than ${MAX_DELAY_MINUTES} minutes.`;
  }

  let later = null;
  const laterGiven = !(src.laterDeparture === undefined || src.laterDeparture === null || src.laterDeparture === "");
  if (laterGiven) {
    later = parseTime(src.laterDeparture);
    if (later === null) errors.laterDeparture = "Use a 24-hour time like 00:40.";
  }

  // Cross-field checks only once the individual fields are valid.
  let scheduledTransfer = null;
  if (arrival !== null && departure !== null) {
    // A departure earlier on the clock than the arrival is the next day (midnight crossing).
    scheduledTransfer = (departure - arrival + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (scheduledTransfer > MAX_SCHEDULED_TRANSFER_MINUTES) {
      errors.departure =
        `That is ${scheduledTransfer} minutes after the first train arrives. ` +
        "Fog Mode is for short connections (up to 6 hours); check the times.";
    }
  }

  if (later !== null && arrival !== null && !errors.departure && scheduledTransfer !== null) {
    const laterOffset = (later - arrival + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (laterOffset <= scheduledTransfer) {
      errors.laterDeparture = "The next service must leave after the connecting train.";
    } else if (laterOffset > MAX_SCHEDULED_TRANSFER_MINUTES) {
      errors.laterDeparture = "The next service is more than 6 hours after arrival; check the time.";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      arrival,
      departure,
      platformMinutes: platform.value,
      delayMinutes: delay.value,
      later: laterGiven ? later : null,
    },
  };
}

export function classify(bufferMinutes) {
  if (bufferMinutes < 0) return "Missed";
  if (bufferMinutes < AT_RISK_BUFFER_MINUTES) return "At risk";
  return "Safe";
}

const plural = (n, word) => `${n} ${word}${Math.abs(n) === 1 ? "" : "s"}`;

function describeClock(totalMinutes) {
  const { time, dayOffset } = formatClock(totalMinutes);
  return dayOffset > 0 ? `${time} (next day)` : time;
}

/**
 * Compute the result for already-validated input (see validateInput).
 * All times are measured in minutes from midnight of the day the first train
 * is scheduled to arrive, so anything past 1440 is the following day.
 */
export function computeConnection(v) {
  const scheduledTransfer = (v.departure - v.arrival + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const departureAbs = v.arrival + scheduledTransfer;
  const delayedArrivalAbs = v.arrival + v.delayMinutes;
  const available = departureAbs - delayedArrivalAbs; // minutes between arriving and the train leaving
  const buffer = available - v.platformMinutes;
  const outcome = classify(buffer);

  const delayedArrival = formatClock(delayedArrivalAbs);

  let nextService = null;
  if (v.later !== null) {
    const laterOffset = (v.later - v.arrival + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    const laterAbs = v.arrival + laterOffset;
    const laterBuffer = laterAbs - delayedArrivalAbs - v.platformMinutes;
    const laterClock = formatClock(laterAbs);
    nextService = {
      departure: laterClock.time,
      departureDayOffset: laterClock.dayOffset,
      bufferMinutes: laterBuffer,
      outcome: classify(laterBuffer),
      catchable: laterBuffer >= 0,
    };
  }

  const explanation = [
    v.delayMinutes === 0
      ? `Your first train is scheduled to arrive at ${describeClock(v.arrival)}. With no delay, you would arrive at about ${describeClock(delayedArrivalAbs)}.`
      : `Your first train is scheduled to arrive at ${describeClock(v.arrival)}. With a ${v.delayMinutes}-minute delay, you would arrive at about ${describeClock(delayedArrivalAbs)}.`,
    `The connecting train leaves at ${describeClock(departureAbs)}, so you would have ${plural(available, "minute")} between arriving and departure${available < 0 ? " (the train would already have left)" : ""}.`,
    `Changing platforms needs ${plural(v.platformMinutes, "minute")}, leaving a buffer of ${plural(buffer, "minute")}.`,
  ];
  if (outcome === "Safe") {
    explanation.push(`The buffer is ${AT_RISK_BUFFER_MINUTES} minutes or more, so the connection looks safe.`);
  } else if (outcome === "At risk") {
    explanation.push(`The buffer is under ${AT_RISK_BUFFER_MINUTES} minutes. You could make it, but any extra delay could cost you the connection.`);
  } else {
    explanation.push("You would arrive too late to change platforms and catch this train.");
  }
  if (nextService) {
    const laterText = `${nextService.departure}${nextService.departureDayOffset > 0 ? " (next day)" : ""}`;
    if (outcome !== "Safe") {
      explanation.push(
        nextService.catchable
          ? `The next service at ${laterText} is still reachable, with a buffer of ${plural(nextService.bufferMinutes, "minute")}.`
          : `The next service at ${laterText} would also be missed at this delay.`
      );
    }
  }

  return {
    outcome,
    bufferMinutes: buffer,
    scheduledTransferMinutes: scheduledTransfer,
    delayMinutes: v.delayMinutes,
    delayedArrival: delayedArrival.time,
    delayedArrivalDayOffset: delayedArrival.dayOffset,
    availableMinutes: available,
    platformMinutes: v.platformMinutes,
    atRiskThresholdMinutes: AT_RISK_BUFFER_MINUTES,
    nextService,
    explanation,
    disclaimer:
      "This is an estimate from the times you entered, not live railway information. Check official train or operator updates before you travel.",
  };
}

/** Validate then compute. Returns { ok, result } or { ok: false, errors }. */
export function assess(input) {
  const checked = validateInput(input);
  if (!checked.ok) return checked;
  return { ok: true, result: computeConnection(checked.value) };
}
