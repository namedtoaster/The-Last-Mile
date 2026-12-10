# The Last Mile

**`/ship` takes your app from your laptop to the App Store and Google Play.** Any
stack: Expo, React Native, Flutter, native iOS and Android, Capacitor, .NET MAUI and
wrapped web apps.

It finds what will get the app rejected before a reviewer does, checking it against
store traps that caught real apps (each with the official rule and the date it was
last checked), fixes what it can, builds the release, writes the store listing, and
uploads and submits after you say yes. The other skills in this plugin are for the
days between releases: an App Store review check, setup, session end, seeing a change work, a screen atlas,
a screen history kept per version, store listings, research, goals and more.

This folder is the plugin itself. The project around it (evals, checks, sync for
cloud sessions) lives in the repository's top folder.

## Install

```
/plugin marketplace add namedtoaster/the-last-mile
/plugin install the-last-mile@the-last-mile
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
asks for no keys, and its scripts read no environment variables or files outside
your project, apart from the screen history's own library folder, which you choose
and which stays on your machine. Some skills open public web pages
(store rules, the App Store search API) or, with your yes, upload to App Store
Connect and Google Play with your own accounts. The full list is in the privacy
policy linked above.

## Scripts

The plugin holds no programs. Three skills use scripts (the ship skill's status
board, store-listing's keyword check, and screen-history's library builder and
Android walk recorder), and see-it-work and screen-history hand code templates to
your project. Each is a Markdown file with the code in one fenced
block, so you can read every line first. A script is piped straight into Node
when it runs; a template is written into your project only when you set that part
up.

## License

MIT. See [LICENSE](LICENSE).
