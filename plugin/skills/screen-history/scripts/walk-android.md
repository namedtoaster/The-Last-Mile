# Android walk recorder

Walks every flow in the app's walks file on an Android emulator or device, tap by
tap, and photographs each step with a ring on what is tapped next. Node 18 or
later and `adb`; no packages, no network. Maestro is optional, as a fallback for
screens `uiautomator` cannot read. It writes only into the `--out` folder.

Pipe the code block below straight into Node from the app's project folder. With
the path to this skill's folder filled in:

```
awk '/^````js$/{f=1;next} /^````$/{f=0} f' "<this skill's folder>/scripts/walk-android.md" | node --input-type=module - --walks screen-history/walks.mjs --out /tmp/<app>-walk
```

Read `references/walk-traps.md` before the first run on a new app.

````js
/**
 * Walk every flow on an Android device or emulator, tap by tap, and photograph each step.
 *
 *   ... | node --input-type=module - --walks <walks.mjs> --out <folder>
 *         [--only flow,flow] [--device emulator-5554] [--adb <path>] [--maestro <path>] [--lock <file>]
 *
 * Unlike a capture that deep links to each screen on its own, this starts every
 * flow from a screen the person already knows and does what they would: before
 * each tap it photographs the screen, finds the element it is about to tap in the
 * live UI tree, records that element's box (the ring drawn on the step), then taps
 * it. So a flow can only be recorded if its path really exists in the build.
 *
 * Output: <out>/<flow>.<NN>.png for every step, and <out>/walk.json with the ring
 * for each picture, which screen each picture shows, the flows as walked, the
 * device, and any step that could not be reached, with why. The screen history's
 * add command reads walk.json.
 *
 * What it touches: the device through adb (and Maestro's hierarchy command when
 * --maestro is given), the walks file, and the --out folder. No network, no
 * environment variables. --lock <file> wraps each device command in `flock -o`,
 * for an emulator other sessions share; never also wrap this whole script in
 * flock on the same file, or it waits on itself.
 *
 * The walks file is the app's own: see the skill's walks template for its shape.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  const next = argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[argv[i].slice(2)] = true;
  else args[argv[i].slice(2)] = argv[++i];
}
if (!args.walks || !args.out) {
  console.error('Pass --walks <the app\'s walks file> and --out <folder for the screenshots>.');
  process.exit(1);
}
const ADB = String(args.adb || 'adb');
const MAESTRO = args.maestro ? String(args.maestro) : null;
const LOCK = args.lock ? String(args.lock) : null;
const DEVICE = String(args.device || 'emulator-5554');
const out = resolve(String(args.out));
const W = await import(pathToFileURL(resolve(String(args.walks))).href);
const { WALKS, APP_ID, SEED_LINK } = W;
if (!Array.isArray(WALKS) || !APP_ID) {
  console.error('The walks file must export WALKS (a list) and APP_ID, and SEED_LINK if any walk is seeded.');
  process.exit(1);
}
const TIMING = { launch: 6000, freshLaunch: 9000, seed: 12000, relaunch: 7000, ...(W.TIMING || {}) };
const BAND = { top: 0.2, bottom: 0.86, ...(W.BAND || {}) };
const isFixed = typeof W.isFixed === 'function' ? W.isFixed : () => false;
const only = args.only ? new Set(String(args.only).split(',')) : null;
mkdirSync(out, { recursive: true });

const resultFile = join(out, 'walk.json');
const results = existsSync(resultFile)
  ? JSON.parse(readFileSync(resultFile, 'utf8'))
  : { rings: {}, missing: {}, keys: {}, flows: {} };
results.keys ??= {};

function run(cmd, cmdArgs, opts = {}) {
  const [bin, list] = LOCK ? ['flock', ['-o', LOCK, cmd, ...cmdArgs]] : [cmd, cmdArgs];
  return execFileSync(bin, list, {
    encoding: opts.binary ? 'buffer' : 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: opts.timeout ?? 60000,
    stdio: ['ignore', 'pipe', opts.quiet ? 'ignore' : 'pipe'],
  });
}
const adb = (a, opts) => run(ADB, ['-s', DEVICE, ...a], opts);
const sh = (cmd, opts) => adb(['shell', cmd], opts);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let screen = null;
function screenSize() {
  if (!screen) {
    const m = /(\d+)x(\d+)/.exec(sh('wm size'));
    screen = { w: Number(m[1]), h: Number(m[2]) };
  }
  return screen;
}

// ---- The UI tree ----------------------------------------------------------
// uiautomator refuses to read a screen that never goes idle (anything that keeps
// animating), failing with "could not get idle state". Maestro reads the tree
// without waiting for idle, so it is the fallback when --maestro is given.
function dump() {
  try {
    const xml = adb(['exec-out', 'uiautomator', 'dump', '/dev/tty'], { timeout: 30000, quiet: true });
    const at = xml.indexOf('<?xml');
    if (at >= 0) return parseXml(xml.slice(at, xml.lastIndexOf('</hierarchy>') + 12));
  } catch {
    /* fall through */
  }
  if (!MAESTRO) return [];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const json = run(MAESTRO, ['--device', DEVICE, 'hierarchy'], { timeout: 90000, quiet: true });
      const nodes = [];
      const walk = (n) => {
        const a = n.attributes || {};
        const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(a.bounds || '');
        if (b) nodes.push(node(a.text, a.accessibilityText, a['resource-id'], a.class, a.clickable, b));
        (n.children || []).forEach(walk);
      };
      walk(JSON.parse(json.slice(json.indexOf('{'))));
      if (nodes.length) return nodes;
    } catch {
      /* try again */
    }
  }
  return [];
}
function node(text, desc, id, cls, clickable, b) {
  return {
    text: text || '', desc: desc || '', id: (id || '').replace(/^.*:id\//, ''), cls: cls || '',
    clickable: clickable === 'true' || clickable === true, x1: +b[1], y1: +b[2], x2: +b[3], y2: +b[4],
  };
}
function parseXml(xml) {
  const nodes = [];
  const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#10;/g, '\n').replace(/&amp;/g, '&');
  for (const m of xml.matchAll(/<node ([^>]*?)\/?>/g)) {
    const a = {};
    for (const kv of m[1].matchAll(/([\w-]+)="([^"]*)"/g)) a[kv[1]] = unescape(kv[2]);
    const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(a.bounds || '');
    if (b) nodes.push(node(a.text, a['content-desc'], a['resource-id'], a.class, a.clickable, b));
  }
  return nodes;
}

/**
 * Selector: { id } (a test id), { text } (exact label), { textStarts }, { textHas }
 * (any case), { desc } (accessibility label), { cls }, { clickable }, { minY, maxY }
 * (fractions of the screen), { index } when several match (top to bottom), and
 * { ringParent } to ring the button that holds the label rather than the words.
 */
function matches(n, sel) {
  const label = n.text || n.desc;
  const { h } = screenSize();
  if (sel.id && n.id !== sel.id) return false;
  if (sel.text && n.text !== sel.text && n.desc !== sel.text) return false;
  if (sel.textStarts && !label.startsWith(sel.textStarts)) return false;
  if (sel.textHas && !label.toLowerCase().includes(sel.textHas.toLowerCase())) return false;
  if (sel.desc && n.desc !== sel.desc) return false;
  if (sel.cls && !n.cls.endsWith(sel.cls)) return false;
  if (sel.clickable && !n.clickable) return false;
  if (n.x2 - n.x1 <= 1 || n.y2 - n.y1 <= 1 || n.y1 >= h || n.y2 <= 0) return false;
  if (sel.minY != null && n.y1 < sel.minY * h) return false;
  if (sel.maxY != null && n.y2 > sel.maxY * h) return false;
  return true;
}
function find(nodes, sel) {
  const hits = nodes.filter((n) => matches(n, sel)).sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);
  const idx = sel.index ?? 0;
  const hit = hits[idx < 0 ? hits.length + idx : idx];
  if (!hit || !sel.ringParent) return hit || null;
  const holders = nodes
    .filter((n) => n.clickable && n.x1 <= hit.x1 && n.y1 <= hit.y1 && n.x2 >= hit.x2 && n.y2 >= hit.y2)
    .sort((a, b) => (a.x2 - a.x1) * (a.y2 - a.y1) - (b.x2 - b.x1) * (b.y2 - b.y1));
  return holders[0] && holders[0].y2 - holders[0].y1 < screenSize().h * 0.5 ? holders[0] : hit;
}
async function waitFor(sel, timeoutMs = 30000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const hit = find(dump(), sel);
    if (hit) return hit;
    await sleep(700);
  }
  return null;
}
async function waitGone(sel, timeoutMs = 60000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (!find(dump(), sel)) return true;
    await sleep(1000);
  }
  return false;
}

// ---- Actions ------------------------------------------------------------
const center = (n) => [Math.round((n.x1 + n.x2) / 2), Math.round((n.y1 + n.y2) / 2)];
const tapNode = (n) => sh(`input tap ${center(n).join(' ')}`);
function typeText(text) {
  // `input text` takes %s for a space and needs shell characters escaped.
  sh(`input text ${text.replace(/ /g, '%s').replace(/([()&;|<>'"\\$`!*?])/g, '\\$1')}`);
}
async function scroll(dir = 'down', amount = 0.45) {
  // Down the right edge: a swipe that starts on a text box is taken as a touch
  // on the box, not a scroll.
  const { w, h } = screenSize();
  const x = w - 40, a = Math.round(h * 0.7), b = Math.round(h * (0.7 - amount));
  sh(dir === 'down' ? `input swipe ${x} ${a} ${x} ${b} 400` : `input swipe ${x} ${b} ${x} ${a} 400`);
  await sleep(900);
}
// A target must sit inside the band (below any pinned header, above a floating
// tab bar) to be tapped and plainly seen. Above the band scrolls back up.
async function scrollTo(sel, max = 10, dir = 'down') {
  const { h } = screenSize();
  let last = null;
  for (let i = 0; i <= max; i++) {
    const hit = find(dump(), sel);
    if (hit && hit.y2 < h * BAND.bottom && hit.y1 > h * BAND.top) return hit;
    if (hit && isFixed(sel)) return hit;
    if (hit && last && hit.y1 === last.y1) return hit; // scrolling moved nothing: take it
    last = hit;
    await scroll(hit && hit.y1 <= h * BAND.top ? 'up' : dir, 0.3);
  }
  return find(dump(), sel);
}
async function prep(a) {
  if (a.scrollTo) return scrollTo(a.scrollTo, a.max, a.dir);
  if (a.scroll) return scroll(a.scroll, a.amount);
  if (a.wait) return sleep(a.wait);
  if (a.back) { sh('input keyevent 4'); return sleep(1200); }
  if (a.hideKeyboard) { sh('input keyevent 111'); return sleep(800); }
  if (a.waitGone) return waitGone(a.waitGone, a.timeout);
  if (a.type) { typeText(a.type); return sleep(600); }
  if (a.tap) {
    const hit = await waitFor(a.tap, a.timeout ?? 15000);
    if (!hit) {
      if (a.optional) return;
      throw new Error(`nothing matched ${JSON.stringify(a.tap)}`);
    }
    tapNode(hit);
    return sleep(a.after ?? 1200);
  }
}

// ---- Starting a flow ----------------------------------------------------
function demoStatusBar() {
  // One fixed clock, full battery and signal, no notification icons, so the
  // status bar reads the same in every capture of every version.
  sh('settings put global sysui_demo_allowed 1');
  const b = (extra) => sh(`am broadcast -a com.android.systemui.demo -e command ${extra}`);
  b('enter');
  b('clock -e hhmm 0941');
  b('battery -e level 100 -e plugged false');
  b('network -e wifi show -e level 4 -e mobile show -e datatype none -e level 4');
  b('notifications -e visible false');
}
/**
 * start: 'launch' (opened as it is, nothing cleared), 'fresh' (app data cleared,
 * nothing seeded), '<seed>' (seeded with that
 * seed name), or 'fresh+<seed>' (cleared, then seeded). A seeded walk seeds, then
 * COLD STARTS the app again before step one: anything decided the moment the
 * first screen mounts (a sign in ask, a one time sheet) is decided before a seed
 * link lands, so the launch the seed happened on shows the previous state.
 */
async function launch(kind) {
  sh(`am force-stop ${APP_ID}`);
  const fresh = kind === 'fresh' || kind.startsWith('fresh+');
  const seed = kind === 'fresh' || kind === 'launch' ? null : kind.replace(/^fresh\+/, '');
  if (fresh) {
    sh(`pm clear ${APP_ID}`);
    for (const p of W.RESET_PERMISSIONS || []) {
      try { sh(`pm revoke ${APP_ID} android.permission.${p}`); } catch { /* not requested */ }
    }
  }
  const start = () => sh(`monkey -p ${APP_ID} -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1`);
  start();
  await sleep(fresh ? TIMING.freshLaunch : TIMING.launch);
  if (seed) {
    if (!SEED_LINK) throw new Error(`walk starts from seed "${seed}" but the walks file exports no SEED_LINK`);
    sh(`am start -a android.intent.action.VIEW -d '${SEED_LINK(seed)}' ${APP_ID} > /dev/null 2>&1`);
    await sleep(TIMING.seed);
    sh(`am force-stop ${APP_ID}`);
    start();
    await sleep(TIMING.relaunch);
  }
  demoStatusBar();
}

// ---- Run ------------------------------------------------------------------
const model = (() => { try { return sh('getprop ro.product.model').trim(); } catch { return ''; } })();
const { w: sw, h: shh } = screenSize();
results.device = `${model || 'Android'} ${sw}x${shh}`;
for (const walk of WALKS) {
  if (only && !only.has(walk.id)) continue;
  console.log(`\n== ${walk.id}`);
  for (const k of Object.keys(results.rings)) if (k.startsWith(walk.id + '.')) delete results.rings[k];
  for (const k of Object.keys(results.keys)) if (k.startsWith(walk.id + '.')) delete results.keys[k];
  for (const f of readdirSync(out)) if (f.startsWith(walk.id + '.') && f.endsWith('.png')) unlinkSync(join(out, f));
  delete results.missing[walk.id];
  const flow = { title: walk.title, summary: walk.summary, start: walk.start || 'fresh', steps: [] };
  results.flows[walk.id] = flow;
  let captured = 0;
  try {
    await launch(walk.start || 'fresh');
    for (let i = 0; i < walk.steps.length; i++) {
      const step = walk.steps[i];
      const name = `${walk.id}.${String(i + 1).padStart(2, '0')}`;
      for (const a of step.prep || []) await prep(a);
      if (step.waitFor) {
        const hit = await waitFor(step.waitFor, step.optionalScreen ? 8000 : step.timeout ?? 30000);
        if (!hit && step.optionalScreen) { console.log(`  (skipped optional step ${i + 1} ${step.key})`); continue; }
        if (!hit) throw new Error(`step ${i + 1} (${step.key}): never saw ${JSON.stringify(step.waitFor)}`);
      }
      if (step.act?.target && !step.act.noScroll) await scrollTo(step.act.target, 16);
      await sleep(step.settle ?? 1500);
      // Read the tree BEFORE the shot so the ring matches the picture.
      const nodes = dump();
      writeFileSync(join(out, `${name}.png`), adb(['exec-out', 'screencap', '-p'], { binary: true }));
      captured = i + 1;
      results.keys[name] = step.key;
      flow.steps.push({ capture: name, key: step.key, title: step.title, caption: step.caption, note: step.note, caveat: step.caveat });
      let ring = null;
      const act = step.act;
      if (act?.target) {
        const hit = find(nodes, act.target);
        if (!hit) throw new Error(`step ${i + 1} (${step.key}): nothing to tap for ${JSON.stringify(act.target)}`);
        const { w, h } = screenSize();
        ring = [hit.x1 / w, hit.y1 / h, (hit.x2 - hit.x1) / w, (hit.y2 - hit.y1) / h].map((v) => +v.toFixed(4));
        const [x, y] = center(hit);
        if (act.swipe) sh(`input swipe ${x} ${y} ${x} ${y + act.swipe} 600`);
        else if (act.longPress) sh(`input swipe ${x} ${y} ${x} ${y} 900`);
        else if (act.tapLeft) sh(`input tap ${hit.x1 + 60} ${y}`);
        else tapNode(hit);
        if (act.type) { await sleep(900); typeText(act.type); }
      } else if (act?.back) sh('input keyevent 4');
      else if (act?.scroll) await scroll(act.scroll, 0.5);
      if (ring) results.rings[name] = ring;
      console.log(`  ${name} ${step.key}${ring ? ' ring ' + ring.join(',') : ''}`);
      for (const a of step.then || []) await prep(a);
      await sleep(act?.after ?? 1500);
    }
  } catch (e) {
    // `at` counts the flow's recorded steps, so it lines up with the page's numbering.
    results.missing[walk.id] = { at: flow.steps.length + 1, why: e.message };
    // Keep the steps not reached in the flow, so the page shows where it stopped.
    for (let i = flow.steps.length; i < walk.steps.length; i++) {
      const s = walk.steps[i];
      flow.steps.push({ capture: `${walk.id}.${String(i + 1).padStart(2, '0')}`, key: s.key, title: s.title, caption: s.caption, note: s.note, caveat: s.caveat });
    }
    console.log(`  ! ${e.message}`);
  }
  writeFileSync(resultFile, JSON.stringify(results, null, 1));
}
writeFileSync(resultFile, JSON.stringify(results, null, 1));
// Put the real status bar back for whoever uses the device next.
try { sh('am broadcast -a com.android.systemui.demo -e command exit'); } catch { /* fine */ }
const gaps = Object.entries(results.missing);
console.log(`\nWrote ${out}${gaps.length ? `. ${gaps.length} walk${gaps.length === 1 ? '' : 's'} stopped early: ${gaps.map(([k, v]) => `${k} at step ${v.at}`).join(', ')}` : ''}`);
````
