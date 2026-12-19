# Fog Mode: submission writeup

Team: [team name and members]  ·  Hackathon: WeMakeDevs × AWS Winter Hacks 2026

## The problem

Winter fog is the classic cause of late trains in North India. When your first train is late and you have a second one to catch, you have to guess whether the gap is enough once you add the walk between platforms. People guess badly, and a wrong guess means a missed train late at night.

## What we built

Fog Mode is a small web app that answers one question: *can I still make my connection?* The traveller enters the first train's scheduled arrival and delay, the time they need to change platforms, and the connecting train's departure. Fog Mode returns **Safe**, **At risk** or **Missed**, shows how it got there (estimated arrival after the delay, time available, platform allowance, remaining buffer), handles journeys that cross midnight, and, if the traveller enters a later service, says whether that one is still reachable.

Fog Mode does not use live railway data. All times are entered by the user or come from a clearly labelled sample journey, and the app tells users to check official operator updates. We chose to be honest about that rather than fake a live feed.

## Where AWS fits

- **AWS Lambda** runs the calculation and server-side validation.
- **Amazon API Gateway (HTTP API)** exposes it at `POST /connection` over HTTPS, with CORS limited to our site and throttling on.
- **AWS Amplify Hosting** builds and hosts the React front end.
- **Amazon CloudWatch Logs** records each invocation.
- **AWS CloudFormation / SAM** provisions the API and function from one template in the repo.

The deployed app's result card says when a result came from the AWS API. The demo video shows the request leaving the browser, the Lambda function and its logs, the API Gateway route, and the Amplify deployment. We did not add DynamoDB, SNS or EventBridge because nothing in the product needs them yet.

## How we built it

React and Vite for the UI, a dependency-free Node.js module for the rules (shared by the browser and Lambda), 20 automated tests (midnight rollover, zero delay, boundary buffers, invalid input, the Lambda handler), and an end-to-end browser test of the real UI against the API handler. The interface is keyboard-friendly, has visible focus states, announces results to screen readers, and works on phones.

## AI coding tools used

Claude (Anthropic) was used as an AI coding assistant for planning, code, tests and documentation. [Add any other AI tools your team used.]

## Third-party work

React, React DOM, Vite and @vitejs/plugin-react (all MIT licensed). Details in `docs/credits.md`. No third-party images, fonts or code snippets were copied.

## Limitations

Estimates only: the app cannot know real delays or platform layouts. It assumes the second train is the same day as the first, or the next day if its clock time is earlier. Connections over 6 hours are rejected as probable typos.

## Links

- Repository: [public GitHub URL]
- Demo video: [YouTube URL]
- Live app: [Amplify URL]
