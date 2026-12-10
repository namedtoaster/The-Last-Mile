# The Last Mile

**`/ship` takes your app from your laptop to the App Store and Google Play.** Any
stack: Expo, React Native, Flutter, native iOS and Android, Capacitor, .NET MAUI and
wrapped web apps.

It finds what will get the app rejected before a reviewer does, checking it against
store traps that caught real apps (each with the official rule and the date it was
last checked), fixes what it can, builds the release, writes the store listing, and
uploads and submits after you say yes. The other skills in this plugin are for the
days between releases: an App Store review check, setup, session end, seeing a change work, a screen atlas,
store listings, research, goals and more.

This folder is the plugin itself, the skills-only edition: the same plugin that is
in Anthropic's plugin directory. The project around it (evals, checks, sync for
cloud sessions, and the Tools add-on) lives in the repository's top folder.

## Install

```
/plugin marketplace add namedtoaster/the-last-mile
/plugin install the-last-mile@the-last-mile
```

Two features run scripts and come with the add-on instead: the screen history and
the animated status board. To get them too, install the add-on, which installs this
plugin with it (see [Two editions](https://github.com/namedtoaster/the-last-mile#two-editions)):

```
/plugin install the-last-mile-tools@the-last-mile
```

Then, in your app's folder:

```
/ship
```

## Links

- **Documentation:** https://github.com/namedtoaster/the-last-mile#readme
- **Support and bug reports:** https://github.com/namedtoaster/the-last-mile/issues
- **Privacy policy:** https://github.com/namedtoaster/the-last-mile/blob/main/PRIVACY.md
- **Security reports:** https://github.com/namedtoaster/the-last-mile/blob/main/SECURITY.md

## Privacy

The Last Mile collects nothing. It has no server, no analytics and no account. It
asks for no keys and runs no script of its own. Some skills open public web pages
(store rules, the App Store search API) or, with your yes, upload to App Store
Connect and Google Play with your own accounts. The full list is in the privacy
policy linked above.

## No scripts of its own

This edition runs no script of its own: it holds skills, the references they read,
and code templates. A template is a Markdown file with the code in one fenced block,
which see-it-work, setup or ship writes into your project only when you set that part
up, so you can read every line first; from then on it is your project's code (the
test after edit hook and the screen coverage check are scripts your project runs). Where a job needs a command, Claude runs the
tools your project already has (your build tools, `git`, `adb`, Maestro) or fetches a
public page. The two script-powered features are in the Tools add-on, above.

## License

MIT. See [LICENSE](LICENSE).
