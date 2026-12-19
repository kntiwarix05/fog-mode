import { useRef, useState } from "react";
import { validateInput } from "../backend/calc.mjs";
import { apiConfigured, checkConnection } from "./api.js";

const EMPTY = { arrival: "", departure: "", platformMinutes: "", delayMinutes: "", laterDeparture: "" };

// A made-up journey that crosses midnight and lands in "At risk". Not real trains.
const SAMPLE = { arrival: "23:50", departure: "00:10", platformMinutes: "6", delayMinutes: "12", laterDeparture: "00:40" };

const FIELD_ORDER = ["arrival", "departure", "platformMinutes", "delayMinutes", "laterDeparture"];

const OUTCOME_META = {
  Safe: { icon: "✓", cls: "safe", headline: "You should make it" },
  "At risk": { icon: "!", cls: "risk", headline: "Tight connection" },
  Missed: { icon: "✕", cls: "missed", headline: "You would likely miss it" },
};

const plural = (n, word) => `${n} ${word}${Math.abs(n) === 1 ? "" : "s"}`;
const clock = (time, dayOffset) => (dayOffset > 0 ? `${time} (next day)` : time);

function Field({ id, label, hint, error, children }) {
  const hintId = `${id}-hint`;
  const errId = `${id}-error`;
  return (
    <div className={`field${error ? " has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="hint" id={hintId}>
          {hint}
        </p>
      )}
      {children({
        id,
        "aria-describedby": [hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined,
        "aria-invalid": error ? "true" : undefined,
      })}
      {error && (
        <p className="error" id={errId}>
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      )}
    </div>
  );
}

export default function App() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [origin, setOrigin] = useState("manual"); // "manual" | "sample"
  const [loading, setLoading] = useState(false);
  const [outcome, setOutcome] = useState(null); // { result, source, input, origin }
  const [failure, setFailure] = useState("");
  const summaryRef = useRef(null);
  const resultRef = useRef(null);

  const update = (name) => (e) => {
    setForm((f) => ({ ...f, [name]: e.target.value }));
    setOrigin("manual");
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const focusFirstError = (errs) => {
    const first = FIELD_ORDER.find((f) => errs[f]);
    if (first) document.getElementById(first)?.focus();
  };

  async function run(values, valueOrigin) {
    setFailure("");
    const input = {
      arrival: values.arrival,
      departure: values.departure,
      platformMinutes: values.platformMinutes,
      delayMinutes: values.delayMinutes,
      laterDeparture: values.laterDeparture,
    };

    // Same rules as the server, applied first so people get instant feedback.
    const local = validateInput(input);
    if (!local.ok) {
      setErrors(local.errors);
      setOutcome(null);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});

    setLoading(true);
    const res = await checkConnection(input);
    setLoading(false);

    if (res.kind === "result") {
      setOutcome({ result: res.result, source: res.source, input, origin: valueOrigin });
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    } else if (res.kind === "invalid") {
      setErrors(res.errors);
      setOutcome(null);
      requestAnimationFrame(() => summaryRef.current?.focus());
    } else {
      setOutcome(null);
      setFailure(res.message);
    }
  }

  const onSubmit = (e) => {
    e.preventDefault();
    run(form, origin);
  };

  const trySample = () => {
    setForm(SAMPLE);
    setOrigin("sample");
    setErrors({});
    run(SAMPLE, "sample");
  };

  const reset = () => {
    setForm(EMPTY);
    setErrors({});
    setOutcome(null);
    setFailure("");
    setOrigin("manual");
    document.getElementById("arrival")?.focus();
  };

  const errorList = FIELD_ORDER.filter((f) => errors[f]);
  const result = outcome?.result;
  const meta = result ? OUTCOME_META[result.outcome] : null;

  return (
    <>
      <a className="skip" href="#main">
        Skip to the form
      </a>
      <header className="site-header">
        <div className="wrap">
          <h1>
            <span className="logo" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="28" height="28">
                <path d="M6 12h20M9 17h14M12 22h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              </svg>
            </span>
            Fog Mode
          </h1>
          <p className="tagline">Will you make your connection if your first train is late?</p>
        </div>
      </header>

      <main id="main" className="wrap">
        <div className="notice" role="note">
          <strong>Manual estimate, not live data.</strong> Fog Mode only uses the times you enter. It does not know about
          real train positions or platform changes. Always check official train or operator updates.
        </div>

        <div className="grid">
          <section aria-labelledby="form-title" className="card">
            <div className="card-head">
              <h2 id="form-title">Your journey</h2>
              <button type="button" className="btn ghost" onClick={trySample}>
                Try a sample journey
              </button>
            </div>
            <p className="muted">
              Use 24-hour times. If the connecting train leaves after midnight, just enter the clock time, for example 00:10.
            </p>

            {errorList.length > 0 && (
              <div className="error-summary" role="alert" tabIndex={-1} ref={summaryRef}>
                <h3>Please fix {plural(errorList.length, "field")}</h3>
                <ul>
                  {errorList.map((f) => (
                    <li key={f}>
                      <a
                        href={`#${f}`}
                        onClick={(e) => {
                          e.preventDefault();
                          document.getElementById(f)?.focus();
                        }}
                      >
                        {errors[f]}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={onSubmit} noValidate>
              <fieldset>
                <legend>First train (the late one)</legend>
                <Field id="arrival" label="Scheduled arrival time" error={errors.arrival}>
                  {(p) => <input {...p} type="time" value={form.arrival} onChange={update("arrival")} />}
                </Field>
                <Field
                  id="delayMinutes"
                  label="Delay (minutes)"
                  hint="Enter 0 if it is on time."
                  error={errors.delayMinutes}
                >
                  {(p) => (
                    <input
                      {...p}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={form.delayMinutes}
                      onChange={update("delayMinutes")}
                    />
                  )}
                </Field>
              </fieldset>

              <fieldset>
                <legend>Connecting train</legend>
                <Field id="departure" label="Scheduled departure time" error={errors.departure}>
                  {(p) => <input {...p} type="time" value={form.departure} onChange={update("departure")} />}
                </Field>
                <Field
                  id="platformMinutes"
                  label="Time to change platforms (minutes)"
                  hint="How long it takes you to get from one platform to the other."
                  error={errors.platformMinutes}
                >
                  {(p) => (
                    <input
                      {...p}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={form.platformMinutes}
                      onChange={update("platformMinutes")}
                    />
                  )}
                </Field>
                <Field
                  id="laterDeparture"
                  label="Next service after that (optional)"
                  hint="Departure time of the following train, so Fog Mode can tell you if you could still catch it."
                  error={errors.laterDeparture}
                >
                  {(p) => <input {...p} type="time" value={form.laterDeparture} onChange={update("laterDeparture")} />}
                </Field>
              </fieldset>

              <div className="actions">
                <button type="submit" className="btn primary" disabled={loading}>
                  {loading ? "Checking…" : "Check my connection"}
                </button>
                <button type="button" className="btn ghost" onClick={reset}>
                  Clear
                </button>
              </div>
            </form>
          </section>

          <section aria-labelledby="result-title" className="card result-card" ref={resultRef}>
            <h2 id="result-title">Result</h2>

            {/* Screen readers announce changes inside this region. */}
            <div aria-live="polite" aria-atomic="true" className="live">
              {loading && <p className="muted">Checking your connection…</p>}

              {failure && (
                <div className="failure" role="alert">
                  <strong>Something went wrong.</strong> {failure}
                </div>
              )}

              {!loading && !failure && !result && (
                <p className="muted placeholder">
                  Enter your times and press “Check my connection”, or try the sample journey to see how it works.
                </p>
              )}

              {!loading && result && (
                <div className="result">
                  <p className="data-label">
                    {outcome.origin === "sample"
                      ? "Sample journey: made-up times, not real trains."
                      : "Based on the times you entered."}
                  </p>

                  <div className={`outcome ${meta.cls}`}>
                    <span className="outcome-icon" aria-hidden="true">
                      {meta.icon}
                    </span>
                    <div>
                      <p className="outcome-label">{result.outcome}</p>
                      <p className="outcome-headline">{meta.headline}</p>
                    </div>
                    <p className="buffer">
                      <span className="buffer-num">{result.bufferMinutes}</span>
                      <span className="buffer-unit">{Math.abs(result.bufferMinutes) === 1 ? "min" : "mins"} buffer</span>
                    </p>
                  </div>

                  <h3>How we worked it out</h3>
                  <dl className="breakdown">
                    <div>
                      <dt>Scheduled arrival</dt>
                      <dd>{outcome.input.arrival}</dd>
                    </div>
                    <div>
                      <dt>Estimated arrival after delay</dt>
                      <dd>{clock(result.delayedArrival, result.delayedArrivalDayOffset)}</dd>
                    </div>
                    <div>
                      <dt>Connecting train leaves</dt>
                      <dd>{outcome.input.departure}</dd>
                    </div>
                    <div>
                      <dt>Time available to transfer</dt>
                      <dd>{plural(result.availableMinutes, "minute")}</dd>
                    </div>
                    <div>
                      <dt>Platform-change allowance</dt>
                      <dd>{plural(result.platformMinutes, "minute")}</dd>
                    </div>
                    <div className="total">
                      <dt>Remaining buffer</dt>
                      <dd>{plural(result.bufferMinutes, "minute")}</dd>
                    </div>
                  </dl>

                  <ul className="explain">
                    {result.explanation.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>

                  {result.nextService && result.outcome !== "Safe" && (
                    <div className={`next ${result.nextService.catchable ? "ok" : "no"}`}>
                      <h3>Next service</h3>
                      <p>
                        {result.nextService.catchable
                          ? `The ${clock(result.nextService.departure, result.nextService.departureDayOffset)} train is still reachable, with ${plural(result.nextService.bufferMinutes, "minute")} to spare.`
                          : `The ${clock(result.nextService.departure, result.nextService.departureDayOffset)} train would also be missed at this delay.`}
                      </p>
                    </div>
                  )}

                  <p className="disclaimer">{result.disclaimer}</p>
                  <p className="source">
                    {outcome.source === "aws"
                      ? "Calculated by the Fog Mode API on AWS (API Gateway + Lambda)."
                      : "Calculated in your browser. The AWS API is not configured in this build."}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <p>
            Built for the WeMakeDevs × AWS Winter Hacks. Estimates only. Always check official train and operator
            updates.
          </p>
          {!apiConfigured && <p className="muted">Running without the AWS API (local mode).</p>}
        </div>
      </footer>
    </>
  );
}
