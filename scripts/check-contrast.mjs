import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function luminance(hex) {
  const rgb = hex.replace('#','').match(/.{2}/g).map(x => parseInt(x,16) / 255);
  const linear = rgb.map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

export function contrastRatio(fg, bg) {
  const a=luminance(fg), b=luminance(bg);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}

// Source-reviewed pairs of regular-sized content against their actual solid
// backgrounds; 4.5:1 is the WCAG 2.2 AA minimum for normal text. This does not
// certify all possible overlays or states, which are checked separately in-browser.
const pairs=[
  ['text on the ground', 'styles.css', '#f0f2ee', '#0d0f0f'],
  ['secondary text on the ground', 'styles.css', '#aab1ad', '#0d0f0f'],
  ['text on a code block', 'styles.css', '#f0f2ee', '#141716'],
  ['text on a selected row', 'styles.css', '#f0f2ee', '#191d1c'],
  ['secondary text on a hovered row', 'styles.css', '#aab1ad', '#141716']
];

export function assertReviewedTextContrast(root) {
  const sheets = new Map();
  for(const [label, name, fg, bg] of pairs){
    if(!sheets.has(name)) sheets.set(name,fs.readFileSync(path.join(root,name),'utf8').toLowerCase());
    const css=sheets.get(name);
    assert.ok(css.includes(fg)&&css.includes(bg),label + ' colors changed: review pair and update audit');
    const ratio=contrastRatio(fg,bg);
    assert.ok(ratio>=4.5,label + ' has only '+ratio.toFixed(2)+':1 contrast, minimum 4.5:1');
  }
  return pairs.map(([label,,fg,bg])=>({label,ratio:Number(contrastRatio(fg,bg).toFixed(2))}));
}
