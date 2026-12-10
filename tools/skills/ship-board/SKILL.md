---
name: ship-board
description: Turn the ship skill's release status file (store/status.json) into an animated page that works on a phone and a colored board in the terminal, checking every page the stores need to load. Part of The Last Mile Tools. Use when the ship skill says to show the board, when the user runs /ship status or asks where the release stands, and the project has a store/status.json.
---

# Ship board

The ship skill (in The Last Mile) keeps one row per thing between the app and the
stores in `store/status.json`, and its `references/board.md` says what goes in the
file: the rows, the states, the links. This skill draws it. The script is held in
`scripts/board.md` in this skill's folder, as a Markdown file with the code in one
fenced block, which is piped straight into Node. Never copy it into the project.

## Showing it

From the project root, with the path to this skill's folder filled in:

```
awk '/^````js$/{f=1;next} /^````$/{f=0} f' "<this skill's folder>/scripts/board.md" | node --input-type=module - store/status.json
```

The `awk` part takes the code out of its Markdown file exactly, and Node runs it from
the pipe, so nothing is written but the page (`store/status.html`, rebuilt every run,
so the project can ignore it in git). Options go after `store/status.json`:
`--html <file>`, `--no-check`, `--wait`, `--open`, `--no-color`, `--truecolor`.

It checks every row that has a `url` (a page the stores need to load), prints the
board, and writes the page. Then:

- **Hand the user the page itself.** It is the board meant for people, and a text
  summary is not a substitute. Use the first of these the session has:
  1. **An artifact tool** (publishes a page to claude.ai): publish
     `store/status.html`. Save the link in the status file as `"artifact"`, and next
     time update that same artifact by its link, so the user keeps one link that is
     always current. Mention the link in the reply.
  2. **A tool that sends files to the user:** send `store/status.html` so the app
     renders it.
  3. **Neither (a desktop terminal):** run with `--open` to open it in the browser,
     and give the file path.
- **Give the board's gist in a line or two,** led by what only the user can do, since
  the terminal output may not show its colors where the user reads it.
- Never report a page as live, or as broken, unless a check said so.

## Pages a session cannot reach

When the project has the GitHub checks workflow (the ship skill's
`templates/last-mile-checks.md`, installed as its `references/board.md` says), the
script reads the `last-mile-checks` branch with `git fetch` whenever it cannot reach
a page itself. For a fresh check after changing a row or fixing a page: commit and
push the status file (or start the workflow with the session's GitHub tools), then
run the script with `--wait`. It waits up to two minutes for results newer than the
file. A row GitHub has not checked yet says so and keeps its state.
