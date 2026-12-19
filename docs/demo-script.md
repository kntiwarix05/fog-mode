# Demo video script (target 2:30, hard limit 3:00)

Record the **deployed** app (the Amplify URL), not localhost, so the AWS use is real. Use a window at 1080p. Before you record: open these tabs and hide your account ID and any email (blur it in editing, or use a browser profile with the account menu hidden). Never show access keys or the AWS CLI config.

Tabs ready:
1. The Amplify app URL
2. Browser DevTools → Network (open on tab 1, filter "connection")
3. Lambda console → `fog-mode-ConnectionFunction-…`, Code tab
4. CloudWatch log group for that function
5. API Gateway console → your HTTP API → Routes (`POST /connection`) and CORS
6. Amplify console → your app → build/deploy status
7. The GitHub repository

| Time | Show | Say (adapt to your own words) |
| --- | --- | --- |
| 0:00–0:15 | App home page | "It's a foggy night, your first train is late and you've got a second one to catch. Fog Mode tells you if you'll make it." |
| 0:15–0:50 | Click **Try a sample journey** → At risk card, point to "next day" and the sample label | "This sample journey crosses midnight: arrive 23:50, connecting train 00:10, 12 minutes late. Fog Mode shows the new arrival time, the time to transfer, the platform allowance and the buffer: 2 minutes, so At risk. These are sample times, not live data." |
| 0:50–1:15 | Change delay to 25 → Missed + next service. Then enter a negative delay to show the inline error | "Make it 25 minutes late and it's Missed, but the 00:40 train is still reachable. Bad input gets clear errors." |
| 1:15–1:40 | DevTools Network: the POST to `execute-api…/connection` (status 200), show the JSON response | "Each check is a real HTTPS call to Amazon API Gateway." |
| 1:40–2:05 | API Gateway route + Lambda code tab (show `handler.mjs`, `calc.mjs`) | "API Gateway invokes this Lambda function, which validates the input and does the calculation." |
| 2:05–2:20 | CloudWatch log entry from the call you just made | "Here's the log from that exact request." |
| 2:20–2:35 | Amplify console (deployed build) and the GitHub repo with `template.yaml` | "The front end is built and hosted by Amplify, and the whole backend is defined in one SAM template in our public repo." |
| 2:35–2:50 | Back to the app | "Fog Mode is an estimate from the times you enter, not live railway data, so always check official updates. Thanks for watching." |

## Before you upload

- Total length is under 3:00. YouTube shows the exact length.
- Visibility is **Public** or **Unlisted**.
- Open the link in a private/incognito window while signed out of YouTube and confirm it plays.
- You can see the AWS services on screen (Network request, API Gateway, Lambda, CloudWatch, Amplify).
- No account ID, access keys or personal email visible.
