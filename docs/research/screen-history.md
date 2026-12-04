# Screen history: how visual review tools handle versions, diffs and noise

What the screen-history skill borrows from the tools that already compare
screenshots for a living, and what it leaves out because a solo developer with no
CI server cannot use it.

Newest entry first. Each entry is dated.

## 2026-12-04: what should a "git for what the app looks like" take from Mobbin, Chromatic, Percy, Applitools and Emerge?

**Answer:** Compare each version with the one before it on disk (every tool's
baseline is "the last accepted capture", and nobody needs a server for that). Kill
noise at capture time first (fixed status bar, seeded data, animations off), then
ignore fixed regions, then compare on a coarse grid so anti aliasing never counts.
Make a human say what each difference is, because every one of these tools makes a
person accept or reject a difference; here that is a one line note or a noise mark,
kept in the repo. Group by screen so one note covers every flow the screen
appears in. Leave out required reviewers, hosted rendering and AI diffing.

### Detail

**Mobbin** (screen and flow library for published apps)

- Flows are shown as an overview of every screen, plus an "Interactive Mode" that
  shows one screen at a time and steps on through hotspots
  ([changelog, 2023-07-04](https://mobbin.com/changelog.md)).
- One switch for iOS, Android and Web of the same app
  ([changelog, 2023-11-10](https://mobbin.com/changelog.md)); search favours the
  latest version of each app (2026-08-05, same page).
- "Version history" is a paid feature ([pricing](https://mobbin.com/pricing)).
  How it is presented is not documented anywhere we could open.
- In one flow pulled through Mobbin's own search (Duolingo iOS onboarding, 20
  screens), every status bar read 9:41 with full bars: the status bar is cleaned
  before storage. One sample only.

**Chromatic** (Storybook visual tests)

- The baseline is "the most recent ancestor (commit) in the git history that has
  had Chromatic run against it", and "baselines only update when changes are
  accepted" ([branching and baselines](https://www.chromatic.com/docs/branching-and-baselines/)).
- `diffThreshold` defaults to 0.063 and anti aliased pixels are ignored unless
  asked for ([threshold](https://www.chromatic.com/docs/threshold/)).
- Elements are ignored with `data-chromatic="ignore"` (their example is a
  timestamp); the ignored element must keep its size
  ([ignoring elements](https://www.chromatic.com/docs/ignoring-elements/)).
- CSS animations and videos are paused; JavaScript animations are left to you
  ([animations](https://www.chromatic.com/docs/animations/)).
- Review is side by side with a toggleable diff highlight, comments per snapshot,
  and Approve, optionally required before merge
  ([UI Review](https://www.chromatic.com/docs/review/)).

**Percy and App Percy** (BrowserStack)

- New snapshots are compared with "previously approved" ones, carried forward for
  the life of the branch; main branch builds are approved automatically
  ([visual testing basics](https://www.browserstack.com/docs/percy/overview/visual-testing-basics)).
- `percyCSS` hides elements only in Percy's render
  ([Percy CSS](https://www.browserstack.com/docs/percy/advanced-snapshots/percy-css)).
- App Percy has three sensitivity levels; Strict flags anti aliasing, Relaxed only
  "the most prominent color shifts"
  ([diff sensitivity](https://www.browserstack.com/docs/app-percy/project-settings/diff-sensitivity)).
- Dynamic content: mock the value, or ignore the region by accessibility id, XPath
  or rectangle
  ([ignore dynamic elements](https://www.browserstack.com/docs/app-percy/stabilize-screenshots/ignore-dynamic-elements)).

**Applitools Eyes**

- Match levels: Strict (what a human eye would notice), Layout (elements appeared,
  disappeared or moved), Ignore Colors, Exact (not recommended), Dynamic (text
  patterns such as dates)
  ([match levels](https://applitools.com/docs/common/cmn-eyes-match-levels.html)).
- Ignore regions are "a last resort"; floating regions let an element move within
  bounds ([best practice](https://applitools.com/tutorials/concepts/best-practices/match-levels)).
- Similar differences are grouped ("the same pink shaded difference areas
  appearing in the same order") and accepting one accepts all
  ([test maintenance](https://applitools.com/tutorials/concepts/reviewing-tests/test-maintenance)).

**Emerge Snapshots, now Sentry Snapshots (beta)**

- The base is the earlier upload whose commit matches the base commit, so there
  are no golden images to maintain. Images are labelled modified, added, removed,
  renamed or unchanged, and shown three ways: split (side by side plus overlay),
  wipe, and onion skin
  ([reviewing snapshots](https://docs.sentry.io/product/snapshots/reviewing-snapshots.md)).
- `sentry snapshots diff ./base ./head` compares two local folders, default
  threshold 0.01, meant for a pre push hook
  ([local testing](https://docs.sentry.io/product/snapshots/local-testing.md)).
- Snapshots recorded on a developer's own machine flake when "the developer
  environment differs at all"
  ([Emerge docs](https://docs.emergetools.com/docs/snapshot-testing)).

**Playwright** `toHaveScreenshot`, as a free reference for the mechanics:
animations disabled and the caret hidden by default, `mask` paints a box over an
element, `threshold` 0.2 per pixel colour, plus `maxDiffPixels`
([page assertions](https://playwright.dev/docs/api/class-pageassertions)).

**git hooks.** `post-merge` "is invoked by git-merge, which happens when a git
pull is done on a local repository", and not when the merge fails on conflicts.
Rebase has its own hook, `post-rewrite`
([githooks](https://git-scm.com/docs/githooks)). That page does not say whether a
fast forward runs `post-merge`, so it was tested on 2026-12-04 with git 2.43.0 in
a scratch repo: `git merge --ff-only side` ran the hook (with argument 0), and
`git rebase side` did not. So a hook catches merges and pulls, including a
fast forward, but not a branch landed by rebase.

| Idea | Taken? | Why |
| --- | --- | --- |
| Baseline is the previous version on disk | Yes | Same rule as Chromatic's ancestor and Sentry's base commit, with no server |
| A second baseline, the previous release | Yes | A release is what users compare with; notes written on main carry into it |
| Fix noise at capture (9:41 status bar, seeded data, animations off) | Yes | Mobbin, Percy and Chromatic all do it before diffing |
| Ignore regions | Yes, last resort | The status bar always; others per screen in the config, as Applitools advises |
| Coarse comparison so anti aliasing never counts | Yes | Plays the part of Chromatic's threshold and anti aliasing rule |
| Tolerate a small scroll | Yes | Not in any tool above. A block counts only if it differs both as it is and after the best vertical alignment; on the author's app it took a scrolled list from 27% of the screen differing to 0.1% |
| A person accepts every difference | Yes, as a note | A change line or a noise mark in the config; unreviewed differences are listed, never badged |
| One decision covers the same change everywhere | Yes | Notes are per screen, so one note covers every flow the screen is in |
| Side by side with boxes | Yes | Split view; wipe and onion skin left for later |
| Flows with the tapped element marked | Yes, Android | No tool we found records what was tapped; Mobbin's hotspots are the nearest |
| Required reviewers, comment threads | No | Built for teams on a git host |
| Hosted rendering, AI diffs | No | Cost money, need a server |
| Branch baselines | No | A solo developer's history is a straight line of versions |

### Sources

- Mobbin changelog: https://mobbin.com/changelog.md (read 2026-12-04)
- Mobbin pricing: https://mobbin.com/pricing (read 2026-12-04)
- Chromatic, branching and baselines: https://www.chromatic.com/docs/branching-and-baselines/ (read 2026-12-04)
- Chromatic, threshold: https://www.chromatic.com/docs/threshold/ (read 2026-12-04)
- Chromatic, ignoring elements: https://www.chromatic.com/docs/ignoring-elements/ (read 2026-12-04)
- Chromatic, animations: https://www.chromatic.com/docs/animations/ (read 2026-12-04)
- Chromatic, UI Review: https://www.chromatic.com/docs/review/ (read 2026-12-04)
- Percy, visual testing basics: https://www.browserstack.com/docs/percy/overview/visual-testing-basics (read 2026-12-04)
- Percy CSS: https://www.browserstack.com/docs/percy/advanced-snapshots/percy-css (read 2026-12-04)
- App Percy, diff sensitivity: https://www.browserstack.com/docs/app-percy/project-settings/diff-sensitivity (read 2026-12-04)
- App Percy, dynamic elements: https://www.browserstack.com/docs/app-percy/stabilize-screenshots/ignore-dynamic-elements (read 2026-12-04)
- Applitools, match levels: https://applitools.com/docs/common/cmn-eyes-match-levels.html (read 2026-12-04)
- Applitools, test maintenance: https://applitools.com/tutorials/concepts/reviewing-tests/test-maintenance (read 2026-12-04)
- Sentry Snapshots, reviewing: https://docs.sentry.io/product/snapshots/reviewing-snapshots.md (read 2026-12-04)
- Sentry Snapshots, local testing: https://docs.sentry.io/product/snapshots/local-testing.md (read 2026-12-04)
- Emerge, snapshot testing: https://docs.emergetools.com/docs/snapshot-testing (read 2026-12-04)
- Playwright, page assertions: https://playwright.dev/docs/api/class-pageassertions (read 2026-12-04)
- git, githooks: https://git-scm.com/docs/githooks (read 2026-12-04)

### Unverified

- How Mobbin's version history is presented, and whether its hotspots mark the
  tapped element (unverified). Needs a paid account to look.
- App Percy masking the status bar by default, and Intelli-ignore covering images
  only (unverified, search results only; the pages redirected).

### Open questions

- Would a wipe or onion skin view earn its place beside split? Sentry offers all
  three; nobody has asked for it here yet.
