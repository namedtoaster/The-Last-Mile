#!/usr/bin/env node
/**
 * Checks the repo before a pull request is merged. Read only: it never changes a file.
 *
 *   - every skill has a SKILL.md with a name matching its folder and a description
 *   - every SKILL.md stays under 500 lines
 *   - every trap in plugin/skills/ship/references/traps.md has a Status line, and a
 *     "Checked" status carries a date
 *   - the plugin and marketplace JSON files parse
 *   - the plugin folder (plugin/, the folder submitted to Anthropic's plugin
 *     directory) holds only the file types the directory accepts from an
 *     organization that is not Verified, and plugin.json only fields it allows
 *   - the plugin folder holds no runnable script (no scripts/ folder, no line that
 *     names one of its own files in a shell or interpreter command, no code file
 *     outside a fenced block) and keeps its non-image files under 450 KiB, a margin
 *     under the directory's 500 KiB limit
 *   - no text in the plugin folder that the directory's submission scan warns on:
 *     download and run (curl, wget, piping into a shell), reading the current
 *     folder ($PWD, pwd, cwd), or secrets read from the environment ($API_KEY)
 *   - the Tools add-on (tools/, installed from GitHub only) passes the same skill
 *     checks; its scripts live there
 *   - every templates/, scripts/ or references/ file a skill names exists (a
 *     plugin/ skill may name only plugin/ files), and every script held in
 *     Markdown has exactly one fenced block to write out
 *   - no long dashes (em or en) in any Markdown file git does not ignore
 *
 * Run: node scripts/validate.mjs
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

// Files that will be published: tracked or new, skipping anything git ignores
// (private local notes). Falls back to every file when git is unavailable.
function repoFiles() {
  try {
    return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
      .split('\0')
      .filter(Boolean)
      .map((f) => join(ROOT, f))
      .filter((f) => existsSync(f));
  } catch {
    return walk(ROOT);
  }
}

// Skills
const PLUGIN = join(ROOT, 'plugin');
const TOOLS = join(ROOT, 'tools');
const skillsDir = join(PLUGIN, 'skills');
const toolsSkillsDir = join(TOOLS, 'skills');
const skillEntries = [skillsDir, toolsSkillsDir]
  .filter((d) => existsSync(d))
  .flatMap((d) => readdirSync(d).map((skill) => [d, skill]));
const skillNames = skillEntries.map(([, skill]) => skill);
for (const name of new Set(skillNames)) {
  if (skillNames.filter((n) => n === name).length > 1) errors.push(`skill "${name}" is in both plugin/ and tools/; keep one`);
}
for (const [dir, skill] of skillEntries) {
  const shownDir = relative(ROOT, dir);
  const file = join(dir, skill, 'SKILL.md');
  if (!existsSync(file)) {
    errors.push(`${shownDir}/${skill}: missing SKILL.md`);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  const front = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!front) {
    errors.push(`${shownDir}/${skill}/SKILL.md: missing frontmatter`);
    continue;
  }
  const name = front[1].match(/^name:\s*(.+)$/m)?.[1]?.trim();
  const description = front[1].match(/^description:\s*(.+)$/m)?.[1]?.trim();
  if (name !== skill) errors.push(`${shownDir}/${skill}/SKILL.md: name "${name}" should be "${skill}"`);
  if (!description) errors.push(`${shownDir}/${skill}/SKILL.md: missing description`);
  else if (description.length > 1536) errors.push(`${shownDir}/${skill}/SKILL.md: description over 1536 characters`);
  const lines = text.split('\n').length;
  if (lines > 500) errors.push(`${shownDir}/${skill}/SKILL.md: ${lines} lines, keep it under 500`);
}

// Traps
const trapsFile = join(skillsDir, 'ship/references/traps.md');
if (existsSync(trapsFile)) {
  const entries = readFileSync(trapsFile, 'utf8').split(/\n(?=### )/).filter((e) => e.startsWith('### '));
  for (const entry of entries) {
    const title = entry.split('\n')[0].slice(4);
    const status = entry.match(/\*\*Status:\*\*\s*(.+)/)?.[1];
    if (!status) {
      errors.push(`traps.md "${title}": missing a Status line`);
      continue;
    }
    if (/^Checked/.test(status) && !/\d{4}-\d{2}-\d{2}/.test(status)) {
      errors.push(`traps.md "${title}": a Checked status needs a date (YYYY-MM-DD)`);
    }
    const source = entry.match(/\*\*Source:\*\*\s*(.+)/)?.[1];
    if (/^Checked/.test(status) && !source) {
      errors.push(`traps.md "${title}": a Checked trap needs a Source link`);
    }
  }
}

// JSON
for (const file of ['plugin/.claude-plugin/plugin.json', 'tools/.claude-plugin/plugin.json', '.claude-plugin/marketplace.json']) {
  try {
    JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
  } catch (e) {
    errors.push(`${file}: does not parse (${e.message})`);
  }
}

// Plugin folder: what Anthropic's plugin directory accepts from an organization that
// is not Verified (its refusal of 0.2.0, 2026-11-18): Markdown, text, JSON, YAML
// that is not a package manager or build file, and PNG, JPEG, GIF, WebP or ICO
// images. No file starting with #!, no CLAUDE.md or AGENTS.md, nothing but
// plugin.json and images in .claude-plugin, UTF-8 with no NUL bytes. Scripts and
// code templates live in Markdown files as one fenced block a skill writes out.
const ALLOWED_EXT = /\.(md|txt|json|ya?ml|png|jpe?g|gif|webp|ico)$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|ico)$/i;
const ALLOWED_NAMES = new Set(['LICENSE', '.gitignore']);
const BANNED_NAMES = /^(claude\.md|claude\.local\.md|agents\.md|package\.json|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|pnpm-workspace\.yaml|bun\.lockb?|requirements[\w.-]*\.txt|pipfile(\.lock)?|pyproject\.toml|poetry\.lock|gemfile(\.lock)?|cargo\.(toml|lock)|go\.(mod|sum)|composer\.(json|lock)|pubspec\.(yaml|lock)|podfile(\.lock)?|cmakelists\.txt|makefile|taskfile\.ya?ml|(docker-)?compose\.ya?ml|\.claude-directory-proof\.json|hooks\.json|\.lsp\.json|monitors\.json|\.mcp\.json)$/i;
const BANNED_DIRS = /(^|\/)(node_modules|\.claude\/(skills|commands|agents|rules)|egress|requirements|\.vscode)(\/|$)/;
const PLUGIN_FIELDS = new Set(['name', 'displayName', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords', 'skills', 'commands', 'agents', 'hooks', 'mcpServers', 'lspServers', 'outputStyles', 'userConfig', 'engines', 'dependencies', 'defaultEnabled', 'categories', 'tags', 'contributors', '_comment', '$comment']);
const pluginFiles = repoFiles().filter((f) => f.startsWith(PLUGIN + '/'));
for (const file of pluginFiles) {
  const rel = relative(PLUGIN, file);
  const shown = `plugin/${rel}`;
  const name = rel.split('/').pop();
  if (!ALLOWED_EXT.test(name) && !ALLOWED_NAMES.has(name)) errors.push(`${shown}: the plugin directory refuses this file type; hold code as a fenced block in a Markdown file`);
  if (BANNED_NAMES.test(name)) errors.push(`${shown}: the plugin directory refuses a file with this name`);
  if (BANNED_DIRS.test(rel)) errors.push(`${shown}: the plugin directory refuses this folder`);
  if (rel.startsWith('.claude-plugin/') && name !== 'plugin.json' && !IMAGE_EXT.test(name)) errors.push(`${shown}: only plugin.json and images belong in .claude-plugin`);
  if (rel.includes('.claude-plugin/') && !rel.startsWith('.claude-plugin/')) errors.push(`${shown}: a second .claude-plugin folder`);
  if (/[^A-Za-z0-9._\/-]/.test(rel)) errors.push(`${shown}: use only letters, digits, dot, dash and underscore in paths`);
  const bytes = readFileSync(file);
  if (IMAGE_EXT.test(name)) {
    if (bytes.includes(Buffer.from('PK\x03\x04', 'latin1'))) errors.push(`${shown}: the image looks like it holds a zip archive; export it again`);
    continue;
  }
  if (bytes.subarray(0, 2).toString('latin1') === '#!') errors.push(`${shown}: starts with #!`);
  if (bytes.includes(0)) errors.push(`${shown}: has a NUL byte`);
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    errors.push(`${shown}: not UTF-8`);
  }
}
// Restricted files, as the directory worded them on 2026-12-10: no file the plugin's
// text names in a shell or interpreter command, no file with lines of code outside
// a fenced block, and files other than images under 500 KiB together. The plugin
// folder is skills only; scripts go in tools/ (the GitHub only add-on).
const COMMAND = /(^|[\s`'"(|;&$])(node|nodejs|python3?|bash|sh|zsh|awk|gawk|sed|npx|bunx?|deno|ruby|perl|maestro|source|chmod|osascript|pwsh)\b|\bnode --input-type/;
const pluginTextFiles = pluginFiles.filter((f) => !IMAGE_EXT.test(f));
const ownNames = new Set(pluginTextFiles.map((f) => f.split('/').pop()).filter((n) => !['LICENSE', 'README.md', 'SKILL.md'].includes(n)));
let nonImageBytes = 0;
for (const file of pluginTextFiles) {
  const rel = relative(PLUGIN, file);
  const shown = `plugin/${rel}`;
  nonImageBytes += statSync(file).size;
  if (/(^|\/)scripts\//.test(rel)) errors.push(`${shown}: a scripts/ folder in the plugin; scripts belong in tools/`);
  if (/\.(ya?ml|json)$/i.test(rel) && rel !== '.claude-plugin/plugin.json') errors.push(`${shown}: a YAML or JSON file outside a fenced block counts as code; describe it in a skill, or move it to tools/`);
  if (!rel.endsWith('.md')) continue;
  // A command is written in a fenced block or an inline code span: check those.
  let fenced = false;
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      return;
    }
    const spans = fenced ? [line] : [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    for (const span of spans) {
      if (!COMMAND.test(span)) continue;
      const named = [...ownNames].find((n) => span.includes(n));
      if (named || /this skill's folder|CLAUDE_PLUGIN_ROOT|plugin\/skills\//.test(span)) {
        errors.push(`${shown}:${i + 1}: names a file of the plugin (${named ?? 'by its folder'}) in a command; the directory refuses that`);
      }
    }
  });
}
const BUDGET = 450 * 1024;
if (nonImageBytes > BUDGET) errors.push(`plugin/: files other than images total ${nonImageBytes} bytes, over the 450 KiB budget (the directory refuses over 500 KiB)`);

// The plugin directory's submission scan matches plain text, prose included, and
// warns on: a download and run pattern (it named `curl` in a sentence), reading the
// installer's current folder (it counts that as a possible credential, and paired it
// with the word "host" elsewhere as one leaving the machine), and secrets read from
// the environment. Keep all three out of plugin/ entirely.
const SCAN_RULES = [
  [/\b(curl|wget|iwr|irm|iex|Invoke-WebRequest|Invoke-Expression)\b|\|\s*(sudo\s+)?(sh|bash|zsh)\b/i, 'a download and run pattern; say "fetch the page" instead, or point to the tool\'s own install page'],
  // 0.6.0 was refused for "loads code or instructions from outside the plugin": the
  // sync skill fetched a script from GitHub and ran it, and connect-tools gave an
  // unpinned `@latest` package to run.
  [/\buses:\s*[\w.-]+\/[\w./-]+@(?![0-9a-f]{40}\b)/, 'a GitHub Action pinned to a tag, which can change after review; pin it to a full commit hash'],
  // 0.6.1 was refused for text telling Claude or the user to add an MCP server the
  // plugin does not declare. Name a directory connector instead, with no address.
  [/\bmcp (add|install)\b|https?:\/\/[^\s)`"]*\bmcp\b|mcpServers/i, 'tells Claude or the user to add an MCP server the plugin does not declare; name the directory connector with no address, or move the step to tools/'],
  // 0.6.3 was refused for text telling Claude how to get past a site's defences
  // (another tool after a login wall, a browser user agent, what a script is refused).
  [/browser user.?agent|whatever user agent|residential prox|rotat\w* (ips?|identit|prox)|login wall|fresh browser|private window|incognito|different fetch tool|(refuses?|refused)\b.{0,40}\bscripts?\b|get (past|around) (a|the) (block|wall|limit)/i, 'tells Claude how to get past a site\'s defences; when a site says no, stop, back off, or ask the user'],
  [/@latest\b/, 'an unpinned package (@latest) that downloads new code at run time; point to the vendor\'s install page instead'],
  [/\b(fetch|download)\w*\b[^.]*\.(m?js|cjs|sh|py|ps1)\b/i, 'fetches a script at run time; anything that downloads and runs code belongs in tools/'],
  [/\$\{?PWD\b|\bpwd\b|\bcwd\b|getcwd/, 'reads the current folder; use CLAUDE_PROJECT_DIR, git rev-parse --show-toplevel, or a placeholder path'],
  [/\$\{?[A-Z0-9_]*(KEY|TOKEN|SECRET|PASSWORD|DSN)\b|process\.env\.[A-Z0-9_]*(KEY|TOKEN|SECRET|PASSWORD|DSN)/, 'reads a secret from the environment; write a fake value such as YOUR_API_KEY, or ask through a sensitive userConfig option'],
];
for (const file of pluginTextFiles) {
  const shown = `plugin/${relative(PLUGIN, file)}`;
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    for (const [pattern, why] of SCAN_RULES) {
      if (pattern.test(line)) errors.push(`${shown}:${i + 1}: ${why} (the plugin directory's scan flags this)`);
    }
  });
}

try {
  const manifest = JSON.parse(readFileSync(join(PLUGIN, '.claude-plugin/plugin.json'), 'utf8'));
  for (const key of Object.keys(manifest)) {
    if (!PLUGIN_FIELDS.has(key)) errors.push(`plugin/.claude-plugin/plugin.json: field "${key}" is outside what the plugin directory allows; put it in plugin/README.md`);
  }
} catch {
  // reported above
}

// Paths a skill names, and the scripts held in Markdown
const foldersIn = (dir) => (existsSync(dir) ? readdirSync(dir).filter((d) => existsSync(join(dir, d, 'SKILL.md'))).map((d) => join(dir, d)) : []);
const pluginSkillFolders = foldersIn(skillsDir);
const allSkillFolders = [...pluginSkillFolders, ...foldersIn(toolsSkillsDir)];
const toolsFiles = repoFiles().filter((f) => f.startsWith(TOOLS + '/'));
for (const file of [...pluginFiles, ...toolsFiles].filter((f) => (f.startsWith(skillsDir + '/') || f.startsWith(toolsSkillsDir + '/')) && f.endsWith('.md'))) {
  const inPlugin = file.startsWith(skillsDir + '/');
  const base = inPlugin ? skillsDir : toolsSkillsDir;
  const skill = relative(base, file).split('/')[0];
  // A plugin/ skill can only count on plugin/ files; a tools/ skill also has plugin/, its dependency.
  const reachable = inPlugin ? pluginSkillFolders : allSkillFolders;
  const text = readFileSync(file, 'utf8');
  for (const [, path] of text.matchAll(/`((?:templates|scripts|references)\/[\w.\/-]+\.(?:md|ya?ml|json))`/g)) {
    if (!existsSync(join(base, skill, path)) && !reachable.some((d) => existsSync(join(d, path)))) {
      errors.push(`${relative(ROOT, file)}: names \`${path}\`, which no skill folder it can reach has`);
    }
  }
  if (/\/scripts\/[^/]+\.md$/.test(file)) {
    const opens = text.split('\n').filter((l) => /^````\w+$/.test(l)).length;
    const closes = text.split('\n').filter((l) => l === '````').length;
    if (opens !== 1 || closes !== 1) errors.push(`${relative(ROOT, file)}: a script held in Markdown needs exactly one \`\`\`\`js block`);
  }
}

// Style
for (const file of repoFiles().filter((f) => f.endsWith('.md'))) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (/[–—]/.test(line)) errors.push(`${relative(ROOT, file)}:${i + 1}: long dash, use a period, comma or parentheses`);
    });
}

if (errors.length) {
  console.error(`Validation failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log('Validation passed.');
