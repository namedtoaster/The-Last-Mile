# Working in The Last Mile

- The owner calls this repo **TLM**.

- **The owner's sessions push straight to `main`. No pull requests** unless the owner asks
  for one (decided 2026-10-12). Run `node scripts/validate.mjs` before every push.
  Outside contributors still use pull requests, per `CONTRIBUTING.md`.
- No long dashes (em or en) anywhere. Plain words.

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
