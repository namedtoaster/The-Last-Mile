# Last Mile checks workflow

Write the workflow below, exactly as it is, to `.github/workflows/last-mile-checks.yml` in the project. Install it only in a GitHub project, as `references/board.md` says.

````yaml
# Checks the pages in store/status.json load, from GitHub's network, and saves the
# results to the last-mile-checks branch. The ship skill's status board reads them
# when its own session cannot reach a site (cloud sessions block most of the web).
#
# Copy to .github/workflows/last-mile-checks.yml. Runs when store/status.json is
# pushed, and from the Actions tab. No schedule: a six hourly run used up a free
# account's Actions minutes (2026-10-30). From The Last Mile:
# https://github.com/namedtoaster/the-last-mile

name: Last Mile checks

on:
  push:
    paths: ['store/status.json']
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: last-mile-checks
  cancel-in-progress: false

jobs:
  pages:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0

      - name: Earlier results
        run: git fetch -q --depth=1 origin last-mile-checks && git show FETCH_HEAD:checks.json > "$RUNNER_TEMP/checks.json" || echo '{"pages":{}}' > "$RUNNER_TEMP/checks.json"

      - name: Check the pages
        run: |
          node --input-type=module - "$RUNNER_TEMP/checks.json" <<'EOF'
          import { readFileSync, writeFileSync, existsSync } from 'node:fs';
          const out = process.argv[2];
          const saved = JSON.parse(readFileSync(out, 'utf8'));
          const status = existsSync('store/status.json') ? JSON.parse(readFileSync('store/status.json', 'utf8')) : { items: [] };
          const urls = [...new Set((status.items ?? []).map((i) => i.url).filter((u) => /^https?:\/\//.test(u ?? '')))];
          for (const url of urls) {
            const checked = new Date().toISOString();
            try {
              const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'the-last-mile-checks' } });
              saved.pages[url] = { ok: res.ok, status: res.status, checked };
            } catch (e) {
              saved.pages[url] = { ok: false, status: 0, error: String(e.cause?.code ?? e.name ?? 'error'), checked };
            }
            console.log(url, saved.pages[url].ok ? 'loads' : 'fails', saved.pages[url].status || saved.pages[url].error);
          }
          writeFileSync(out, JSON.stringify(saved, null, 2) + '\n');
          EOF

      # Pushes with the sign in actions/checkout already set up, so no token is named here.
      - name: Save to the last-mile-checks branch
        run: |
          blob="$(git hash-object -w "$RUNNER_TEMP/checks.json")"
          tree="$(printf '100644 blob %s\tchecks.json\n' "$blob" | git mktree)"
          commit="$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit-tree "$tree" -m 'Page checks')"
          git push -qf origin "$commit:refs/heads/last-mile-checks"
````
