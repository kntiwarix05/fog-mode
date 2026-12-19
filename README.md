# Fog Mode

Fog Mode helps a traveller decide, when their first train is running late, whether they can still make a connecting train. Enter the scheduled arrival, the delay, the platform-change time and the connecting departure. Fog Mode tells you **Safe**, **At risk** or **Missed**, shows the working, and (optionally) tells you whether a later service is still reachable.

Built for the WeMakeDevs × AWS **Winter Hacks** (Dec 17–20, 2026).

> **Fog Mode does not use live railway data.** Every journey is either typed in by the user or a clearly labelled sample. Results are estimates. Always check official train or operator updates.

## What it does

- Takes: first train's scheduled arrival, its delay (minutes), time to change platforms, the connecting train's departure, and an optional later departure.
- Returns: estimated arrival after the delay, time available to transfer, platform-change allowance, remaining buffer, the outcome, a plain-language explanation, and whether the optional next service is still reachable.
- Handles journeys that cross midnight (arrive 23:50, depart 00:10).
- Validates on the client and again on the server, with the same rules (`backend/calc.mjs`).
- Mobile and desktop layouts, labelled inputs, keyboard navigation, visible focus, and a live region that announces results to screen readers.

### Rules

| Remaining buffer = time available − platform change | Outcome |
| --- | --- |
| 5 minutes or more | Safe |
| 0 to 4 minutes | At risk |
| Below 0 | Missed |

- *Time available* is the time between the delayed arrival and the connecting departure.
- A departure that is earlier on the clock than the arrival is treated as the next day. The same time means a zero-minute connection.
- Connections more than 6 hours apart are rejected as probable typos. Delays are limited to 720 minutes and platform changes to 60 minutes.
- The "next service" must leave after the connecting train.

## Architecture

```
Browser (React + Vite, hosted on AWS Amplify)
   │  POST /connection  (JSON, HTTPS)
   ▼
Amazon API Gateway (HTTP API, CORS limited to your origins, throttled)
   ▼
AWS Lambda (Node.js 22, arm64)  →  Amazon CloudWatch Logs
```

| AWS service | What it does here |
| --- | --- |
| AWS Lambda | Validates input and runs the connection calculation (`backend/handler.mjs`, `backend/calc.mjs`). |
| Amazon API Gateway (HTTP API) | Public HTTPS endpoint `POST /connection`, with CORS and throttling. |
| AWS Amplify Hosting | Builds and hosts the React app (`amplify.yml`). |
| Amazon CloudWatch Logs | Lambda logs, kept for 7 days. |
| AWS CloudFormation / SAM | Creates the API and function from `template.yaml`. |

No database, queue or scheduler is used, because the app has no feature that needs one. See [docs/architecture.md](docs/architecture.md).

## Project layout

```
backend/            Lambda handler, calculation + validation, tests, local dev server
src/                React UI and API client
docs/               Architecture, writeup, demo script, submission checklist, credits
template.yaml       AWS SAM template (API Gateway + Lambda)
amplify.yml         Amplify Hosting build settings
.env.example        Safe example configuration (no secrets)
```

## Run it locally (Windows PowerShell)

Requirements: Node.js 20 or newer (22 recommended) and Git.

```powershell
npm install
npm test            # 20 backend tests
npm run dev         # http://localhost:5173
```

With no API configured, the app calculates in the browser and says so in the result ("Calculated in your browser").

To run against the local copy of the Lambda handler instead:

```powershell
# terminal 1
npm run api:local                      # http://localhost:3001/connection

# terminal 2
$env:VITE_API_URL = "http://localhost:3001"
npm run dev
```

(Or copy `.env.example` to `.env.local` and set `VITE_API_URL` there.)

## Deploy to AWS

### Cost and resources

Resources created: one Lambda function, one HTTP API, one CloudWatch log group, one CloudFormation stack, plus an Amplify app. At hackathon traffic these fit inside the AWS Free Tier and the credits on a new account. The API is throttled (10 requests/second, burst 20) to cap accidental usage. Check current pricing at <https://aws.amazon.com/pricing/> and set a billing alert (Billing console, Budgets) before you start.

### 1. Install tools and sign in

Install the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html). Run `aws configure` (or `aws configure sso`) in your own terminal. Credentials stay on your machine. Never paste them into this repo, chat, or a screenshot.

### 2. Deploy the API

```powershell
sam build
sam deploy --guided
```

Suggested answers: stack name `fog-mode`, a region near you (for example `ap-south-1`), accept the defaults, and leave `AllowedOrigins` as `http://localhost:5173` for now. SAM saves your choices to `samconfig.toml` (git-ignored).

When it finishes, copy the **ApiUrl** output. Test it:

```powershell
curl.exe -X POST "<ApiUrl>/connection" -H "Content-Type: application/json" -d '{\"arrival\":\"23:50\",\"departure\":\"00:10\",\"platformMinutes\":6,\"delayMinutes\":12}'
```

### 3. Host the web app on Amplify

1. Create a public GitHub repository and push this project (see the submission checklist).
2. AWS console → **AWS Amplify** → **Create new app** → **Host web app** → GitHub → pick the repo and the `main` branch. Amplify picks up `amplify.yml`.
3. Under **Environment variables** add `VITE_API_URL` = the ApiUrl from step 2. Vite reads it at build time, so redeploy after changing it.
4. Save and deploy. Copy the app URL (like `https://main.xxxxxxxx.amplifyapp.com`).

### 4. Allow your site to call the API (CORS)

```powershell
sam deploy --parameter-overrides "AllowedOrigins=http://localhost:5173,https://main.xxxxxxxx.amplifyapp.com"
```

Open the Amplify URL, run the sample journey, and confirm the result says "Calculated by the Fog Mode API on AWS".

### Clean up

```powershell
sam delete --stack-name fog-mode
```

Then, in the Amplify console, open the app → **App settings** → **General settings** → **Delete app**. Check the CloudFormation and Amplify consoles to confirm nothing is left. Delete the access keys you created for the CLI if you no longer need them.

## Tech and credits

React 18, Vite 5, Node's built-in test runner. See [docs/credits.md](docs/credits.md). Built with the help of Claude (Anthropic) as an AI coding assistant. Add any other AI tools your team used to the writeup.
