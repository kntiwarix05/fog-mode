# Submission checklist

Deadline (from the official event page): **midnight IST on Sunday, December 20, 2026**. The form closes then and late entries are not accepted. Aim to submit by early evening. Re-check the deadline on the form itself.

## Event rules to satisfy

- [ ] Project is new work started after the event opened (Dec 17, 8 AM IST). The git history starts after that time, with no earlier commits.
- [ ] AWS is used and the demo video **shows** it (not just the writeup).
- [ ] Everything that counts is in the video. A feature that is only described in the writeup is not scored.
- [ ] Anything not written by the team is credited and licensed for use (`docs/credits.md`).
- [ ] AI coding tools are listed in the writeup.
- [ ] Every team member has completed student verification on AWS Builder Center (before or after submitting).
- [ ] One submission per team.

## Repository

- [ ] Repo is **public**. Open it in a private window to confirm.
- [ ] `git log` shows commits only from the event period.
- [ ] No secrets: run `git grep -n -i -E "AKIA|secret|password|token" -- . ":!package-lock.json"` and confirm nothing real shows up.
- [ ] `.env.local`, `samconfig.toml`, `node_modules/` and `dist/` are not tracked (`git ls-files`).
- [ ] README steps match what you actually deployed. Update the writeup links.
- [ ] Decide on a licence (optional). If you add one, add a `LICENSE` file. Without one, others have no explicit right to reuse the code.

## Working app

- [ ] The Amplify URL loads in a private window.
- [ ] Sample journey shows "Calculated by the Fog Mode API on AWS".
- [ ] Midnight example and a Missed example both work on the deployed site.
- [ ] CORS stack parameter includes the Amplify URL (see README step 4).

## Video

- [ ] Under 3 minutes, uploaded to YouTube, **Public** or **Unlisted**.
- [ ] Link plays in a private window while signed out.
- [ ] Shows what it does, who it is for, and where AWS fits.

## Writeup

- [ ] Fill the placeholders in `docs/writeup.md` (team, repo, video, live app).
- [ ] Covers the problem, the build, and where AWS fits.

## Submit

- [ ] Use the hackathon's own submission form (linked from the Winter Hacks page).
- [ ] Paste repo URL, video URL and writeup. Check them again before pressing submit.
- [ ] Save the confirmation.

## After the event

- [ ] Run the clean-up steps in the README so no resources keep running or costing money. Do this only after judging is finished if you want the live app to stay up for judges.
