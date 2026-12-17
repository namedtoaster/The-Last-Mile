# Privacy

The Last Mile collects nothing. It has no server, no analytics and no account.

The skills run inside your own AI agent, on your machine or in your own cloud session,
with that agent's permissions. What they read and change stays in your project,
with one exception: **screen-history** (in the Tools add-on) keeps its screenshots in a folder you choose
outside the project (by default in your home folder), because they grow with every
version. That folder stays on your machine; nothing is uploaded.

Some skills reach the internet when you use them:

- **fact-check, research, store-listing and others** open public web pages, such as
  Apple's and Google's own documentation, to check a rule or a fact.
- **connect-tools** helps you add official MCP servers from vendors you already use
  (RevenueCat, Sentry, Expo and others). You sign in to each one yourself, and that
  vendor's own privacy policy applies to it.
- **ship** uploads your build, store listing and privacy answers to App Store Connect
  and Google Play Console, using your own accounts, and only after you say yes.
- **store-listing** sends the keyword phrases you are weighing to Apple's public
  App Store search, to see which apps already rank for each.
- **search-pages** sends topic phrases to Google's public search suggestions, and,
  if you set it up with your own Google account, reads your site's figures from
  Google Search Console.
- **fact-check** reads this repo's saved copies of official pages from GitHub.
- **sync** copies the latest skills from this GitHub repo into your project.
- **session-end** pushes your commits to your project's own git remote, if it has
  one, as your settings say.
- **improve-skill and extract-lessons**, when you run them, open a public pull
  request (or an issue) on this repo with a change to a skill, after removing
  anything specific to your project.

If you report a rejection through a GitHub issue, what you write there is public on
GitHub. Leave out anything you don't want shared.

Questions: [open an issue](https://github.com/namedtoaster/the-last-mile/issues).
