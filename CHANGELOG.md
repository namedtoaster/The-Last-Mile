# Changelog

## 0.6.4 (unreleased)

- **No text tells Claude how to get past a site's defences.** The directory policy
  refused 0.6.3 (2026-12-19) for it. fact-check no longer tries another fetch tool
  after a block or login wall; it searches, then asks the user. mine-community uses
  a forum's public feed and the user's own saved page, with no talk of what scripts
  are refused. search-pages no longer sends a browser user agent; a run of empty
  answers means stop and wait. domains.md drops a leftover saved copy line.
- **`validate.mjs` blocks that wording in `plugin/`.**

## 0.6.3 (unreleased)

0.6.2 passed the security scan, and the directory policy refused it (2026-12-19)
for "something that needs a person's approval": sending data elsewhere, sending a
key to a second domain, having the user install another plugin, or a lasting
change. It named no file, so every likely match is gone from `plugin/`:

- **improve-skill and extract-lessons move to The Last Mile Tools.** Both open
  public pull requests or issues on this repo from inside the user's project.
- **ship no longer files trap reports.** After a rejection it says in one line that
  the repo's issues page takes them; it drafts and sends nothing.
- **search-pages no longer signs a service account key** to call Google's API. It
  works from a Search Console export the user gives it.
- **The plugin README no longer gives the add-on's install command,** and
  screen-atlas and the status board no longer link to the add-on's install.
- **see-it-work asks before installing the test after edit hook.**

## 0.6.2 (unreleased)

- **connect-tools moves to The Last Mile Tools.** 0.6.1 passed the security scan
  but the directory policy refused it (2026-12-19): plugin text may not tell Claude
  or the user to add an MCP server the plugin does not declare. connect-tools does
  exactly that, with an add command and address for each vendor.
- **reference-hunt points to the Mobbin connector** in Claude's connector directory
  instead of Mobbin's MCP setup page, and `facts.md` drops the MCP page link. setup
  no longer names connect-tools as the next step.
- **`validate.mjs` blocks MCP add commands and MCP addresses in `plugin/`.**

## 0.6.1 (unreleased)

- **sync moves to The Last Mile Tools.** The directory's security scan refused 0.6.0
  (2026-12-17) for "loads code or instructions from outside the plugin": sync fetches
  `sync/sync.mjs` from GitHub, runs it, and copies in skills from the repo. That is
  the add-on's job now; `plugin/` holds no step that downloads and runs anything.
- **connect-tools no longer gives an unpinned `@latest` command** for Firebase's
  server. It says to install the Firebase CLI, then add its `mcp` command.
- **No skill reads The Last Mile's saved page copies from GitHub any more.**
  fact-check, the ship sweep's rulebooks, Play Console steps and the status board
  now open the official page directly. If it will not load, they try another route,
  then a search (a lead only), then ask the user to paste it. The weekly snapshot
  job still runs for maintainers.
- **The status board's workflow template pins `actions/checkout`** to a full commit
  hash (v4.4.0) instead of the `v4` tag.
- **`validate.mjs` blocks these in `plugin/`:** an `@latest` package, a skill that
  fetches a script, and a GitHub Action not pinned to a full commit hash.

## 0.6.0 (unreleased)

- **Two editions: a skills-only plugin for Anthropic's directory, and a Tools add-on
  from GitHub.** The directory's validate of 0.5.0 (2026-12-10) still refused
  restricted files: from an organization it has not Verified, it takes no file the
  plugin's text names in a shell or interpreter command, no file with code outside a
  fenced block, and no more than 500 KiB of files other than images (0.5.0 had
  507,756 bytes). The scripts held in Markdown and piped into Node were exactly
  that, so instead of working around the rule, `plugin/` no longer holds them:
  - **`plugin/` (The Last Mile)** is skills, references and code templates only, and
    is what the directory gets. Its non-image files are now 377,790 bytes.
  - **`tools/` (The Last Mile Tools)** is a new add-on plugin in the same
    marketplace, with `screen-history` (moved here whole, with its walk recorder and
    page builder) and a new `ship-board` skill (the animated status board, the old
    `ship/scripts/board.md`). It lists The Last Mile as a dependency, so
    `/plugin install the-last-mile-tools@the-last-mile` installs both.
- **ship shows the board without a script.** It checks each page itself and shows
  the board as a table in the reply, reads GitHub's page checks from the
  `last-mile-checks` branch itself, and hands over the animated page as well when
  `ship-board` is installed.
- **store-listing's keyword check is a step, not a script.** Claude asks Apple's
  public search API for the top 10 apps per phrase and counts the same two numbers
  (apps under 100 ratings, phrase in the name). `scripts/keyword-check.md` is gone.
- **see-it-work's Maestro flows are written from instructions.** The two `.yaml`
  templates are gone; `references/layers.md` says what the smoke flow and a journey
  do, step by step.
- **screen-atlas, session-end, ship and see-it-work** say when a step needs the
  Tools add-on, with a link to the README's "Two editions".
- **sync copies both folders.** `sync/sync.mjs` now copies `plugin/skills` and
  `tools/skills`. A project's copy from before 0.6.0 removes `screen-history`; the
  sync skill and `sync/README.md` say to fetch the new copy.
- **`validate.mjs` enforces the new clauses** for `plugin/`: no `scripts/` folder,
  no YAML or JSON file but `plugin.json`, no command (in a code span or fenced block)
  that names a file of the plugin, and non-image files under a 450 KiB budget. It
  also checks `tools/` skills, and that a `plugin/` skill names only `plugin/` files.

## 0.5.0 (unreleased)

- **Ready for Anthropic's plugin directory again.** The directory's check of 0.2.0
  (2026-11-18) and of 0.3.0 (2026-12-02) asked for a secret to come from a
  `userConfig` option marked `sensitive` instead of from the user's machine. The
  plugin ships no MCP server or hook that needs a secret, so the fix is to stop
  pointing at one: the Last Mile checks workflow now pushes with the sign in
  `actions/checkout` already set up, instead of naming `secrets.GITHUB_TOKEN`;
  `connect-tools` no longer suggests a `${NAME}` environment variable in `.mcp.json`
  and says never to look for a key on the machine, only to ask the user;
  `ship/references/stacks.md` uses `YOUR_KEY_ID` placeholders and says secret build
  values come from the user, not the machine. `claude plugin validate plugin` passes
  with no directory findings. Submit the `plugin` folder, not the repository root.
- **New skill: `app-store-review`.** A short entry point under the name the stores
  use (Apple's "App Review Guidelines", Google's "Prepare your app for review"). It
  runs ship's sweep mode, or ship's rejection step when the user pastes a rejection,
  and stops before any build or upload. `ship` is unchanged.
- **README: Fixes merged upstream.** The two fixes from the sweep that other apps'
  maintainers merged: RenzoBeux/Dashboarr#509 and skepjandi/gitnotes#1837.

## 0.4.0 (unreleased)

- **New skill: `screen-history`, git for what the app looks like.** Keeps every
  release, and main after any merge that changes a screen, in a static site in a
  folder outside the repo (nothing hosted). Flows, every screen, and a Changes
  view with before and after side by side, the differing areas boxed and the
  status bar left out, against the previous version or the previous release. A
  difference is badged only when a one line note says what changed; noise is
  marked with its reason; anything unexplained is listed as not reviewed and
  never badged. The comparison tolerates content that only scrolled a few pixels,
  which on the author's app took one list screen from 27% different to 0.1%. Android flows are recorded tap by tap with the tapped element
  ringed; iPhone is captured screen by screen and the page says which is which.
  Built from the screen library in the author's own app and made app agnostic:
  two scripts held in Markdown (`screen-history/scripts/history.md`, which reads
  and writes PNGs with Node's zlib and writes the page itself, so no packages and
  no viewer files ship; and `walk-android.md`), plus templates for the config,
  the walks file and a post merge reminder hook. Research behind it:
  `docs/research/screen-history.md`.
- **`session-end`, `ship`, `see-it-work`: a visual change is not finished until it
  is in the screen history.** When a project keeps one, session-end runs its
  status check and carries BEHIND or OPEN into the handoff, ship records each
  release, and see-it-work says its screenshots do not replace the history.
  `screen-atlas` points at the new skill.

## 0.3.0 (unreleased)

- **The plugin moved into `plugin/`, so Anthropic's plugin directory can take it.**
  The directory refused 0.2.0 on 2026-11-18 by automatic policy check: from an
  organization that is not Verified it accepts only Markdown, text, JSON, YAML and
  images, no file starting with `#!`, no `package.json`, and only the `plugin.json`
  fields it lists. The skills now live in `plugin/skills`, and the marketplace
  points at `./plugin`; install steps are unchanged. Evals, checks, sync and the
  workflows stay in the top folder, outside what is submitted.
- **Scripts and code templates are Markdown now.** The status board
  (`ship/scripts/board.md`), the keyword check (`store-listing/scripts/keyword-check.md`),
  the Last Mile checks workflow, and see-it-work's hook, seam, smoke and coverage
  templates each hold their code in one fenced block. A script is piped straight
  into Node, with no file written; a template is written to its place in the
  project. Each does what it did before. The status board no longer reads
  `NO_COLOR` or `COLORTERM` from the environment; it takes `--no-color` and
  `--truecolor` instead. The checks workflow passes its results path as an argument.
- **`plugin.json` drops `supportUrl`, `documentationUrl` and `privacyPolicyUrl`,**
  fields Claude Code does not read. The links are in `plugin/README.md`.
- **`sync`: works with the new layout.** `sync/sync.mjs` reads `plugin/skills`, and
  falls back to `skills/` for older versions. A project with an older copy of
  `sync.mjs` sees it stop with "no such file"; the sync skill now replaces the copy
  and runs it again.
- `scripts/validate.mjs` checks the plugin folder against the directory's rules (file
  types, `#!`, banned names, `plugin.json` fields) and that every template a skill
  names exists.

## 0.2.0 (unreleased)

- **`see-it-work`: lock a shared emulator with `flock -o`.** Sessions that take turns
  on one emulator with plain `flock` locked each other out for good: the first `adb`
  call starts the adb server inside the lock, the server inherits the locked file,
  and it never exits. `-o` drops the lock when the command itself ends. Tested with a
  background child on Linux: held without `-o`, free with it.

- **`session-end`: a merge handoff needs the same machine and filesystem.** The
  worktree fast-forward handoff only works when the orchestrator reads the same repo
  the agent committed to. An agent in a cloud sandbox, container or separate clone
  can say ready for a branch the orchestrator will never find. Step 7 now has the
  agent confirm it shares the main checkout's `.git` before saying ready, and say
  where the commits really are when it does not.

- **`session-end`: an agent in a worktree cannot merge to main, so it hands off a
  fast-forward.** A coding agent started in its own git worktree is normally blocked
  from touching main, so a "push to main" step cannot finish from there. The push step
  now has the agent rebase onto the local main, re-run the checks and say the branch is
  ready, and leaves `git merge --ff-only` to the orchestrator that owns the main
  checkout. Fast-forward only keeps main identical to what was checked.

- **`see-it-work`: two new simulator gotchas.** A worktree whose `node_modules` is a
  symlink to another checkout made an Expo Router app open on "Welcome to Expo" with
  no screens; a hardlinked copy (`cp -al`) fixed it. And the first tap after a test
  seed link on the Android emulator is often lost while the screen settles, so wait
  for the anchor and tap again before calling a button broken.

- **`session-end`: a gotcha has to say what was measured, and label a guess.** An
  entry written while a fix was still unverified was read by the next session as the
  settled cause, which sent it to defend the wrong fix instead of re-reading the
  symptom. The gotcha step now asks for the evidence, and for an untested fix to say
  so.

- **`build-a-baseline`: new skill.** For the failure where the same question gets a
  different confident answer every session, and the user eventually says they cannot
  trust anything you tell them. The fix is to move the answer out of judgement and into
  a fixed scoring rule over measured data: an outside formula rather than one you
  invented (because a formula you invented is one you can quietly adjust, and the user
  cannot tell refining from rationalising), the subjective inputs frozen in a dated file
  with "never change a number to make a favoured option win" written at the top, the
  cheap measuring instrument validated against the trusted one on a single case with its
  limits recorded in the script, and falsification thresholds written down BEFORE the
  test runs so a result cannot be reinterpreted into a pass. Two findings from the
  session it came out of, both of which could have gone the other way: a vendor's
  difficulty score tested against an independently measured quantity came back at
  Spearman 0.788 and monotonic across every band, so it was real; and the assumption
  that a multiplicative formula would beat an additive one was tested and lost, 0.552
  against 0.665. Carries the rule that attractiveness and feasibility are two scores and
  never one, since even the better formula separated achievable from impossible options
  at only 0.665 where 0.5 is a coin flip, which is the argument for making feasibility a
  hard gate rather than another term in the sum. The finished baseline document must
  carry its own superseded-decisions list so withdrawn advice cannot be resurrected.

- `mine-community`: three rules added, each from a real failure in one session.
  **Two posts by the same author are one source**, so check the handle and the product
  name before using the word convergence, because a founder promoting one product posts
  variations across several communities and a merged harvest shows you both copies
  without saying they are related. **Check a claim against the user's own tools and data
  BEFORE recommending it**, which is an ordering rule: a post praising a $10 tool became
  a recommendation to buy something the project already owned, and a post about paying
  for data access became a recommendation to spend money the vendor's own documentation
  says is unnecessary, and withdrawing advice an hour after giving it costs more trust
  than the finding was worth. **Say which findings are measurements and which are
  claims**, explicitly and in the output, because a founder cannot calibrate trust across
  a mixed list and needs to know that the numbers from their own account have been
  stable while the strangers' posts have not.

- `search-pages`: carries the verified negatives for the AI search surface, so nobody
  spends a session on a ritual. An `llms.txt` file does nothing (97% of them get zero bot
  requests across 137,210 domains, and Google says Search ignores it), Google's own
  position is that generative AI optimization is still SEO so there is no second
  discipline to buy, and the published mentions-beat-backlinks correlations are stated
  with the caveat that they show which brands get named rather than what makes an engine
  name them. Also: how to read Search Console from the command line and its three auth
  traps, the two silent failure modes of the autocomplete endpoint (an empty list where
  an error belongs, and a throttled run that reads as a niche with no demand), and the
  reason a negative assertion on a rendered page fails in both directions at once.
  Also: re-read the source for every specific fact on the day you publish, because the
  facts you are most confident about are the ones taken from your own notes rather than
  looked up, and a comparison page that is wrong about a number has spent its
  credibility on its own thesis.

- ship: keeps a rejection log in `store/rejections/`, one small file per rejection with
  the reviewer's words redacted, the fix and the general rule. Drafted by the agent and
  written on one yes, completed when the fixed build is approved, and checked on every
  later sweep so the same rejection never costs the app twice.

- `ship`: a first release and an update are now treated as two different jobs, said
  out loud in the first line of the reply. An update skips the accounts and web pages
  steps, scopes the sweep to what changed since the last approved build, reports every
  long standing finding as one line and an offer rather than as rows, and has no
  status board unless the user asks for one. When they do ask, the update board is
  about four rows and the progress ring measures the release's test checklist instead
  of work finished months ago. Board rows also get rules: the user's words, no
  questions as rows, and an exact link or no link, because a link to a console's front
  door is not help.

- `ship`: the status board gains a `risk` state, for a rule the app may be breaking
  that has already shipped through approved releases. The board had only `blocked`,
  so on an app already in the stores every long standing finding painted red next to
  the one that was actually stopping the release. The sweep now also checks a listing
  rule against the live listing rather than the project's draft copy, and names which
  store the rule belongs to.

- New skill `extract-lessons`: harvests a finished session for anything general enough
  to help beyond one project, routes it to the right skill, spots when a cluster of
  homeless lessons means the toolkit has a gap, and recognises when a body of knowledge
  is its own domain and wants a separate repo rather than bloating this one. Its stated
  default outcome is to find nothing.

- Other agents: the README says plainly that only Claude Code is tested, a "Doesn't
  work in my agent" form and label take reports, and CONTRIBUTING asks whoever adds
  support for an agent to keep it working.

- Contributing a trap is easier: "This caught me" is now a form whose fields match a
  trap entry, and a `trap` label exists for it. ship drafts the report itself after a
  rejection, with the project's details stripped. improve-skill can add a trap and
  works through a fork for anyone without push access. CONTRIBUTING promises a reply
  within 48 hours.

- Websites: setup asks whether the project is web only and sets a website goal;
  session-end words checklist items for the live site after a deploy; see-it-work
  has a website section (Playwright screenshots at phone and desktop widths, real
  sign in, journeys from the real arrival URL); ship stops early for a web only
  project instead of walking store steps.

- reference-hunt: picks the platform from the rules file before searching, so a
  web only project gets web screens from Mobbin instead of iOS ones, and uses live
  public pages in place of store listings when the project is a website.

- setup: looks at the user's other projects for a rules file that already says how
  they like to be talked to, and offers to carry that and any "every repo"
  decisions over, instead of asking again.

- connect-tools: after connecting a server, checks this app's project is in the
  account it reached, since people often have two accounts with a vendor.

- sync: a way to set up the project copy when the agent refuses to run a script it
  just downloaded (use a local clone of the source), and a check for the plugin
  being enabled as well, which loads every skill twice, with the command that turns
  it off for one project.

- mine-community now reads a community's public feed first, instead of asking the
  user to open a URL in a signed in browser and save the file. Reddit refuses its
  JSON endpoint to scripts but answers the Atom feed with the full post body, so
  the manual step was unnecessary. The saved page stays as the fallback for when
  there is no feed or the scores are needed, and the skill now says what a feed
  cannot tell you: at most 25 entries, and no score or comment count.

- New skill: store-listing. Picks keywords by checking who already owns each phrase
  (a small script asks Apple's public search API for the top apps and their rating
  counts), spends the name and subtitle on one lane, writes both stores' copy and the
  first three screenshot captions, finds a screenshot look from the live listings,
  and keeps a dated keyword file with a baseline and change log. Ship's listing step
  now hands off to it.
- ship: TestFlight is an option, not a step. A release build installed straight from
  Xcode is enough to test on iOS, and many people submit straight to review.
- The sync guide now covers the whole loop for anyone's repos: plugin or project copy,
  a one prompt setup, updating the plugin, and using your own fork as the source so
  your skill fixes reach your projects before (or without) a pull request here.
- Every ship reference re-checked claim by claim against the saved official pages
  (2026-10-19). Fixed wrong or stale rules (template apps, login exceptions, account
  deletion, screenshot sizes, DNS record rules, RevenueCat launch steps), added missed
  ones (Google health declaration, contacts permission, Test Store key crash, first
  subscription ships with an app version), and marked what is only experience.
- Keeping the facts accurate is now a routine, not a one off. The weekly snapshot job
  opens a "Re-check facts" issue naming which reference files cite a page that
  changed or failed. Fact-check covers every ship reference and console steps, with a
  new status for what the user's own screen showed, and Apple's script-built
  documentation pages are now saved through Apple's JSON.
- Play Console's Create app form now asks for the package name, which Google's help
  page does not show yet. The trap says so, and that the user's screen beats the page.
- ship: where the 12 closed test testers actually come from. Reciprocal testing
  communities fill the headcount quickly and cannot answer the engagement question the
  production application asks, so a test made only of swaps can hold 12 for the full 14
  days and still be sent back for more testing. The trap now names that as the cause of
  the April 2026 refusal.
- ship: record where the store pages are hosted when another project's server
  serves them, and check a static only host can answer app links before relying
  on it. session-end: the summary ends with a table of items, with what needs the
  user first.

- New skill, one-time-surface: for anything meant to appear once and then stop,
  a coach mark, tooltip, primer or review ask. The three questions that decide
  whether it works for real people, why a count beats a boolean, the rule that
  nothing may be decided from a store that has not answered yet (and that a
  failed read must still answer), and the number to watch after release, which
  is how many eligible people never saw it.

- New skill, lean-out: find the structural clutter that is making every new
  change land wrong, ranked by what it would have prevented rather than by
  taste. Produces an audit and a list to work through in pieces, says plainly
  when not to run it, and carries the loop for doing the work: green before and
  after is the floor, and every extracted rule needs a test verified red by
  reverting, because a suite that was green while the bug existed will be green
  after you refactor it.

- New skill, feature-demo: builds a tap-through demo of a feature in the app's own
  colours and fonts, so a flow can be seen and argued with before it is finished,
  with references for the preview harness and the traps that waste the most time.

- New skill, connect-tools: finds the services a project uses, connects their
  official MCP servers with the right scope, proves each one works, and records
  them in the rules file. Ships a list of 18 official servers checked on the
  vendors' own pages on 2026-10-17, and names the two stores that have none.

- Contributing: a policy for outside skills and tools published elsewhere. Point
  at them rather than copying them in, check the thing exists before
  recommending it, read what a script will run, test one of its claims against
  the primary source, and date the recommendation.

- see-it-work: how to test a state only a real paying or comped customer can
  reach, by granting a throwaway identity the entitlement through the provider's
  own API and revoking it after, plus the rule that an item nobody can perform
  does not belong on a release checklist.

- New payments reference for ship: store products and RevenueCat in the order they
  must be set up, with RevenueCat's own docs saved weekly by the snapshot job.
- The ship journal keeps stats: sessions, days, hands on time in consoles and tokens,
  next to the level and platforms chosen. `docs/IDEAS.md` holds the next two ideas:
  a leaderboard that rewards shipping well, and shipping from a phone end to end.
- Release levels and platforms: setup asks which stores (both, iOS only, Android
  only) and how much before the first launch (Quick ship, Standard, Full features),
  saves both in Settings, and ship plans only that much (`references/levels.md`).
- ship's rejection sweep now walks the full rulebooks (Apple's App Review
  Guidelines, Google Play's Developer Program Policy and Health Content policy),
  section by section from saved copies, and checks bundled content and copy as well
  as code. The traps stay as the list of what has actually caught apps.
- New trap: content a model rewrote can lose its safety caveat, and how to guard
  the prompt and check the bundled content.
- ship keeps a journal from the first run to live on both stores (`store/journal.md`):
  what moved, who did it, what was caught, the user's own words and screenshots,
  ready to become a launch post at the end.
- A status board for ship: one row for everything between the app and the stores,
  kept in `store/status.json`. `scripts/board.mjs` shows it as an animated page that
  works on a phone and as a board in the terminal, and checks the web pages the
  stores need are live. No dependencies. Run `/ship status` to see where you stand.
  Pages a cloud session cannot reach are checked from GitHub by a small workflow,
  so a blocked network never leaves a row unknown. No settings or keys.
  Rows that need you carry links straight to where it gets done (the domain search
  with your name filled in, the console page), as buttons on the page.
- New `/sync` skill: updates a project's copy of the skills, commits and pushes,
  so cloud sessions on the phone never need a command run by hand.
- New domains reference for ship: when a domain is worth it, the bare domain DNS
  rule, and where to add records and email forwarding at Porkbun, Namecheap,
  Cloudflare, GoDaddy and Squarespace, for Railway, Vercel, Netlify and GitHub Pages.
- A weekly job saves a text copy of every official page the traps cite into
  `sources/` on the `snapshots` branch, and fact-check reads it when a session's network blocks the page
  (cloud sessions block Google's help site by default). No settings needed, and a
  changed copy flags a rule that moved.
- ship asks about the web pages the stores need (privacy policy, support, account
  deletion) in its first step, since the privacy link is built into the app, and
  says when a custom domain is worth it.
- New trap: settle the bundle id and package name before the first upload. The Apple
  privacy trap now covers the link inside the app (5.1.1), and the Google closed test
  trap now says it applies to every app on the account, not only the first.
- fact-check keeps going when a page is blocked: other routes, a domain limited
  search as a lead, and the exact host to allow in the session's network settings.
- ship works for any stack: Expo, React Native, Flutter, native iOS and Android,
  Capacitor, .NET MAUI, Kotlin Multiplatform, and web apps that need wrapping. A new
  stacks reference covers versions, builds and uploads for each, from official docs.
- ship works without setup, keeps its answers in `SHIPPING.md`, drafts the store
  listing and privacy answers, and uploads and submits after asking.
- Nine new traps checked against official pages on 2026-10-12, including wrapped
  websites (4.2), social login (4.8), demo accounts, privacy manifests and web apps
  on Google Play. Expo only traps moved to their own section.
- New facts: listing limits, screenshot sizes and the current Xcode minimum.
- README leads with `/ship`.
- improve-skill: fix a skill that misfired, from inside the project where it
  happened, as a pull request here. session-end now lists skill problems.
- sync: a script and a GitHub workflow that copy the skills into a project's
  `.claude/skills/`, so cloud sessions on the phone and web can use them.

## 0.1.0 (unreleased)

- First public version with nine skills: setup, session-end, see-it-work,
  reference-hunt, research, set-goals, port-feature, ship and fact-check.
- see-it-work templates: the test after edit hook, a test only seed link, smoke cases
  and a coverage check.
- Store traps reference with sources and verification status: 13 of 20 traps
  checked against official pages on 2026-10-11.
- Facts file for numbers that change, including store fees and Mobbin pricing.
- Contribution setup: templates, code owners and a validation check for pull requests.
