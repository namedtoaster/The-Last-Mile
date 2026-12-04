# Screen history config

Write the code below to `screen-history/config.mjs` in the project (next to the
smoke tier is fine too; the commands take its path), then fill in the app's own
values. It is the only app specific input the history script reads, and it is
committed, because the change notes in it are part of the project's record.

Fill it from what the app already has. Do not write a second list of screens:
`screens` comes from the smoke manifest, and `flows` from the walks file (Android
walks) or the screen atlas's flows file (an order written by hand).

````js
/**
 * Screen history config: everything about this app that the history script needs.
 * The script itself knows nothing about any app.
 *
 *   app          the name shown on the page
 *   libraryDir   where versions and the site live: OUTSIDE the repo, because it
 *                grows by megabytes every version and none of it is source
 *   platforms    each platform captured, with the share of the screen height to
 *                leave out of every comparison (the status bar)
 *   watch        the folders that hold screen code; status counts commits there
 *                since the newest version to say the history is behind
 *   screens      every screen, from the smoke manifest: { title?, skip?, ignore? }
 *                skip:   why it cannot be captured (shown, never hidden)
 *                ignore: [[x, y, w, h], ...] boxes, fractions of the screen, left
 *                        out of comparisons (a clock, an ad). A last resort: fix
 *                        the data first (a seeded date, a fixed random seed)
 *   areas        optional sidebar tree: [{ id, title, flows: [...] }] or
 *                [{ id, title, groups: [{ id, title, flows: [...] }] }]
 *   flows        { id: { title, summary, steps: [{ screen, key?, title?, caption?, note?, caveat? }] } }
 *                For a version captured screen by screen. A walked version keeps
 *                the flows it was walked with instead
 *   changeNotes  { '<version id>': { '<screen key>': note } } where a note is
 *                'one plain line saying what changed', or { all, ios, android }
 *                lines, or { noise: 'why this difference is not a change' }
 */
import { SMOKE_CASES } from '../e2e/smoke/manifest.mjs'; // the app's own screen list
import { WALKS } from './walks.mjs'; // remove if the app has no Android walks yet

const screens = Object.fromEntries(
  SMOKE_CASES.map((c) => [c.id, { skip: c.skip }]),
);

// Flows from the walks: each step's screen is the walk's capture name, and its key
// names the screen it shows, so one change note covers that screen everywhere.
const flows = Object.fromEntries(
  WALKS.map((w) => [
    w.id,
    {
      title: w.title,
      summary: w.summary,
      steps: w.steps.map((s, i) => ({
        screen: `${w.id}.${String(i + 1).padStart(2, '0')}`,
        key: s.key,
        title: s.title,
        caption: s.caption,
        note: s.note,
        caveat: s.caveat,
      })),
    },
  ]),
);

const changeNotes = {
  // Written after each build, from the commits between the two versions:
  // '1.4.0': {
  //   paywall: 'Premium screen now lists what you get, starting with recipe import.',
  //   today: { noise: 'the tip of the day is picked at random' },
  // },
};

export default {
  app: 'Your App',
  libraryDir: '~/your-app-screen-history',
  platforms: {
    ios: { label: 'iPhone', ignoreTop: 0.065 },
    android: { label: 'Android', ignoreTop: 0.055 },
  },
  watch: ['app/', 'src/components/'],
  screens,
  areas: [],
  flows,
  changeNotes,
};
````
