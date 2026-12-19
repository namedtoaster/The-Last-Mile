# The Last Mile Tools

The script-powered parts of [The Last Mile](../plugin/README.md), as an add-on
plugin. Install it from GitHub; it installs The Last Mile itself as a dependency, so
one command gets everything:

```
/plugin marketplace add namedtoaster/the-last-mile
/plugin install the-last-mile-tools@the-last-mile
```

## What it adds

- **improve-skill and extract-lessons:** send a fix to a skill, or a lesson from a
  session, back to The Last Mile as a pull request.
- **connect-tools:** connects Claude to the official MCP servers of the services the
  app uses (RevenueCat, PostHog, Sentry, Expo and more), from a checked list.
- **screen-history:** every version of what the app looks like, on your own machine.
  An Android walk recorder taps through each flow, and a page builder compares each
  version with the one before and the last release.
- **ship-board:** the release status board the ship skill keeps, drawn as an
  animated page that works on a phone and a colored board in the terminal.
- **sync:** brings a project's copy of the skills up to date from GitHub and pushes
  it, for devices that cannot load plugins.

Without this add-on, the ship skill still keeps and shows the board as a table, and
every other skill works the same. Only these features need it.

## Why it is separate

Anthropic's plugin directory takes plugins from organizations that are not Verified
only when they hold no runnable scripts. The Last Mile in the directory is the
skills-only edition. These features run scripts, pull skills from GitHub, or add MCP servers, or send changes to this repo, which the directory asks a person to approve, so they live here. Each script
is a Markdown file with the code in one fenced block, so you can read every line
before it runs; a skill pipes the block into Node from your project folder.

## Privacy

Same as The Last Mile: nothing is collected, no keys are asked for, and the scripts
read no environment variables or files outside your project, apart from the screen
history's library folder, which you choose and which stays on your machine. See the
[privacy policy](https://github.com/namedtoaster/the-last-mile/blob/main/PRIVACY.md).

## License

MIT. See [LICENSE](LICENSE).
