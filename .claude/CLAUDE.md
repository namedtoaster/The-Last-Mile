# Working in The Last Mile

- The owner calls this repo **TLM**.

- **The owner's sessions push straight to `main`. No pull requests** unless the owner asks
  for one (decided 2026-10-12). Run `node scripts/validate.mjs` before every push.
  Outside contributors still use pull requests, per `CONTRIBUTING.md`.
- No long dashes (em or en) anywhere. Plain words.
- **The plugin is the `plugin/` folder** (decided 2026-12-01, after Anthropic's plugin
  directory refused 0.2.0). It is skills only (decided 2026-12-10, after the
  directory refused 0.5.0 on restricted files; the likely hits, unconfirmed because
  the refusal names no file, were scripts held in Markdown and piped into Node): no
  script, no YAML flow, no command that names a plugin file, under 450 KiB of
  non-image files. A code template (one fenced block written into the user's
  project) is fine. Anything that runs a script goes in `tools/`, The Last Mile
  Tools, a GitHub only add-on that lists `the-last-mile` as a dependency. No `#!`
  files, no env reads, no `plugin.json` fields outside the directory's list.
  `validate.mjs` enforces it. The folder to submit to the directory is `plugin`.

## Gotchas

- **2026-11-09: a worktree session's git command is refused when it is not plain.**
  Symptom: from a session in `.claude/worktrees/<name>`, the harness refused
  `git -C "$(git worktree list | head -1 | cut -d' ' -f1)" merge --ff-only <branch>`
  ("names git in a form too complex to verify"), and a Python heredoc that ran git
  ("cannot be shown to stay inside the worktree"). The same merge written plainly,
  `git -C /home/dave/git/The-Last-Mile merge --ff-only <branch>`, ran and fast-forwarded
  main. Observed. Rule: write the main checkout's path out in full, with no `$(...)`,
  pipes or scripts around git. If even the plain form is refused, hand the command off.
- **2026-11-09: the handed-off merge reported "repo path missing".** The process that
  ran the merge said `/home/dave/git/The-Last-Mile` did not exist, though this session
  saw it with `git worktree list` and `ls` at the same moment. Unconfirmed guess:
  that process ran outside this WSL2 Linux filesystem (Windows side or another host).
  To settle it, check where the merging process runs. Rule: a handoff names the
  machine and shell the command must run in, not only the command.
- **2026-12-04: the evals "ran" in 0 seconds with every fixture "no ship-findings.json
  written".** Cause, measured: `claude` was not on the session shell's PATH (it lives in
  `~/.local/bin`), so `spawnSync('claude')` failed and run.mjs scored nothing. It still
  appended ten empty lines to `evals/results/history.jsonl`. Rule: run the evals with
  `PATH=$HOME/.local/bin:$PATH node evals/run.mjs`, and if a run takes 0 seconds per
  fixture, revert history.jsonl before committing.
- **2026-12-10: the directory's "use a `user_config` option (`sensitive: true`)" finding
  fires on text, not only on code.** It stayed on 0.3.0 after every env read in the
  scripts was gone. What was left: a workflow template naming `secrets.GITHUB_TOKEN`,
  connect-tools suggesting a `${NAME}` variable in `.mcp.json`, and an `altool --apiKey
  <key>` example. 0.5.0 removed all three (placeholders are `YOUR_KEY_ID` style).
  Unconfirmed which one tripped it: the refusal names no file. Rule: in `plugin/`, never
  tell Claude or the user to read a secret from the machine; ask the user, or use
  `YOUR_...` placeholders. A submission's folder is fixed: moving to `plugin/` needs a
  new submission with plugin path `plugin`, not a new push.
