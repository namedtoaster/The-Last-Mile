---
name: app-store-review
description: Check a mobile app against App Store review and Google Play review before submitting, so a reviewer does not reject it. A short entry point that runs the ship skill's rejection sweep (the same as /ship sweep) on any stack, fixes what the user agrees to, and stops before any build or upload. Use when the user asks "will my app pass App Store review", "check my app against the App Review Guidelines", "why would Apple reject this", "Google Play review", "pre-submission check", "review my app before I submit", or pastes a rejection from App Review or Play Console.
---

# App Store review

People ask for this by the name the stores use. Apple calls the process App Review
and its rulebook the "App Review Guidelines"; Google's page for the same step is
"Prepare your app for review". The work itself lives in the ship skill. This skill
only sends the request there, so there is one sweep to keep current, not two.

## What to do

1. Open the ship skill (`skills/ship/SKILL.md` in this plugin, or run `/ship sweep`).
2. If the user pasted a rejection message, follow ship's step 7, "If the review comes back rejected", instead:
   fix only what the reviewer asked for, draft the reply, and resubmit only with
   the user's yes.
3. Otherwise run ship's sweep mode exactly as it says: work out the stack and
   platforms, run the rejection sweep, fix code blockers one at a time with the
   user's yes, list what is left, and stop. No version bump, no build, nothing
   uploaded or submitted.
4. Say plainly that a clean sweep is not an approval: a reviewer is a person and can
   refuse for a reason nobody has written down. `/ship` picks up from here when the
   user wants to release.

Store rules change, so every finding comes from ship's sourced traps and the current
official pages, never from memory. That rule is ship's, and it applies here.

## Sources

- [Apple: App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/). Page heading "App Review Guidelines". Checked 2026-12-10.
- [Google Play Console Help: Prepare your app for review](https://support.google.com/googleplay/android-developer/answer/9859455). Page heading "Prepare your app for review". Checked 2026-12-10.
