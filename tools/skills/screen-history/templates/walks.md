# Walks file

Write the code below to `screen-history/walks.mjs` in the project and replace the
example with the app's flows. The Android walk recorder drives it; the config
builds the flows on the page from it, so a recorded flow is exactly the path that
was walked.

Write each walk from the real navigation code and the real labels on screen, then
walk it. A walk that cannot finish stops and reports the step it could not reach;
fix the walk or the app, never the report.

````js
/**
 * Every flow, tap by tap, as a person does it. Read by the walk recorder.
 *
 * Exports:
 *   APP_ID             the Android application id
 *   SEED_LINK(name)    the app's development only seed link for a named state
 *   WALKS              the flows
 *   TIMING             optional waits in ms: { launch, freshLaunch, seed, relaunch }
 *   BAND               optional { top, bottom }: where a target must sit to be
 *                      tapped (below a pinned header, above a floating tab bar)
 *   isFixed(sel)       optional: true for a header or tab that is never scrolled to
 *   RESET_PERMISSIONS  optional: permissions revoked on a fresh start, e.g. ['CAMERA']
 *
 * A walk: { id, title, summary, start, steps }
 *   start  'fresh' (app data cleared), '<seed>' (seeded, then cold started again),
 *          'fresh+<seed>' (cleared, then seeded), or 'launch' (opened as it is)
 *
 * A step:
 *   key      which screen this is (a smoke manifest id where there is one). Change
 *            notes are written against keys, and one key can appear in many walks
 *   title    the screen's plain name
 *   caption  what to do to reach the next step, naming the thing tapped
 *   note     optional: what the screen is for
 *   waitFor  a selector that proves the screen is up before the shot
 *   prep     actions BEFORE the shot: { scrollTo }, { scroll }, { tap }, { type },
 *            { back }, { hideKeyboard }, { wait }, { waitGone }
 *   act      the tap that leads on: { target, type?, swipe?, longPress?, tapLeft?,
 *            noScroll?, after? }, or { back }, or { scroll }
 *   then     actions after the tap, not photographed
 *   caveat   shown under the step when something cannot be shown here
 *
 * Selectors: { id } (a test id), { text } (exact label), { textStarts },
 * { textHas } (any case), { desc } (accessibility label), plus { index } when
 * several match and { ringParent } to ring the button around a label.
 */
export const APP_ID = 'com.example.app';
export const SEED_LINK = (name) => `exampleapp://test-seed?screen=${name}&force=1`;

const home = (target, caption) => ({
  key: 'home',
  title: 'Home',
  waitFor: { id: 'screen-home' },
  act: { target, noScroll: true },
  caption,
});

export const WALKS = [
  {
    id: 'first-run',
    title: 'First run',
    summary: 'The very first open on a new phone, through to the home screen.',
    start: 'fresh',
    steps: [
      {
        key: 'welcome',
        title: 'Welcome',
        waitFor: { text: 'Get started' },
        act: { target: { text: 'Get started' } },
        caption: 'Tap Get started',
      },
      { key: 'home', title: 'Home', waitFor: { id: 'screen-home' } },
    ],
  },
  {
    id: 'settings',
    title: 'Change a setting',
    summary: 'From home into settings.',
    start: 'demo',
    steps: [
      home({ id: 'settings-tab' }, 'Tap Settings in the tab bar'),
      { key: 'settings', title: 'Settings', waitFor: { id: 'screen-settings' } },
    ],
  },
];
````
