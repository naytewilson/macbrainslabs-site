#!/usr/bin/env node
// GitHub Pages lets browsers keep a file for 10 minutes, so a visitor right after a release could get
// the new page with the old scripts. Every page asks for its styles and scripts by content hash
// (/site.js?v=1a2b3c4d), so a changed file has a new address and loads at once.
// Run it after changing a stylesheet or script. The page generators use stamp() themselves.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const VERSIONED = ['styles.css', 'home.css', 'experience.css', 'field.js', 'site.js', 'home.js', 'explore.js'];
const versions = new Map(VERSIONED.map((name) => [name, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex').slice(0, 8)]));

export const unstamp = (html) => html.replace(/((?:href|src)="\/[a-z]+\.(?:css|js))\?v=[0-9a-f]{8}"/g, '$1"');
export const stamp = (html) => unstamp(html).replace(/(<link rel="stylesheet" href|<script src)="\/([a-z]+\.(?:css|js))"/g, (whole, tag, name) => (versions.has(name) ? `${tag}="/${name}?v=${versions.get(name)}"` : whole));

function* pages(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* pages(p); else if (e.name.endsWith('.html')) yield p;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let changed = 0;
  for (const file of pages(root)) {
    const before = fs.readFileSync(file, 'utf8');
    const after = stamp(before);
    if (after !== before) { fs.writeFileSync(file, after); changed++; }
  }
  console.log(`STAMPED ${changed} pages`);
}
