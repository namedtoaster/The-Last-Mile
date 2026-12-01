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
 *   - every templates/, scripts/ or references/ file a skill names exists, and every
 *     script held in Markdown has exactly one fenced block to write out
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
const skillsDir = join(PLUGIN, 'skills');
for (const skill of readdirSync(skillsDir)) {
  const file = join(skillsDir, skill, 'SKILL.md');
  if (!existsSync(file)) {
    errors.push(`plugin/skills/${skill}: missing SKILL.md`);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  const front = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!front) {
    errors.push(`plugin/skills/${skill}/SKILL.md: missing frontmatter`);
    continue;
  }
  const name = front[1].match(/^name:\s*(.+)$/m)?.[1]?.trim();
  const description = front[1].match(/^description:\s*(.+)$/m)?.[1]?.trim();
  if (name !== skill) errors.push(`plugin/skills/${skill}/SKILL.md: name "${name}" should be "${skill}"`);
  if (!description) errors.push(`plugin/skills/${skill}/SKILL.md: missing description`);
  else if (description.length > 1536) errors.push(`plugin/skills/${skill}/SKILL.md: description over 1536 characters`);
  const lines = text.split('\n').length;
  if (lines > 500) errors.push(`plugin/skills/${skill}/SKILL.md: ${lines} lines, keep it under 500`);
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
for (const file of ['plugin/.claude-plugin/plugin.json', '.claude-plugin/marketplace.json']) {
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
try {
  const manifest = JSON.parse(readFileSync(join(PLUGIN, '.claude-plugin/plugin.json'), 'utf8'));
  for (const key of Object.keys(manifest)) {
    if (!PLUGIN_FIELDS.has(key)) errors.push(`plugin/.claude-plugin/plugin.json: field "${key}" is outside what the plugin directory allows; put it in plugin/README.md`);
  }
} catch {
  // reported above
}

// Paths a skill names, and the scripts held in Markdown
const skillFolders = readdirSync(skillsDir).filter((d) => existsSync(join(skillsDir, d, 'SKILL.md')));
for (const file of pluginFiles.filter((f) => f.startsWith(skillsDir + '/') && f.endsWith('.md'))) {
  const skill = relative(skillsDir, file).split('/')[0];
  const text = readFileSync(file, 'utf8');
  for (const [, path] of text.matchAll(/`((?:templates|scripts|references)\/[\w.\/-]+\.(?:md|ya?ml|json))`/g)) {
    if (!existsSync(join(skillsDir, skill, path)) && !skillFolders.some((d) => existsSync(join(skillsDir, d, path)))) {
      errors.push(`${relative(ROOT, file)}: names \`${path}\`, which no skill folder has`);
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
