// Calls the Fog Mode API (AWS Lambda behind API Gateway).
// VITE_API_URL is the base URL of the deployed API, e.g. https://abc123.execute-api.ap-south-1.amazonaws.com
// When it is not set, the app calculates in the browser with the same code and says so on screen.
import { assess } from "../backend/calc.mjs";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export const apiConfigured = API_URL !== "";

/**
 * Resolves to one of:
 *   { kind: "result", result, source: "aws" | "browser" }
 *   { kind: "invalid", errors }       (field -> message)
 *   { kind: "failure", message }      (network or server problem)
 */
export async function checkConnection(input) {
  if (!apiConfigured) {
    const out = assess(input);
    return out.ok
      ? { kind: "result", result: out.result, source: "browser" }
      : { kind: "invalid", errors: out.errors };
  }

  let response;
  try {
    response = await fetch(`${API_URL}/connection`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return {
      kind: "failure",
      message: "Could not reach the Fog Mode service. Check your internet connection and try again.",
    };
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // fall through to the status-based messages below
  }

  if (response.ok && data && data.outcome) return { kind: "result", result: data, source: "aws" };
  if (response.status === 422 && data && data.errors) return { kind: "invalid", errors: data.errors };
  if (response.status === 429) {
    return { kind: "failure", message: "Too many requests right now. Wait a few seconds and try again." };
  }
  return {
    kind: "failure",
    message: (data && data.error) || `The Fog Mode service returned an error (status ${response.status}). Please try again.`,
  };
}
