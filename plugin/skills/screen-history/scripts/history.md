# Screen history script

Keeps every version of what the app looks like and builds the site that shows it.
Node 18 or later, no packages, no network: PNG files are read and written with
Node's own zlib, and the page it writes is plain HTML, CSS and script that opens
from disk. Three commands: `add`, `build` and `status`. It writes only inside the
library folder named in the app's config.

Pipe the code block below straight into Node from the app's project folder, so
nothing is written but the library. Never copy it into the project. With the path
to this skill's folder filled in:

```
awk '/^````js$/{f=1;next} /^````$/{f=0} f' "<this skill's folder>/scripts/history.md" | node --input-type=module - status --config screen-history/config.mjs
```

The page it builds is written by this same script (the `viewer` function near the
end becomes `history.js`), so the plugin carries no HTML or JavaScript files.

````js
/**
 * Screen history: every version of what an app looks like, kept on your own
 * machine, with a Changes view of what differs between versions.
 *
 *   add     copy a folder of screenshots in as one version of one platform
 *   build   compare versions and write the site (index.html opens from disk)
 *   status  is the history current, and does any difference still need a note
 *
 * Usage (piped from its Markdown file, see the skill):
 *   ... | node --input-type=module - add --config <file> --from <folder> --platform android
 *         --version 1.4.0 [--kind release|main] [--commit <sha>] [--id <id>] [--label <text>]
 *         [--date <iso>] [--note <text>] [--source walk|screens|hand]
 *   ... | node --input-type=module - build  --config <file> [--library <folder>]
 *   ... | node --input-type=module - status --config <file> [--strict]
 *
 * What it touches: it reads the config file you point it at, the capture folder,
 * the library folder, and asks `git` in the current folder for commit dates and
 * counts. It writes only inside the library folder. No network, no environment
 * variables, no packages: PNG reading and writing use Node's own zlib.
 *
 * The library on disk, plain enough to read by hand:
 *   <library>/versions/<id>/<platform>/meta.json       version, commit, date, how it was captured
 *   <library>/versions/<id>/<platform>/<capture>.png   the capture, untouched
 *   <library>/versions/<id>/<platform>/<capture>.sm.png  360px wide, for rows and grids
 *   <library>/diffs/<before>__<after>/<platform>.json  cached comparison
 *   <library>/index.html, history.css, history.js, data.js   the site
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

// The page's styles. Light and dark follow the system.
const CSS = `:root{--bg:#f6f6f4;--panel:#fff;--ink:#1c1c1e;--muted:#6b6b70;--line:#e2e2e0;--accent:#2f6fde;--chg:#d9480f;--new:#2b8a3e;--ring:#e8590c;--hl:rgba(230,73,128,.9)}
@media (prefers-color-scheme:dark){:root{--bg:#141416;--panel:#1d1d20;--ink:#ececee;--muted:#9a9aa0;--line:#2e2e33;--accent:#6ea0ff;--chg:#ff8a4c;--new:#5fd07a}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0}code{font-size:.9em}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.top{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;padding:10px 16px;background:var(--panel);border-bottom:1px solid var(--line)}
.brand{display:flex;flex-direction:column;line-height:1.15;margin-right:auto}.brand span{font-size:12px;color:var(--muted)}
.menu{display:none;font-size:20px;width:36px;height:36px;border-radius:8px}
.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
select{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:6px 8px;max-width:72vw}
.seg,.tabs{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden}
.seg button,.tabs button{padding:6px 12px;font-size:14px}.seg button[aria-pressed=true],.tabs button[aria-current=page]{background:var(--accent);color:#fff}
.seg button:disabled{opacity:.4;cursor:not-allowed}
.count{display:inline-block;margin-left:6px;min-width:18px;padding:0 5px;border-radius:9px;background:var(--chg);color:#fff;font-size:12px}.count:empty{display:none}
.shell{display:flex;min-height:calc(100vh - 58px)}
.side{width:240px;flex:none;padding:12px 8px;border-right:1px solid var(--line);background:var(--panel);overflow:auto;position:sticky;top:58px;height:calc(100vh - 58px)}
.no-side .side,.no-side .menu{display:none!important}
.side-head{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);padding:4px 8px}
.node{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:6px 8px;border-radius:7px;font-size:14px}
.node:hover{background:var(--bg)}.node.on{background:var(--accent);color:#fff}
.node.area{font-weight:600;margin-top:8px}.node.group{padding-left:16px;color:var(--muted);font-size:13px}.node.fl{padding-left:16px}.node.fl.deep{padding-left:26px}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--chg);margin:0 6px;flex:none}
.scrim{display:none}
.main{flex:1;min-width:0;padding:18px 20px 60px}
.title{margin:0 0 2px;font-size:22px}.sub,.muted{color:var(--muted);font-size:13px}.sub{margin:0}
.prov{margin:6px 0 0;font-size:13px;color:var(--muted);border-left:3px solid var(--line);padding-left:8px}
.vnote{margin:8px 0 0}.sum{margin:12px 0}.empty{color:var(--muted)}.warn{color:var(--chg)}
.flow{margin:26px 0}.flow header p{margin:2px 0 0;color:var(--muted)}.flow h3{margin:0;font-size:17px;display:flex;align-items:center;gap:6px}
.flow-title{font-weight:600}
.strip{list-style:none;margin:12px 0 0;padding:0 0 8px;display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x proximity}
.step{flex:none;width:200px;scroll-snap-align:start}
.phone{position:relative;display:block;width:100%;border-radius:14px;overflow:hidden;background:var(--line);border:1px solid var(--line)}
.phone img{display:block;width:100%;height:100%;object-fit:cover}
.phone.missing{aspect-ratio:9/19.5;display:flex;align-items:center;padding:14px;font-size:13px;color:var(--muted);background:var(--panel)}
.ring{position:absolute;border:3px solid var(--ring);border-radius:10px;box-shadow:0 0 0 3px rgba(232,89,12,.25);pointer-events:none}
.hl{position:absolute;border:2px solid var(--hl);background:rgba(230,73,128,.06);pointer-events:none}
.cap{padding:6px 2px}.cap p{margin:4px 0 0;font-size:13px}.n{display:inline-block;min-width:20px;height:20px;line-height:20px;text-align:center;border-radius:10px;background:var(--ink);color:var(--bg);font-size:12px;margin-right:6px}
.sn,.sname{font-weight:600;font-size:14px}.tapcap{color:var(--accent)}.note{color:var(--muted)}.caveat{color:var(--chg)}
.badge{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:9px;font-size:11px;font-weight:700;color:#fff;vertical-align:1px}.badge.chg{background:var(--chg)}.badge.new{background:var(--new)}
.what{font-size:13px}
.grid{list-style:none;margin:14px 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px}
.group-head{margin:26px 0 6px;font-size:15px}.skips{color:var(--muted);font-size:14px}
.change{margin:18px 0;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--panel)}.change h3{margin:0;font-size:16px}.change .what{margin:4px 0 10px;font-size:14px}
.pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;max-width:640px}.pair figure{margin:0}.pair figcaption{font-size:12px;color:var(--muted);margin-bottom:4px}
.quiet{margin-top:30px}.quiet summary{cursor:pointer;color:var(--muted)}
.box{position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;padding:16px}
.box[hidden]{display:none}
.box-in{position:relative;display:flex;flex-direction:column;align-items:center;max-height:100%}
.phone.big{height:min(82vh,1000px);width:auto;max-width:92vw}
.box-cap{color:#fff;margin:10px 0 0;text-align:center;font-size:14px}.box-cap .muted{color:#bbb}
.x{position:fixed;top:12px;right:14px;width:42px;height:42px;border-radius:21px;background:rgba(255,255,255,.18);color:#fff;font-size:26px}
.nav{position:fixed;top:50%;transform:translateY(-50%);width:44px;height:64px;border-radius:10px;background:rgba(255,255,255,.14);color:#fff;font-size:34px}.nav.prev{left:10px}.nav.next{right:10px}
@media (max-width:760px){.menu{display:inline-block}.side{position:fixed;left:0;top:0;bottom:0;height:100vh;z-index:15;transform:translateX(-100%);transition:transform .2s}
.side-open .side{transform:none}.side-open .scrim{display:block;position:fixed;inset:0;z-index:14;background:rgba(0,0,0,.35)}
.main{padding:14px 16px 50px}.step{width:150px}.pair{gap:8px}.controls{width:100%}.tabs{width:100%}.tabs button{flex:1;padding:6px 4px}.seg button{padding:6px 10px}select{max-width:100%;width:100%}.controls label{width:100%}.change{padding:10px}}
`;

const SMALL_WIDTH = 360;
// Bump when the comparison changes, so every cached diff is recomputed.
const DIFF_VERSION = 3;

// ---- Arguments and config ---------------------------------------------------
const argv = process.argv.slice(2);
const command = argv[0] && !argv[0].startsWith('--') ? argv.shift() : 'help';
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) continue;
  const next = argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[argv[i].slice(2)] = true;
  else args[argv[i].slice(2)] = argv[++i];
}
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const expandHome = (p) => (p.startsWith('~') ? join(homedir(), p.slice(1)) : p);
const safeId = (s) => String(s).trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');

if (command === 'help' || !['add', 'build', 'status'].includes(command)) {
  console.log('Commands: add, build, status. Each takes --config <file>. See the top of this script.');
  process.exit(command === 'help' ? 0 : 1);
}
if (!args.config) fail('Pass --config <file>, the app\'s screen history config.');
const configPath = resolve(String(args.config));
const config = (await import(pathToFileURL(configPath).href)).default;
if (!config?.app || !config?.platforms) fail(`${configPath} needs at least app and platforms.`);
config.flows ??= {};
config.screens ??= {};
config.changeNotes ??= {};
const lib = resolve(expandHome(String(args.library ?? config.libraryDir ?? `~/${safeId(config.app).toLowerCase()}-screen-history`)));

function git(...a) {
  try {
    return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

// ---- PNG, with nothing but zlib -----------------------------------------------
/** @returns {{width:number,height:number,data:Uint8Array}} RGBA */
function readPng(path) {
  const buf = readFileSync(path);
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`${path} is not a PNG`);
  let pos = 8, w = 0, h = 0, depth = 0, type = 0, interlace = 0, palette = null, trns = null;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const t = buf.toString('latin1', pos + 4, pos + 8);
    const d = buf.subarray(pos + 8, pos + 8 + len);
    if (t === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; interlace = d[12];
    } else if (t === 'PLTE') palette = d;
    else if (t === 'tRNS') trns = d;
    else if (t === 'IDAT') idat.push(d);
    else if (t === 'IEND') break;
    pos += 12 + len;
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!channels || interlace || !(depth === 8 || (depth === 16 && type !== 3))) {
    throw new Error(`${path}: an unusual PNG (type ${type}, depth ${depth}, interlace ${interlace}). Save it again as a plain 8 bit PNG.`);
  }
  const bpp = (channels * depth) / 8;
  const stride = w * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = y * (stride + 1) + 1;
    const cur = y * stride;
    const prev = cur - stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[line + i];
      const a = i >= bpp ? px[cur + i - bpp] : 0;
      const b = y > 0 ? px[prev + i] : 0;
      const c = i >= bpp && y > 0 ? px[prev + i - bpp] : 0;
      let v;
      if (f === 0) v = x;
      else if (f === 1) v = x + a;
      else if (f === 2) v = x + b;
      else if (f === 3) v = x + ((a + b) >> 1);
      else {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      px[cur + i] = v & 255;
    }
  }
  const out = new Uint8Array(w * h * 4);
  const step = depth / 8; // 16 bit: take the high byte
  for (let p = 0, o = 0; p < w * h; p++, o += 4) {
    const s = p * bpp;
    if (type === 3) {
      const k = px[s];
      out[o] = palette[k * 3]; out[o + 1] = palette[k * 3 + 1]; out[o + 2] = palette[k * 3 + 2];
      out[o + 3] = trns && k < trns.length ? trns[k] : 255;
    } else if (type === 0 || type === 4) {
      out[o] = out[o + 1] = out[o + 2] = px[s];
      out[o + 3] = type === 4 ? px[s + step] : 255;
    } else {
      out[o] = px[s]; out[o + 1] = px[s + step]; out[o + 2] = px[s + 2 * step];
      out[o + 3] = type === 6 ? px[s + 3 * step] : 255;
    }
  }
  return { width: w, height: h, data: out };
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
/** An RGB PNG (alpha dropped: screenshots are opaque). Each row gets the filter that packs best. */
function writePng(bmp, path) {
  const { width: w, height: h, data } = bmp;
  const stride = w * 3;
  const rgb = Buffer.alloc(h * stride);
  for (let p = 0; p < w * h; p++) {
    rgb[p * 3] = data[p * 4]; rgb[p * 3 + 1] = data[p * 4 + 1]; rgb[p * 3 + 2] = data[p * 4 + 2];
  }
  const raw = Buffer.alloc(h * (stride + 1));
  const cand = [Buffer.alloc(stride), Buffer.alloc(stride), Buffer.alloc(stride)];
  for (let y = 0; y < h; y++) {
    const cur = y * stride, prev = cur - stride;
    const sums = [0, 0, 0];
    for (let i = 0; i < stride; i++) {
      const x = rgb[cur + i];
      const a = i >= 3 ? rgb[cur + i - 3] : 0;
      const b = y > 0 ? rgb[prev + i] : 0;
      const c = i >= 3 && y > 0 ? rgb[prev + i - 3] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const vals = [x - a, x - b, x - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)];
      for (let k = 0; k < 3; k++) {
        const v = vals[k] & 255;
        cand[k][i] = v;
        sums[k] += v < 128 ? v : 256 - v;
      }
    }
    const best = sums.indexOf(Math.min(...sums));
    raw[y * (stride + 1)] = [1, 2, 4][best];
    cand[best].copy(raw, y * (stride + 1) + 1);
  }
  const chunk = (type, body) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type, 'latin1'), body]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(tb));
    return Buffer.concat([len, tb, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

/** Area average downscale, so thin text stays legible. Only ever shrinks. */
function resize(src, width) {
  if (width >= src.width) return src;
  const height = Math.max(1, Math.round((src.height * width) / src.width));
  const sx = src.width / width, sy = src.height / height;
  const out = new Uint8Array(width * height * 4);
  const acc = new Float64Array(width * 3);
  for (let y = 0; y < height; y++) {
    acc.fill(0);
    const y0 = y * sy, y1 = y0 + sy;
    for (let syi = Math.floor(y0); syi < Math.min(src.height, Math.ceil(y1)); syi++) {
      const wy = Math.min(y1, syi + 1) - Math.max(y0, syi);
      const row = syi * src.width * 4;
      for (let x = 0; x < width; x++) {
        const x0 = x * sx, x1 = x0 + sx;
        let r = 0, g = 0, b = 0;
        for (let sxi = Math.floor(x0); sxi < Math.min(src.width, Math.ceil(x1)); sxi++) {
          const wx = Math.min(x1, sxi + 1) - Math.max(x0, sxi);
          const i = row + sxi * 4;
          r += src.data[i] * wx; g += src.data[i + 1] * wx; b += src.data[i + 2] * wx;
        }
        acc[x * 3] += r * wy; acc[x * 3 + 1] += g * wy; acc[x * 3 + 2] += b * wy;
      }
    }
    const area = sx * sy;
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      out[o] = acc[x * 3] / area; out[o + 1] = acc[x * 3 + 1] / area; out[o + 2] = acc[x * 3 + 2] / area; out[o + 3] = 255;
    }
  }
  return { width, height, data: out };
}

/**
 * Where do two captures of one screen differ?
 *
 * Both are shrunk to a coarse grid first (120 cells across). Averaging blocks of
 * pixels melts anti aliasing and compression noise, while a moved button, new
 * words or a new colour still shift a block's average far past the threshold.
 * Comparing raw pixels instead reports every screen as changed.
 *
 * `ignore` is a list of [x, y, w, h] boxes, fractions of the screen, left out:
 * the status bar always, plus anything the config marks (a clock, an ad slot).
 * Boxes come back as fractions too, so the viewer can draw them at any size.
 */
function diffScreens(a, b, ignore, { grid = 120, threshold = 20 } = {}) {
  const ra = a.height / a.width, rb = b.height / b.width;
  if (Math.abs(ra - rb) / rb > 0.03) {
    // A different device shape. Nothing lines up, so say so rather than paint it all red.
    return { changed: true, ratio: 1, boxes: [[0, 0, 1, 1]], reason: 'size' };
  }
  // Scroll tolerance: find how far the content moved up or down (at 360px wide,
  // up to 8% of the height), and build a copy of the after picture shifted back by
  // that much. A block only counts as different if it differs BOTH as it is and
  // shifted, so a fixed header and a list scrolled a few pixels both line up,
  // while anything that really changed still differs both ways.
  const a3 = resize(a, 360), b3 = resize(b, 360);
  const dy = bestShift(a3, b3, ignore);
  const sa = resize(a3, grid), sb = resize(b3, grid);
  const sbs = dy ? resize(shiftRows(b3, a3, dy), grid) : sb;
  const w = sb.width, h = Math.min(sa.height, sb.height, sbs.height);
  const skip = new Uint8Array(w * h);
  for (const [bx, by, bw, bh] of ignore) {
    for (let y = Math.floor(by * h); y < Math.min(h, Math.ceil((by + bh) * h)); y++)
      for (let x = Math.floor(bx * w); x < Math.min(w, Math.ceil((bx + bw) * w)); x++) skip[y * w + x] = 1;
  }
  const hit = new Uint8Array(w * h);
  let count = 0, considered = 0;
  for (let p = 0; p < w * h; p++) {
    if (skip[p]) continue;
    considered++;
    const i = p * 4;
    const d0 = Math.max(Math.abs(sa.data[i] - sb.data[i]), Math.abs(sa.data[i + 1] - sb.data[i + 1]), Math.abs(sa.data[i + 2] - sb.data[i + 2]));
    const d1 = Math.max(Math.abs(sa.data[i] - sbs.data[i]), Math.abs(sa.data[i + 1] - sbs.data[i + 1]), Math.abs(sa.data[i + 2] - sbs.data[i + 2]));
    if (Math.min(d0, d1) > threshold) { hit[p] = 1; count++; }
  }
  // Grow each hit a little so the letters of one changed line join into one region.
  const grown = new Uint8Array(w * h);
  const R = 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!hit[y * w + x]) continue;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w) grown[yy * w + xx] = 1;
    }
  }
  const seen = new Uint8Array(w * h);
  let boxes = [];
  for (let start = 0; start < w * h; start++) {
    if (!grown[start] || seen[start]) continue;
    let minX = w, minY = h, maxX = 0, maxY = 0, hits = 0;
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop();
      const x = p % w, y = (p - x) / w;
      if (hit[p]) hits++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q < 0 || q >= w * h || seen[q] || !grown[q]) continue;
        seen[q] = 1;
        stack.push(q);
      }
    }
    // A lone noisy cell is not a change anyone wants flagged.
    if (hits >= 3) boxes.push([minX, minY, maxX - minX + 1, maxY - minY + 1]);
  }
  boxes = mergeBoxes(boxes);
  return {
    changed: boxes.length > 0,
    shift: dy || undefined,
    ratio: Number((count / Math.max(1, considered)).toFixed(4)),
    boxes: boxes.map(([x, y, bw, bh]) => [x / w, y / h, bw / w, bh / h].map((v) => Number(v.toFixed(4)))),
  };
}
/** The vertical offset (pixels) that best lines b up with a, outside the ignored boxes. */
function bestShift(a, b, ignore) {
  const w = a.width, h = Math.min(a.height, b.height), max = Math.round(h * 0.08);
  const top = Math.ceil(Math.max(0, ...ignore.filter((x) => x[1] === 0 && x[2] === 1).map((x) => x[3])) * h);
  let best = 0, bestCost = Infinity;
  for (let dy = -max; dy <= max; dy++) {
    let cost = 0, n = 0;
    for (let y = Math.max(top, top - dy); y < Math.min(h, h - dy); y += 2) {
      const ra = y * w * 4, rb = (y + dy) * w * 4;
      for (let x = 0; x < w; x += 3) {
        const i = ra + x * 4, j = rb + x * 4;
        cost += Math.abs(a.data[i] - b.data[j]) + Math.abs(a.data[i + 1] - b.data[j + 1]) + Math.abs(a.data[i + 2] - b.data[j + 2]);
        n++;
      }
    }
    // A shift has to earn its place: prefer no shift unless it clearly fits better.
    const c = n ? cost / n + (dy ? 0.5 : 0) : Infinity;
    if (c < bestCost) { bestCost = c; best = dy; }
  }
  return best;
}
/** b moved by dy rows so it lines up with a; rows with nothing to show are a's own. */
function shiftRows(b, a, dy) {
  const w = b.width, h = Math.min(a.height, b.height), out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const src = y + dy;
    if (src >= 0 && src < b.height) out.set(b.data.subarray(src * w * 4, (src + 1) * w * 4), y * w * 4);
    else out.set(a.data.subarray(y * w * 4, (y + 1) * w * 4), y * w * 4);
  }
  return { width: w, height: h, data: out };
}
function mergeBoxes(boxes) {
  for (let merged = true; merged; ) {
    merged = false;
    outer: for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [ax, ay, aw, ah] = boxes[i], [bx, by, bw, bh] = boxes[j];
      if (ax <= bx + bw && bx <= ax + aw && ay <= by + bh && by <= ay + ah) {
        const x = Math.min(ax, bx), y = Math.min(ay, by);
        boxes[i] = [x, y, Math.max(ax + aw, bx + bw) - x, Math.max(ay + ah, by + bh) - y];
        boxes.splice(j, 1);
        merged = true;
        break outer;
      }
    }
  }
  return boxes;
}

// ---- Flows as the config writes them ----------------------------------------
/** The config's flows, normalised: every step has a capture name and a key. */
function configFlows() {
  const out = {};
  for (const [id, f] of Object.entries(config.flows)) {
    out[id] = {
      title: f.title ?? id,
      summary: f.summary ?? '',
      steps: (f.steps ?? []).map((s) => ({
        capture: s.capture ?? s.screen,
        key: s.key ?? s.screen ?? s.capture,
        title: s.title, caption: s.caption, note: s.note, caveat: s.caveat,
      })),
    };
  }
  return out;
}

// ---- add ---------------------------------------------------------------------
if (command === 'add') {
  const from = args.from && resolve(expandHome(String(args.from)));
  const platform = args.platform && String(args.platform);
  if (!from || !existsSync(from)) fail('Pass --from <folder of PNG screenshots>.');
  if (!platform || !config.platforms[platform]) fail(`Pass --platform, one of: ${Object.keys(config.platforms).join(', ')}.`);
  if (!args.version || args.version === true) fail('Pass --version, the app version this build carried.');
  const kind = args.kind === 'release' ? 'release' : 'main';
  const commit = String(args.commit && args.commit !== true ? args.commit : git('rev-parse', '--short=8', 'HEAD') ?? 'unknown');

  const pngs = readdirSync(from)
    .filter((f) => f.endsWith('.png') && !f.endsWith('.sm.png'))
    // A capture that died mid write leaves a 0 byte file: it exists, it is not an image.
    .filter((f) => statSync(join(from, f)).size > 0)
    .sort();
  if (!pngs.length) fail(`No PNG screenshots in ${from}.`);

  const walkFile = join(from, 'walk.json');
  const walk = existsSync(walkFile) ? JSON.parse(readFileSync(walkFile, 'utf8')) : null;
  const source = ['walk', 'screens', 'hand'].includes(args.source) ? args.source : walk ? 'walk' : 'screens';
  if (source === 'walk' && !walk) fail('--source walk needs the walk.json the walk recorder leaves beside its screenshots.');

  // The version's place in time is the commit's date, so an old release captured
  // today still sorts before newer ones. Falls back to when the shots were taken.
  const newest = Math.max(...pngs.map((f) => statSync(join(from, f)).mtimeMs));
  const capturedAt = new Date(newest).toISOString();
  const commitDate = git('show', '-s', '--format=%cI', commit);
  const date = args.date && args.date !== true ? new Date(String(args.date)).toISOString() : commitDate ? new Date(commitDate).toISOString() : capturedAt;
  const id = safeId(args.id && args.id !== true ? args.id : kind === 'release' ? args.version : `main-${date.slice(0, 10)}-${commit.slice(0, 7)}`);

  const known = new Set([...Object.keys(config.screens), ...Object.values(configFlows()).flatMap((f) => f.steps.flatMap((s) => [s.capture, s.key]))]);
  const unknown = pngs.map((f) => basename(f, '.png')).filter((s) => !known.has(s) && !(walk?.keys?.[s]));
  if (unknown.length) console.warn(`! Not named by the config or the walk, kept anyway: ${unknown.join(', ')}`);

  const dir = join(lib, 'versions', id, platform);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const shots = {};
  for (const f of pngs) {
    const name = basename(f, '.png');
    copyFileSync(join(from, f), join(dir, f));
    const bmp = readPng(join(from, f));
    writePng(resize(bmp, SMALL_WIDTH), join(dir, `${name}.sm.png`));
    shots[name] = [bmp.width, bmp.height];
    process.stdout.write('.');
  }
  process.stdout.write('\n');

  // Each version keeps the flows as they were when it was captured, so an old
  // version still reads as the app was then, not as today's config says.
  const flows = walk?.flows ?? configFlows();
  const meta = {
    id, version: String(args.version), kind, commit, date, capturedAt, platform, source,
    label: args.label && args.label !== true ? String(args.label) : kind === 'release' ? `Release ${args.version}` : `main ${date.slice(0, 10)} (${commit.slice(0, 7)})`,
    note: args.note && args.note !== true ? String(args.note) : undefined,
    device: walk?.device,
    addedAt: new Date().toISOString(),
    shots,
    keys: walk?.keys,
    rings: walk ? Object.fromEntries(Object.entries(walk.rings ?? {}).filter(([k]) => shots[k])) : undefined,
    missing: walk?.missing,
    flows,
  };
  writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 1));
  console.log(`Added ${pngs.length} ${platform} screenshots as version "${id}" (${meta.label}, ${source}) in ${lib}`);
  console.log('Next: build, then write a note for every real change it lists.');
  process.exit(0);
}

// ---- Reading the library -------------------------------------------------------
function readVersions() {
  const root = join(lib, 'versions');
  if (!existsSync(root)) return [];
  const versions = [];
  for (const id of readdirSync(root)) {
    const platforms = {};
    for (const p of readdirSync(join(root, id), { withFileTypes: true })) {
      const metaPath = join(root, id, p.name, 'meta.json');
      if (p.isDirectory() && existsSync(metaPath)) platforms[p.name] = JSON.parse(readFileSync(metaPath, 'utf8'));
    }
    const metas = Object.values(platforms);
    if (!metas.length) continue;
    const first = metas.slice().sort((a, b) => a.date.localeCompare(b.date))[0];
    versions.push({ id, version: first.version, kind: first.kind ?? 'main', label: first.label, date: first.date, commit: first.commit, platforms });
  }
  return versions.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/**
 * What a capture IS, for pairing it with the same thing in another version.
 * A walk names captures <flow>.<NN>, and inserting a step shifts every number
 * after it, so a walk capture is identified by flow, screen key and which time
 * that key comes up in the flow. A screen captured on its own is its own name.
 */
function identities(meta) {
  const out = {};
  const seen = {};
  for (const name of Object.keys(meta.shots)) {
    const key = meta.keys?.[name];
    if (!key) { out[name] = { id: name, key: name }; continue; }
    const flow = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : '';
    const n = (seen[`${flow}|${key}`] = (seen[`${flow}|${key}`] ?? 0) + 1);
    out[name] = { id: `${flow}|${key}|${n}`, key };
  }
  return out;
}

function ignoreFor(platform, key) {
  const p = config.platforms[platform];
  const boxes = [[0, 0, 1, p.ignoreTop ?? 0.06]];
  if (p.ignoreBottom) boxes.push([0, 1 - p.ignoreBottom, 1, p.ignoreBottom]);
  for (const b of config.screens[key]?.ignore ?? []) boxes.push(b);
  return boxes;
}

function compare(before, after, platform) {
  const bm = before.platforms[platform], am = after.platforms[platform];
  const ignoreKey = JSON.stringify(Object.fromEntries(Object.keys(config.screens).map((k) => [k, config.screens[k].ignore]).filter(([, v]) => v)));
  const cacheKey = JSON.stringify([DIFF_VERSION, bm.addedAt, am.addedAt, config.platforms[platform], ignoreKey]);
  const cacheFile = join(lib, 'diffs', `${before.id}__${after.id}`, `${platform}.json`);
  if (existsSync(cacheFile)) {
    const cached = JSON.parse(readFileSync(cacheFile, 'utf8'));
    if (cached.key === cacheKey) return cached.result;
  }
  const bi = identities(bm), ai = identities(am);
  const byId = Object.fromEntries(Object.entries(bi).map(([name, x]) => [x.id, name]));
  const result = { against: before.id, diffs: [], added: [], removed: [], unchanged: 0 };
  const matched = new Set();
  for (const [name, x] of Object.entries(ai)) {
    const was = byId[x.id];
    if (!was) { result.added.push({ capture: name, key: x.key }); continue; }
    matched.add(was);
    const d = diffScreens(
      readPng(join(lib, 'versions', before.id, platform, `${was}.png`)),
      readPng(join(lib, 'versions', after.id, platform, `${name}.png`)),
      ignoreFor(platform, x.key),
    );
    if (d.changed) result.diffs.push({ capture: name, was, key: x.key, boxes: d.boxes, ratio: d.ratio, reason: d.reason });
    else result.unchanged++;
  }
  for (const [name, x] of Object.entries(bi)) if (!matched.has(name)) result.removed.push({ capture: name, key: x.key });
  result.diffs.sort((x, y) => y.ratio - x.ratio);
  mkdirSync(dirname(cacheFile), { recursive: true });
  writeFileSync(cacheFile, JSON.stringify({ key: cacheKey, result }));
  return result;
}

/** A note for one key, from one version's notes: a line, a noise mark, or nothing. */
function noteIn(versionId, key, platform) {
  const n = config.changeNotes[versionId]?.[key];
  if (n == null) return null;
  if (typeof n === 'string') return { note: n };
  if (n.noise) return { noise: String(n.noise) };
  const line = n[platform] ?? n.all;
  return line ? { note: line } : null;
}

/**
 * A pixel difference is not a change. A difference is a CHANGE only when the
 * notes say what changed, in one plain line written from the commits. It is
 * NOISE when the notes mark it so (a scroll position, a generated sentence, a
 * random pick). Anything else is UNREVIEWED: shown apart, never badged, and
 * reported by status until someone looks at it and writes one or the other.
 *
 * `span` is the versions whose notes count: the after version alone for the
 * previous version comparison, or every version since the last release for
 * the release comparison, so notes written on main carry into the release.
 */
function classify(result, span, platform) {
  const changed = [], noise = [], unreviewed = [];
  for (const d of result.diffs) {
    const notes = span.map((v) => noteIn(v, d.key, platform)).filter(Boolean);
    const lines = [...new Set(notes.filter((n) => n.note).map((n) => n.note))];
    if (lines.length) changed.push({ ...d, note: lines.join(' ') });
    else if (notes.some((n) => n.noise)) noise.push({ ...d, why: notes.find((n) => n.noise).noise });
    else unreviewed.push(d);
  }
  const keys = new Set(result.diffs.map((d) => d.key));
  const unused = [...new Set(span.flatMap((v) => Object.keys(config.changeNotes[v] ?? {})))].filter(
    (k) => !keys.has(k) && span.some((v) => noteIn(v, k, platform)?.note),
  );
  return { against: result.against, changed, noise, unreviewed, added: result.added, removed: result.removed, unchanged: result.unchanged, unused };
}

function analyse(versions) {
  const changes = {};
  for (const platform of Object.keys(config.platforms)) {
    const list = versions.filter((v) => v.platforms[platform]);
    list.forEach((after, i) => {
      changes[after.id] ??= {};
      const entry = (changes[after.id][platform] = { prev: null, release: null });
      const before = list[i - 1];
      if (!before) return;
      entry.prev = classify(compare(before, after, platform), [after.id], platform);
      if (after.kind === 'release') {
        let j = i - 1;
        while (j >= 0 && list[j].kind !== 'release') j--;
        if (j >= 0 && j < i - 1) entry.release = classify(compare(list[j], after, platform), list.slice(j + 1, i + 1).map((v) => v.id), platform);
      }
    });
  }
  return changes;
}

const versions = readVersions();
if (!versions.length) fail(`No versions in ${lib} yet. Add one with: add --config ${args.config} --from <folder> --platform <p> --version <x>`);
const changes = analyse(versions);

// ---- status (also printed by build) ----------------------------------------------
function report() {
  let open = 0;
  const lines = [];
  for (const v of versions) for (const [p, c] of Object.entries(changes[v.id] ?? {})) {
    for (const [which, cmp] of Object.entries(c)) {
      if (!cmp) continue;
      const keys = (xs) => [...new Set(xs.map((x) => x.key))];
      const un = keys(cmp.unreviewed);
      const head = which === 'release' ? `${v.id} ${p} since release ${cmp.against}` : `${v.id} ${p} vs ${cmp.against}`;
      // The release comparison is the same differences seen over a longer span, so
      // it is listed but not counted: notes on the versions in between clear it.
      if (which === 'release') {
        lines.push(`${head}: ${keys(cmp.changed).length} changed, ${keys(cmp.added).length} new, ${keys(cmp.removed).length} gone${un.length ? `, ${un.length} without a note on any version in between` : ''}`);
        continue;
      }
      if (v === versions[versions.length - 1] || un.length || cmp.unused.length)
        lines.push(`${head}: ${keys(cmp.changed).length} changed, ${keys(cmp.noise).length} noise, ${keys(cmp.added).length} new, ${keys(cmp.removed).length} gone, ${un.length} need a note`);
      if (un.length) {
        open += un.length;
        for (const k of un) {
          const d = cmp.unreviewed.find((x) => x.key === k);
          lines.push(`    needs a note: ${k}  (${(d.ratio * 100).toFixed(2)}% of the screen${d.reason === 'size' ? ', DIFFERENT SCREEN SIZE: capture on the same device' : ''}; after ${d.capture}, before ${d.was})`);
        }
      }
      for (const k of cmp.unused) lines.push(`    note with no visible difference, not shown: ${k}`);
    }
  }
  console.log(lines.join('\n') || 'Only one version so far: nothing to compare yet.');

  // Is the history behind the code? Counts commits since the newest version
  // that touched the paths the config lists as screen code.
  let behind = 0;
  const newest = versions[versions.length - 1];
  if (config.watch?.length) {
    const head = git('rev-parse', '--short=8', 'HEAD');
    const known = git('cat-file', '-e', `${newest.commit}^{commit}`) !== null;
    if (!head) console.log('\nNot in a git checkout, so whether the history is behind cannot be checked here.');
    else if (!known) console.log(`\nThe newest version's commit (${newest.commit}) is not in this checkout, so whether the history is behind cannot be checked.`);
    else {
      behind = Number(git('rev-list', '--count', `${newest.commit}..HEAD`, '--', ...config.watch) ?? 0);
      console.log(
        behind
          ? `\nBEHIND: ${behind} commit${behind === 1 ? '' : 's'} since ${newest.id} touched screen code (${config.watch.join(', ')}). Record a new version.`
          : `\nCurrent: nothing under ${config.watch.join(', ')} changed since ${newest.id}.`,
      );
    }
  }
  if (open) console.log(`\nOPEN: ${open} difference${open === 1 ? '' : 's'} need a note (a change line, or { noise: 'why' }).`);
  return { open, behind };
}

if (command === 'status') {
  const { open, behind } = report();
  process.exit(args.strict && (open || behind) ? 1 : 0);
}

// ---- build ---------------------------------------------------------------------
const areas = config.areas?.length ? config.areas : [{ id: 'flows', title: 'Flows', flows: Object.keys(config.flows) }];
const data = {
  app: config.app,
  builtAt: new Date().toISOString(),
  platforms: Object.fromEntries(Object.entries(config.platforms).map(([p, v]) => [p, { label: v.label ?? p }])),
  areas,
  screens: Object.fromEntries(Object.entries(config.screens).map(([k, v]) => [k, { title: v.title, skip: v.skip }])),
  versions: versions.map((v) => ({
    id: v.id, version: v.version, kind: v.kind, label: v.label, date: v.date,
    platforms: Object.fromEntries(Object.entries(v.platforms).map(([p, m]) => [p, {
      commit: m.commit, date: m.date, capturedAt: m.capturedAt, source: m.source ?? 'screens', device: m.device,
      note: m.note, shots: m.shots, keys: m.keys, rings: m.rings, missing: m.missing, flows: m.flows,
    }])),
  })),
  changes,
};
mkdirSync(lib, { recursive: true });
writeFileSync(join(lib, 'data.js'), `window.HISTORY = ${JSON.stringify(data)};\n`);
writeFileSync(join(lib, 'history.css'), CSS);
writeFileSync(join(lib, 'history.js'), `(${viewer.toString()})();\n`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const stamp = Date.now();
writeFileSync(join(lib, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>${esc(config.app)} screen history</title>
<link rel="stylesheet" href="history.css?${stamp}">
</head>
<body>
<header class="top">
  <button class="menu" id="menu" aria-label="Show flows" aria-expanded="false">&#9776;</button>
  <div class="brand"><strong>${esc(config.app)}</strong><span>Screen history</span></div>
  <div class="controls">
    <label><span class="sr">Version</span><select id="ver"></select></label>
    <div class="seg" id="plat" role="group" aria-label="Platform"></div>
    <nav class="tabs" id="tabs" aria-label="View">
      <button data-view="flows">Flows</button><button data-view="screens">Screens</button><button data-view="changes">Changes<span class="count" id="count"></span></button>
    </nav>
  </div>
</header>
<div class="shell"><aside class="side" id="side" aria-label="Flows"></aside><div class="scrim" id="scrim"></div><main class="main" id="main"></main></div>
<div class="box" id="box" hidden></div>
<script src="data.js?${stamp}"></script>
<script src="history.js?${stamp}"></script>
</body>
</html>
`);
report();
console.log(`\nBuilt ${join(lib, 'index.html')} (${versions.length} version${versions.length === 1 ? '' : 's'}). Open it from disk; nothing is hosted.`);

// ---- The page ----------------------------------------------------------------------
// The viewer below is written out as history.js, as its own source text, so it is
// plain browser code with no build step. It runs from disk and fetches nothing.
function viewer() {
  'use strict';
  var H = window.HISTORY;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('sh:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('sh:' + k, JSON.stringify(v)); } catch (e) { /* private window */ } },
  };
  var SOURCE = {
    walk: 'Recorded by walking each flow tap by tap; the ring marks what was tapped next.',
    screens: 'Each screen was reached on its own by a seed link. The order of the steps is written by hand, not recorded.',
    hand: 'Screenshots taken by hand. The order of the steps is written by hand, not recorded.',
  };
  var state = { v: null, p: null, view: 'flows', node: 'all', cmp: 'prev' };
  var lists = {};

  function version(id) { id = id || state.v; for (var i = 0; i < H.versions.length; i++) if (H.versions[i].id === id) return H.versions[i]; return null; }
  function meta(id) { return version(id).platforms[state.p] || null; }
  function flows() { var m = meta(); return (m && m.flows) || {}; }
  function fmtDate(iso) { try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return iso; } }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function title(key) { var s = H.screens[key]; if (s && s.title) return s.title; var t = String(key).replace(/[-_]/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); }

  // A step's capture in a version: its own, or (for a version captured screen by
  // screen) the screen with the step's key, reached on its own by a seed link.
  function resolve(step, m) {
    if (!m) return null;
    if (m.shots[step.capture]) return { name: step.capture, direct: true };
    if (step.key && m.shots[step.key]) return { name: step.key, direct: false };
    return null;
  }

  // ---- Address bar holds the view, so it can be bookmarked ----
  function readHash() {
    var h = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) h[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
    state.v = version(h.v) ? h.v : H.versions[H.versions.length - 1].id;
    var plats = Object.keys(version().platforms);
    var pref = h.p || store.get('platform', null);
    state.p = plats.indexOf(pref) >= 0 ? pref : plats[0];
    state.view = ['flows', 'screens', 'changes'].indexOf(h.view) >= 0 ? h.view : 'flows';
    state.node = h.node || 'all';
    state.cmp = h.cmp === 'release' ? 'release' : 'prev';
  }
  function writeHash() {
    var h = '#v=' + encodeURIComponent(state.v) + '&p=' + state.p + '&view=' + state.view + '&node=' + encodeURIComponent(state.node) + (state.cmp === 'release' ? '&cmp=release' : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  }
  function set(patch) {
    for (var k in patch) state[k] = patch[k];
    var plats = Object.keys(version().platforms);
    if (plats.indexOf(state.p) < 0) state.p = plats[0];
    store.set('platform', state.p);
    writeHash();
    render();
  }

  // ---- Changes for the current view ----
  function cmpEntry() { var c = (H.changes[state.v] || {})[state.p]; return c || {}; }
  function cmp() {
    var c = cmpEntry();
    if (state.cmp === 'release' && c.release) return c.release;
    return c.prev || null;
  }
  function sets() {
    var c = cmp(), out = { changed: {}, added: {}, key: {} };
    if (!c) return out;
    c.changed.forEach(function (x) { out.changed[x.capture] = x; out.key[x.key] = x; });
    c.added.forEach(function (x) { out.added[x.capture] = true; });
    return out;
  }
  function uniq(xs) { var seen = {}, out = []; (xs || []).forEach(function (x) { if (!seen[x.key]) { seen[x.key] = 1; out.push(x); } }); return out; }

  // ---- Header ----
  function renderHeader() {
    $('ver').innerHTML = H.versions.slice().reverse().map(function (v) {
      var plats = Object.keys(v.platforms).map(function (p) { return (H.platforms[p] || {}).label || p; }).join(', ');
      return '<option value="' + esc(v.id) + '"' + (v.id === state.v ? ' selected' : '') + '>' + esc(v.label) + ' · ' + esc(plats) + '</option>';
    }).join('');
    var ver = version();
    $('plat').innerHTML = Object.keys(H.platforms).map(function (p) {
      var have = !!ver.platforms[p];
      return '<button data-p="' + p + '" aria-pressed="' + (p === state.p) + '"' + (have ? '' : ' disabled title="No ' + esc(H.platforms[p].label) + ' screenshots in this version"') + '>' + esc(H.platforms[p].label) + '</button>';
    }).join('');
    Array.prototype.forEach.call($('tabs').children, function (b) { b.setAttribute('aria-current', b.dataset.view === state.view ? 'page' : 'false'); });
    var c = cmp();
    var n = c ? uniq(c.changed).length + uniq(c.added).length + uniq(c.removed).length : 0;
    $('count').textContent = n ? String(n) : '';
  }

  // ---- Sidebar: areas, groups, flows ----
  function areaFlows(a) {
    var out = (a.flows || []).slice();
    (a.groups || []).forEach(function (g) { out = out.concat(g.flows || []); });
    return out;
  }
  function tree() {
    var fl = flows(), placed = {}, areas = [];
    H.areas.forEach(function (a) {
      var groups = (a.groups || []).map(function (g) { return { id: g.id, title: g.title, flows: (g.flows || []).filter(function (f) { return fl[f]; }) }; });
      var area = { id: a.id, title: a.title, flows: (a.flows || []).filter(function (f) { return fl[f]; }), groups: groups };
      areaFlows(area).forEach(function (f) { placed[f] = 1; });
      if (areaFlows(area).length) areas.push(area);
    });
    var rest = Object.keys(fl).filter(function (f) { return !placed[f]; });
    if (rest.length) areas.push({ id: 'other', title: areas.length ? 'Other flows' : 'Flows', flows: rest, groups: [] });
    return areas;
  }
  function nodeFlows(id, areas) {
    var fl = flows();
    if (id === 'all') return Object.keys(fl);
    if (id.indexOf('flow:') === 0) return fl[id.slice(5)] ? [id.slice(5)] : [];
    for (var i = 0; i < areas.length; i++) {
      if (areas[i].id === id) return areaFlows(areas[i]);
      for (var j = 0; j < areas[i].groups.length; j++) if (areas[i].groups[j].id === id) return areas[i].groups[j].flows;
    }
    return Object.keys(fl);
  }
  function flowChanged(fid, s) {
    var f = flows()[fid];
    var m = meta();
    return f && f.steps.some(function (st) { var r = resolve(st, m); return r && (s.changed[r.name] || s.added[r.name]); });
  }
  function renderSide(areas, s) {
    var dot = function (on) { return on ? '<i class="dot" title="Changed since the version it is compared with"></i>' : ''; };
    var item = function (id, label, cls, changed) {
      return '<button class="node ' + cls + (state.node === id ? ' on' : '') + '" data-node="' + esc(id) + '"><span>' + esc(label) + '</span>' + dot(changed) + '</button>';
    };
    var any = function (fs) { return fs.some(function (f) { return flowChanged(f, s); }); };
    var html = '<div class="side-head">Flows</div>' + item('all', 'All flows', 'root', any(Object.keys(flows())));
    areas.forEach(function (a) {
      html += item(a.id, a.title, 'area', any(areaFlows(a)));
      a.flows.forEach(function (f) { html += item('flow:' + f, flows()[f].title, 'fl', flowChanged(f, s)); });
      a.groups.forEach(function (g) {
        if (!g.flows.length) return;
        html += item(g.id, g.title, 'group', any(g.flows));
        g.flows.forEach(function (f) { html += item('flow:' + f, flows()[f].title, 'fl deep', flowChanged(f, s)); });
      });
    });
    $('side').innerHTML = html;
  }

  // ---- Pictures ----
  function src(vid, name, big) {
    return 'versions/' + encodeURIComponent(vid) + '/' + state.p + '/' + encodeURIComponent(name) + (big ? '.png' : '.sm.png');
  }
  function overlay(cls, b) {
    return b ? '<i class="' + cls + '" style="left:' + b[0] * 100 + '%;top:' + b[1] * 100 + '%;width:' + b[2] * 100 + '%;height:' + b[3] * 100 + '%"></i>' : '';
  }
  function phone(vid, name, opts) {
    opts = opts || {};
    var m = version(vid).platforms[state.p];
    var dims = m && m.shots[name];
    if (!dims) return '<div class="phone missing"><p>' + esc(opts.why || 'Not captured in this version.') + '</p></div>';
    var ring = opts.ring !== false && m.rings ? m.rings[name] : null;
    var tag = opts.list ? 'button' : 'div';
    return '<' + tag + ' class="phone"' + (opts.list ? ' data-open="' + esc(opts.list) + '" data-i="' + opts.i + '"' : '') + ' style="aspect-ratio:' + dims[0] + '/' + dims[1] + '">' +
      '<img src="' + src(vid, name, opts.big) + '" loading="lazy" decoding="async" alt="' + esc(opts.alt || '') + '">' +
      (opts.boxes || []).map(function (b) { return overlay('hl', b); }).join('') + overlay('ring', ring) + '</' + tag + '>';
  }
  function provenance(m) {
    return '<p class="prov">' + esc(SOURCE[m.source] || SOURCE.screens) + '</p>';
  }
  function captured() {
    var m = meta();
    return esc(version().label) + ' on ' + esc(H.platforms[state.p].label) + (m.device ? ' (' + esc(m.device) + ')' : '') + ', captured ' + esc(fmtDate(m.capturedAt || m.date)) +
      (m.commit ? ' from <code>' + esc(String(m.commit).slice(0, 7)) + '</code>' : '');
  }
  function head(t, sub) {
    var m = meta();
    return '<h2 class="title">' + esc(t) + '</h2><p class="sub">' + sub + ' · ' + captured() + '</p>' + provenance(m) + (m.note ? '<p class="vnote">' + esc(m.note) + '</p>' : '');
  }
  function badge(name, s) {
    if (s.added[name]) return '<span class="badge new">New</span>';
    if (s.changed[name]) return '<span class="badge chg">Changed</span><p class="what">' + esc(s.changed[name].note) + '</p>';
    return '';
  }

  function startText(k) {
    if (k === 'launch') return 'Walked from the app as it was on the device, nothing cleared.';
    if (k === 'fresh') return 'Walked from a fresh install: app data cleared.';
    return 'Walked from the seeded state "' + k.replace(/^fresh\+/, '') + '"' + (k.indexOf('fresh+') === 0 ? ', after clearing app data' : '') + '. The seed is a deep link, not taps.';
  }

  // ---- Flows view ----
  function flowRow(fid, s) {
    var f = flows()[fid], m = meta(), list = 'flow:' + fid;
    var miss = m.missing && m.missing[fid];
    lists[list] = [];
    var steps = f.steps.map(function (st, i) {
      var r = resolve(st, m);
      var why = miss && i + 1 >= miss.at ? 'Not reached in this version: ' + miss.why : st.caveat || (H.screens[st.key] || {}).skip || 'Not captured in this version.';
      if (r) lists[list].push({ v: state.v, name: r.name, title: st.title || title(st.key), caption: st.caption, ring: r.direct });
      var pic = r ? phone(state.v, r.name, { list: list, i: lists[list].length - 1, ring: r.direct, alt: st.title || title(st.key) }) : phone(state.v, null, { why: why });
      return '<li class="step">' + pic + '<div class="cap"><span class="n">' + (i + 1) + '</span><span class="sn">' + esc(st.title || title(st.key)) + '</span>' +
        (r ? badge(r.name, s) : '') + (r && !r.direct && m.source === 'walk' ? '<p class="caveat">Reached by a seed link, not by the tap before it.</p>' : '') +
        (st.caption ? '<p class="tapcap">' + esc(st.caption) + '</p>' : '') + (st.note ? '<p class="note">' + esc(st.note) + '</p>' : '') +
        (st.caveat && r ? '<p class="caveat">' + esc(st.caveat) + '</p>' : '') + '</div></li>';
    }).join('');
    return '<section class="flow"><header><h3>' + (flowChanged(fid, s) ? '<i class="dot"></i>' : '') + '<button class="flow-title" data-node="flow:' + esc(fid) + '">' + esc(f.title) + '</button> <span class="muted">' + plural(f.steps.length, 'step', 'steps') + '</span></h3>' +
      (f.summary ? '<p>' + esc(f.summary) + '</p>' : '') + (m.source === 'walk' && f.start ? '<p class="muted">' + esc(startText(f.start)) + '</p>' : '') + '</header><ol class="strip">' + steps + '</ol></section>';
  }
  function renderFlows(areas, s) {
    var ids = nodeFlows(state.node, areas);
    var t = state.node === 'all' ? 'All flows' : state.node.indexOf('flow:') === 0 ? (flows()[state.node.slice(5)] || {}).title : (function () {
      for (var i = 0; i < areas.length; i++) { if (areas[i].id === state.node) return areas[i].title; for (var j = 0; j < areas[i].groups.length; j++) if (areas[i].groups[j].id === state.node) return areas[i].groups[j].title; }
      return 'Flows';
    })();
    if (!ids.length) return head('No flows', 'This version has no flows') + '<p class="empty">Its screens are under Screens.</p>';
    return head(t || 'Flows', plural(ids.length, 'flow', 'flows')) + ids.map(function (f) { return flowRow(f, s); }).join('');
  }

  // ---- Screens view: one tile per screen key ----
  function renderScreens(areas, s) {
    var m = meta(), seen = {}, items = [];
    var add = function (name) {
      var key = (m.keys && m.keys[name]) || name;
      if (seen[key]) return;
      seen[key] = 1;
      items.push({ v: state.v, name: name, title: title(key), ring: true });
    };
    nodeFlows(state.node, areas).forEach(function (f) { flows()[f].steps.forEach(function (st) { var r = resolve(st, m); if (r) add(r.name); }); });
    if (state.node === 'all') Object.keys(m.shots).forEach(add);
    lists.grid = items;
    var skipped = state.node === 'all' ? Object.keys(H.screens).filter(function (k) { return H.screens[k].skip && !seen[k]; }) : [];
    return head('Screens', plural(items.length, 'screen', 'screens') + (skipped.length ? ', ' + skipped.length + ' not capturable' : '')) +
      '<ul class="grid">' + items.map(function (it, i) { return '<li>' + phone(state.v, it.name, { list: 'grid', i: i, alt: it.title }) + '<div class="cap">' + badge(it.name, s) + '<p class="sname">' + esc(it.title) + '</p></div></li>'; }).join('') + '</ul>' +
      (skipped.length ? '<h4 class="group-head">Not capturable here</h4><ul class="skips">' + skipped.map(function (k) { return '<li><b>' + esc(title(k)) + '</b>: ' + esc(H.screens[k].skip) + '</li>'; }).join('') + '</ul>' : '');
  }

  // ---- Changes view ----
  function pair(c, x, cls, line) {
    var name = x.capture;
    lists['chg:' + name] = [{ v: c.against, name: x.was, title: 'Before: ' + title(x.key), boxes: x.boxes, ring: false }, { v: state.v, name: name, title: 'After: ' + title(x.key), boxes: x.boxes, ring: false }];
    return '<article class="change ' + cls + '"><h3>' + esc(title(x.key)) + '</h3>' + line +
      '<div class="pair"><figure><figcaption>Before, ' + esc(version(c.against).label) + '</figcaption>' + phone(c.against, x.was, { boxes: x.boxes, ring: false, list: 'chg:' + name, i: 0 }) + '</figure>' +
      '<figure><figcaption>After, ' + esc(version().label) + '</figcaption>' + phone(state.v, name, { boxes: x.boxes, ring: false, list: 'chg:' + name, i: 1 }) + '</figure></div></article>';
  }
  function renderChanges() {
    var c = cmp(), entry = cmpEntry();
    if (!c) return head('Changes', 'The first ' + esc(H.platforms[state.p].label) + ' version') + '<p class="empty">Nothing to compare with yet. Changes start with the next version.</p>';
    var choose = entry.release ? '<div class="seg cmp" role="group" aria-label="Compare with">' +
      '<button data-cmp="prev" aria-pressed="' + (state.cmp !== 'release') + '">Since ' + esc(version(entry.prev.against).label) + '</button>' +
      '<button data-cmp="release" aria-pressed="' + (state.cmp === 'release') + '">Since ' + esc(version(entry.release.against).label) + '</button></div>' : '';
    var changed = uniq(c.changed), added = uniq(c.added), removed = uniq(c.removed), noise = uniq(c.noise), un = uniq(c.unreviewed);
    var html = head('Changes', 'Against ' + esc(version(c.against).label)) + choose +
      '<p class="sum">' + plural(changed.length, 'changed screen', 'changed screens') + ', ' + added.length + ' new, ' + removed.length + ' gone. The status bar is left out of every comparison.</p>';
    html += changed.map(function (x) { return pair(c, x, 'chg', '<p class="what">' + esc(x.note) + '</p>'); }).join('');
    if (added.length) html += '<h4 class="group-head">New screens</h4><ul class="grid">' + added.map(function (x, i) {
      lists.added = added.map(function (y) { return { v: state.v, name: y.capture, title: 'New: ' + title(y.key) }; });
      return '<li>' + phone(state.v, x.capture, { list: 'added', i: i }) + '<div class="cap"><span class="badge new">New</span><p class="sname">' + esc(title(x.key)) + '</p></div></li>';
    }).join('') + '</ul>';
    if (removed.length) html += '<h4 class="group-head">Gone</h4><ul class="grid">' + removed.map(function (x, i) {
      lists.removed = removed.map(function (y) { return { v: c.against, name: y.capture, title: 'Gone: ' + title(y.key) }; });
      return '<li>' + phone(c.against, x.capture, { list: 'removed', i: i }) + '<div class="cap"><p class="sname">' + esc(title(x.key)) + '</p></div></li>';
    }).join('') + '</ul>';
    if (!changed.length && !added.length && !removed.length) html += '<p class="empty">No screen changed.</p>';
    if (un.length || noise.length) {
      html += '<details class="quiet"><summary>' + plural(un.length + noise.length, 'other screen differs', 'other screens differ') + ' by pixels only, not counted as changes</summary>' +
        (un.length ? '<p class="warn">' + plural(un.length, 'difference has', 'differences have') + ' not been reviewed yet. Each needs a change note or a noise mark.</p>' : '') +
        un.map(function (x) { return pair(c, x, 'un', '<p class="muted">Not reviewed' + (x.reason === 'size' ? ': a different screen size, so it was captured on another device' : '') + '.</p>'); }).join('') +
        noise.map(function (x) { return pair(c, x, 'noise', '<p class="muted">Noise: ' + esc(x.why) + '</p>'); }).join('') + '</details>';
    }
    return html;
  }

  // ---- Larger view, with three ways out ----
  var box = { list: null, i: 0 };
  function openBox(list, i) { box.list = list; box.i = i; drawBox(); }
  function closeBox() { box.list = null; $('box').hidden = true; $('box').innerHTML = ''; }
  function drawBox() {
    var items = lists[box.list] || [], it = items[box.i];
    if (!it) return closeBox();
    var m = version(it.v).platforms[state.p], dims = m.shots[it.name];
    var ring = it.ring !== false && m.rings ? m.rings[it.name] : null;
    $('box').innerHTML = '<div class="box-in" role="dialog" aria-modal="true" aria-label="' + esc(it.title) + '">' +
      '<button class="x" data-close aria-label="Close">&times;</button>' +
      (items.length > 1 ? '<button class="nav prev" data-step="-1" aria-label="Previous">&lsaquo;</button><button class="nav next" data-step="1" aria-label="Next">&rsaquo;</button>' : '') +
      '<div class="phone big" style="aspect-ratio:' + dims[0] + '/' + dims[1] + '"><img src="' + src(it.v, it.name, true) + '" alt="">' + (it.boxes || []).map(function (b) { return overlay('hl', b); }).join('') + overlay('ring', ring) + '</div>' +
      '<p class="box-cap"><b>' + esc(it.title) + '</b>' + (it.caption ? ' · ' + esc(it.caption) : '') + (items.length > 1 ? ' <span class="muted">' + (box.i + 1) + ' of ' + items.length + '</span>' : '') + '</p></div>';
    $('box').hidden = false;
    $('box').querySelector('.x').focus();
  }

  // ---- Render and wire ----
  function render() {
    var areas = tree(), s = sets();
    lists = {};
    renderHeader();
    renderSide(areas, s);
    $('main').innerHTML = state.view === 'changes' ? renderChanges() : state.view === 'screens' ? renderScreens(areas, s) : renderFlows(areas, s);
    document.body.classList.toggle('no-side', state.view === 'changes');
  }
  function sideOpen(on) { document.body.classList.toggle('side-open', on); $('menu').setAttribute('aria-expanded', String(on)); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, [data-open], .box');
    if (!t) return;
    if (t.id === 'box' && e.target === t) return closeBox();
    if (t.hasAttribute('data-close')) return closeBox();
    if (t.dataset.step) { var n = (lists[box.list] || []).length; box.i = (box.i + Number(t.dataset.step) + n) % n; return drawBox(); }
    if (t.dataset.open) return openBox(t.dataset.open, Number(t.dataset.i));
    if (t.dataset.node) { sideOpen(false); return set({ node: t.dataset.node, view: state.view === 'changes' ? 'flows' : state.view }); }
    if (t.dataset.view) return set({ view: t.dataset.view });
    if (t.dataset.p) return set({ p: t.dataset.p });
    if (t.dataset.cmp) return set({ cmp: t.dataset.cmp });
    if (t.id === 'menu') return sideOpen(!document.body.classList.contains('side-open'));
  });
  $('scrim').addEventListener('click', function () { sideOpen(false); });
  $('ver').addEventListener('change', function (e) { set({ v: e.target.value }); });
  document.addEventListener('keydown', function (e) {
    if (!box.list) return;
    if (e.key === 'Escape') closeBox();
    var n = (lists[box.list] || []).length;
    if (e.key === 'ArrowRight' && n > 1) { box.i = (box.i + 1) % n; drawBox(); }
    if (e.key === 'ArrowLeft' && n > 1) { box.i = (box.i - 1 + n) % n; drawBox(); }
  });
  window.addEventListener('hashchange', function () { readHash(); render(); });
  readHash();
  writeHash();
  render();
}
````
