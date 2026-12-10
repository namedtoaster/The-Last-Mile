---
name: screen-history
description: Keep every version of what the app looks like, like git for its screens. Records each release, and main after any merge that changes a screen, into a private static site on the user's own machine, with a Changes view that puts before and after side by side, boxes what differs, ignores the status bar, and badges only differences someone has written a one line note for. Android flows are recorded tap by tap with the tapped element ringed. Use when the user wants to see how the app changed between releases, asks for a screen history, visual changelog or screenshot archive, wants the screen atlas kept per version, or after a visual change lands on main or a release ships and the history should be brought up to date.
---

# Screen history

Part of The Last Mile Tools, the add-on installed from GitHub, because it runs
scripts. The screen-atlas, see-it-work, ship and session-end skills it points at
come with The Last Mile itself, which this add-on installs as a dependency.

A screen atlas is a snapshot: it goes stale the day a screen changes and shows
nothing about change. This keeps every version. Each release, and main after any
merge that changes a screen, is captured and kept; any version can be compared
with the one before it, or with the last release.

**What this produces:** a static site in a folder OUTSIDE the repo
(`index.html` opens from disk; nothing is hosted, nothing is fetched). Flows,
every screen, and Changes, with a version picker and an iPhone and Android
switch. A config file and the change notes live in the repo; the pictures never
do, because they grow by megabytes every version.

**Why a sibling of screen-atlas and not part of it.** The atlas is one file in
the repo that anyone can build in an afternoon. This is a standing commitment: a
library outside the repo, notes per version, and a step at the end of other
skills. Folding it in would make the light job pay for the heavy one. The two
share the seam, the capture traps and the flow tracing, and this skill points at
the atlas for those rather than copying them.

## The honesty rules

These are what make the history worth trusting. The page states the first two on
its face, per version, and the script keeps the third.

1. **A recorded walk and a hand written order are different claims.** On Android
   the walk recorder taps through each flow, so its order is recorded and the
   ring shows what was tapped. A version captured screen by screen (each reached
   on its own by a seed link) has an order written by hand. The page labels each
   version with which it is. Never call a hand written order a recorded journey.
2. **iPhone capture is not automated by this skill.** There is no iPhone walk
   recorder. iPhone versions are captured screen by screen with the app's own
   smoke capture on a simulator, which needs a Mac. Say so whenever iPhone comes
   up; do not imply parity with Android.
3. **A pixel difference is not a change.** A difference is badged as a change only
   when the notes say what changed. Differences nobody has explained are listed
   apart, marked "not reviewed", and never badged. Noise (a scroll position, a
   generated sentence, a random pick) is marked as noise with its reason, and is
   never badged either.

## Running the scripts

Two scripts, each a Markdown file in this skill's `scripts/` folder holding one
fenced block. Pipe the block into Node from the project folder; nothing but the
library is written. With the path to this skill's folder filled in:

```
awk '/^````js$/{f=1;next} /^````$/{f=0} f' "<this skill's folder>/scripts/history.md" | node --input-type=module - <command> --config screen-history/config.mjs
```

- `scripts/history.md`: `add` (one platform of one version), `build` (compare and
  write the site, then print what needs a note), `status` (behind, and what needs
  a note; `--strict` exits 1 if either). No packages: PNGs are read and written
  with Node's own zlib, and it writes the page itself.
- `scripts/walk-android.md`: the Android walk recorder. Needs `adb`; Maestro is
  an optional fallback.

## 1. Check the seam, or stop here

Same seam as the screen atlas, and the same honest stop: read step 1 of the
screen-atlas skill. The app needs a seed deep link (a development only URL that
puts the app into a known state) and a screen manifest (its smoke tier's list of
every screen). Reuse both. If either is missing, say so plainly and offer to
build it with the see-it-work skill first. Do not fake a history from
screenshots taken by hand and call it captured.

Also check what you can capture here:

| Where you are | What can be recorded |
| --- | --- |
| Linux, Windows or a Mac with an Android emulator | Android, walked tap by tap |
| A Mac with Xcode and a simulator | iPhone, screen by screen (not walked) |
| A cloud session | Nothing. Say so and add it to the handoff |

## 2. Set it up (once per app)

1. **Config.** Write `templates/config.md` to `screen-history/config.mjs`. Fill
   `screens` from the smoke manifest, never a second list. Set `libraryDir`
   outside the repo (default `~/<app>-screen-history`), and `watch` to the
   folders that hold screen code.
2. **Walks (Android).** Write `templates/walks.md` to `screen-history/walks.mjs`.
   Trace each flow from the real navigation calls, the way step 4 of the
   screen-atlas skill says: a guessed order was wrong twice in a real run. Use
   the smoke manifest's ids as step keys, so a walk and a screen by screen
   capture of the same screen line up.
3. **Areas** (optional): group flows for the sidebar the way a person talks about
   the app (Onboarding, Log food, Settings), not by folder.
4. **Read `references/walk-traps.md`** before the first walk, and
   `references/capture-traps.md` (screen atlas) before any screen by screen
   capture.
5. Record the first version (step 3). It has nothing to compare with; Changes
   start with the second.

## 3. Record a version

A version is one build, captured on one or both platforms. Use the **same id for
both platforms** of one build so they sit together.

| When | `--kind` | `--id` |
| --- | --- | --- |
| A release, from the commit that shipped | `release` | the version number (default) |
| Main after a merge that changed a screen | `main` | default `main-<date>-<commit>` |

**Android, walked.** Build the capture build (release configuration, test seam
on, local server; see the walk traps), install it, then:

```
... walk-android.md | node --input-type=module - --walks screen-history/walks.mjs --out /tmp/<app>-walk [--maestro <path>]
```

If other sessions share the emulator, run it under `flock -o <lock file>` for its
whole length (see the walk traps). Read the summary line: any walk that stopped
early is either a stale walk or a real bug. Fix the walk, or report the bug; do
not record a version with a walk you know is stale without saying so in `--note`.

**iPhone, screen by screen (not automated here).** On a Mac, run the app's smoke
capture against a release build with the seam on, saving one `<screen id>.png` per
screen, on the same simulator every time. Pin the status bar first with
`xcrun simctl status_bar <device> override --time 9:41 --batteryState charged
--batteryLevel 100` (from Apple's `simctl` help; The Last Mile has not run it, so
check the result). If the app has no capture that saves screenshots, the screen
atlas's step 3 is the recipe.

**Then add and build:**

```
... history.md | node --input-type=module - add --config screen-history/config.mjs --from /tmp/<app>-walk --platform android --version 1.4.0 --kind release
... history.md | node --input-type=module - build --config screen-history/config.mjs
```

`add` takes `--commit` (defaults to HEAD) and orders versions by that commit's
date, so an old release captured today still sorts before newer ones. Adding the
same id and platform again replaces that set, so a bad capture is simply redone.
Use `--note` for anything a viewer must know ("only the two Today flows were
re walked").

**Look at it before calling it recorded.** Open a few captures (read the PNGs):
a walk that ran against the wrong app, a splash screen filed as a screen, or a
dev overlay all look fine in the summary and wrong in the picture.

## 4. Write the change notes

`build` and `status` list every screen that differs from the version before and
has no note, with how much of the screen differs and the two capture names. The
comparison already leaves out the status bar, anti aliasing, and content that
only scrolled up or down (on a real app, a list scrolled a few pixels went from
27% of the screen differing to 0.1%), so what is left is worth a look. Work the
list until it is empty:

1. **Look at both pictures** (`<library>/versions/<id>/<platform>/<capture>.png`,
   before and after). Read the images; do not judge from the percentage.
2. **Read what changed in the code:** `git log --oneline <before commit>..<after
   commit> -- <watch paths>`, and the diff of any commit that touches that screen.
3. **Write one of two things** under `changeNotes['<version id>']['<screen key>']`:
   - **A change:** one plain line a person would say about the screen. "Add
     recipe now opens a sheet that says what each choice does, instead of a pop
     up." Name what is seen, not components or files. One note covers the screen
     in every flow it appears in. Use `{ ios, android }` when the platforms differ.
   - **Noise:** `{ noise: 'why' }`, only when nothing a user would notice changed
     and you can name the cause: a scroll position, a generated sentence, a random
     pick, a date. If the same noise comes back every version, fix it at the
     source instead (seed the date, fix the random seed, keep the list short
     enough to fit) or, as a last resort, add an `ignore` box for that screen.
4. **Rebuild.** It prints any note that found no visible difference ("note with
   no visible difference, not shown"): a wrong key or a change that did not
   happen. Fix it.

**Never mark a real change as noise to clear the list.** When unsure, it is a
change: a wrong note is visible and gets fixed, a wrong noise mark hides the
change for good. A difference of a few hundredths of a percent is usually noise;
look anyway.

The "since last release" comparison uses the notes of every version since that
release, so notes written on main carry into the release. A release compared with
the previous release can still list a difference no version in between explained;
note it on the release id.

## 5. Keep it current

**A visual change is not finished until it is in the history.** The rule, and how
TLM's other skills end work, follow from that:

- **session-end:** when the project has a screen history config, run `status`.
  BEHIND or OPEN goes in the summary table and `CURRENT_WORK.md` as unfinished
  work, with the command that clears it.
- **ship:** after the release build passes its test, record it as a release
  version (`--kind release`, both platforms that can be captured here), write its
  notes, and rebuild.
- **see-it-work:** the before and after it shows for one change are not the
  history; once the change is on main, it still needs a recorded version.

**Automating it after merges.** Recording needs a running emulator and a capture
build, so nothing here records by itself. What can be automated is the reminder:

1. **A post merge hook** (`templates/post-merge.md`): after every merge or pull
   into main, it prints BEHIND or OPEN when they apply. Hooks are not committed,
   so each clone sets it up once, and the hook names the plugin's folder, which a
   plugin update can move (the hook says so when that happens).
2. **An orchestrator or a release script** that already merges or ships can run
   `status --strict` after it and refuse to call the job done while it fails.
3. Branches landed by `git rebase` skip the post merge hook (tested); the
   session-end check still catches them.

## Showing it

Open `<libraryDir>/index.html` in a browser. On a phone, copy or sync the whole
folder; the page works offline and at phone width. The address bar keeps the
version, platform and view, so a link to one change can be bookmarked.

Do not publish it anywhere the user did not ask for. It is every screen of an
unreleased product, developer screens and paywalls included.

## Finishing

Tell the user: where the site is, which version was recorded and on which
platforms, how it was captured (walked or screen by screen), the counts (screens,
changed, new, gone, noise), what still needs a note, and any walk that stopped
early. If iPhone was not captured, say why in one line.
