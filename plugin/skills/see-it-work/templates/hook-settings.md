# Test after edit hook settings

Merge the `hooks` block below into the project's `.claude/settings.json` (leave out the two comment lines; JSON has no comments). It runs `scripts/ui-test-hook.sh` after every Edit or Write.

````jsonc
// Merge the "hooks" block below into .claude/settings.json (without these two comment lines).
// After every Edit or Write, it runs scripts/ui-test-hook.sh, which runs the matching test.
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|MultiEdit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR/scripts/ui-test-hook.sh\"",
            "timeout": 180,
            "statusMessage": "Running matching UI test..."
          }
        ]
      }
    ]
  }
}
````
