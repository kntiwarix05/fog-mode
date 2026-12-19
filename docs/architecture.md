# Architecture

## Request flow

1. The user fills in the form in the React app (hosted on AWS Amplify).
2. The app validates the fields in the browser using `backend/calc.mjs` (`validateInput`).
3. If valid, the app sends `POST {VITE_API_URL}/connection` with JSON.
4. Amazon API Gateway (HTTP API) checks CORS, applies throttling, and invokes the Lambda function.
5. `backend/handler.mjs` parses the body, calls `assess()` in `backend/calc.mjs` (the same validation, then the calculation), and returns JSON.
6. The app renders the outcome, the working, and the explanation.

## API

`POST /connection`

Request body:

```json
{ "arrival": "23:50", "departure": "00:10", "platformMinutes": 6, "delayMinutes": 12, "laterDeparture": "00:40" }
```

`laterDeparture` is optional. Times are 24-hour `HH:MM`.

| Status | Meaning | Body |
| --- | --- | --- |
| 200 | Calculated | `outcome`, `bufferMinutes`, `delayedArrival`, `delayedArrivalDayOffset`, `availableMinutes`, `platformMinutes`, `scheduledTransferMinutes`, `nextService`, `explanation[]`, `disclaimer` |
| 400 | Body is not valid JSON or not an object | `{ "error": "..." }` |
| 413 | Body larger than 4 KB | `{ "error": "..." }` |
| 422 | A field is missing or invalid | `{ "error": "...", "errors": { "<field>": "message" } }` |
| 429 | Throttled by API Gateway | provided by API Gateway |

## Service mapping

| Need | AWS service | Where |
| --- | --- | --- |
| Run the calculation | Lambda | `backend/handler.mjs`, `template.yaml` (`ConnectionFunction`) |
| Public HTTPS endpoint, CORS, throttling | API Gateway HTTP API | `template.yaml` (`FogModeApi`) |
| Host and build the web app | Amplify Hosting | `amplify.yml` |
| Logs | CloudWatch Logs | `template.yaml` (`ConnectionFunctionLogs`, 7-day retention) |
| Provisioning | CloudFormation via SAM | `template.yaml` |

## Decisions

- **Why Lambda + API Gateway:** the work is a short, stateless calculation. It needs no servers and costs nothing when idle.
- **Why no DynamoDB, SNS or EventBridge:** the Winter Hacks idea card lists them as a starting stack, not a requirement. Without live train data or user accounts there is nothing to store, no one to notify and nothing to schedule. Adding them only to name them would not be honest, so they are not in this project.
- **One source of truth for the rules:** `backend/calc.mjs` is imported by both the Lambda and the web app, so client and server cannot disagree.
- **No secrets in the browser:** the only configuration is the public API URL. No AWS credentials are used by the web app.
- **CORS:** limited to the origins listed in the `AllowedOrigins` stack parameter.
- **Local mode:** if `VITE_API_URL` is not set, the app calculates in the browser and labels the result as such, so it never implies it called AWS when it did not.

## Possible future work (not built)

- A real, permitted timetable or delay feed, which would also justify storing journeys and sending alerts.
- A notification service for alerts when a tracked connection becomes at risk.
