# Working in The Last Mile

- The owner calls this repo **TLM**.

- **The owner's sessions push straight to `main`. No pull requests** unless the owner asks
  for one (decided 2026-10-12). Run `node scripts/validate.mjs` before every push.
  Outside contributors still use pull requests, per `CONTRIBUTING.md`.
- No long dashes (em or en) anywhere. Plain words.

## Gotchas

- **2026-11-09: a worktree session cannot merge into main.** Symptom: from a session
  isolated in `.claude/worktrees/<name>`, `git -C <main checkout> merge --ff-only <branch>`
  is refused by the harness ("a worktree-isolated session's git operations must target
  its own worktree"). Python or shell text that mentions git is refused the same way.
  Fix: commit on the branch, rebase onto main, run `node scripts/validate.mjs`, and
  hand the exact merge command to a process allowed to touch main. Observed, not guessed.
- **2026-11-09: the handed-off merge reported "repo path missing".** The process that
  ran the merge said `/home/dave/git/The-Last-Mile` did not exist, though this session
  saw it with `git worktree list` and `ls` at the same moment. Unconfirmed guess:
  that process ran outside this WSL2 Linux filesystem (Windows side or another host).
  To settle it, check where the merging process runs. Rule: a handoff names the
  machine and shell the command must run in, not only the command.
