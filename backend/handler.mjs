// AWS Lambda handler for POST /connection (API Gateway HTTP API, payload v2).
// CORS is configured on the API itself (see template.yaml), not here.
import { assess } from "./calc.mjs";

const JSON_HEADERS = { "Content-Type": "application/json" };

const respond = (statusCode, body) => ({
  statusCode,
  headers: JSON_HEADERS,
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  let raw = event?.body ?? "";
  if (event?.isBase64Encoded && raw) raw = Buffer.from(raw, "base64").toString("utf8");

  if (raw.length > 4096) {
    return respond(413, { error: "Request body is too large." });
  }

  let input;
  try {
    input = raw ? JSON.parse(raw) : null;
  } catch {
    return respond(400, { error: "Request body must be valid JSON." });
  }
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return respond(400, { error: "Request body must be a JSON object." });
  }

  const outcome = assess(input);
  if (!outcome.ok) {
    return respond(422, { error: "Some values need fixing.", errors: outcome.errors });
  }

  // Log only the outcome, never user input beyond what is needed to debug.
  console.log(JSON.stringify({ outcome: outcome.result.outcome, buffer: outcome.result.bufferMinutes }));
  return respond(200, outcome.result);
};
