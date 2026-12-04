# Post merge reminder

A git hook that runs after every merge into the checkout, including `git pull` and
a fast forward `git merge --ff-only` (tested 2026-12-04, git 2.43.0), and says
when screen code changed since the newest version in the history. It does not
run after `git rebase`. It only reminds: recording needs a running emulator or
simulator and a capture build, which a hook cannot assume.

Write the block below to `.git/hooks/post-merge` in the project and make it
executable (`chmod +x .git/hooks/post-merge`). Hooks are not committed, so each
clone that wants the reminder sets it up once. Replace the two paths: where the
plugin's screen-history folder is on this machine, and the config's path. If the
project already has a post-merge hook (or a hook manager such as Husky or
Lefthook), add the two command lines to it instead of replacing it.

````sh
#!/bin/sh
# Screen history: say when the screens changed since the last recorded version.
# Only on the main branch, where versions are recorded from.
branch=$(git rev-parse --abbrev-ref HEAD)
[ "$branch" = "main" ] || exit 0
script="/path/to/the-last-mile/plugin/skills/screen-history/scripts/history.md"
if [ ! -f "$script" ]; then
  # A plugin update can move its folder. Say so rather than go quiet.
  echo "screen history: no script at $script (the plugin moved?). Run the screen-history skill to fix this hook."
  exit 0
fi
awk '/^````js$/{f=1;next} /^````$/{f=0} f' "$script" \
  | node --input-type=module - status --config screen-history/config.mjs | grep -E '^(BEHIND|OPEN)' || true
exit 0
````
