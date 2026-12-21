// Only publish a report for a complete, ordered campaign.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ACTS, ORDER } from '../src/data/chapters.js';
import { ITEMS, QUESTS } from '../src/data/act1.js';
import { ART } from '../src/data/art.js';
for (const part of ['act1_ch2', 'act1_ch3', 'act2', 'act3', 'act4', 'act5', 'act6', 'act7', 'epilogue']) {
  await import('../src/data/' + part + '.js');
}
// Weapons, shield and currency register their item descriptions separately.
await import('../src/data/weapons.js');
await import('../src/story/open_proto.js');
const report = JSON.parse(readFileSync('.playtest/series.json', 'utf8'));
assert(report.every(r => !r.error));
assert.deepEqual(report.flatMap(r => r.chapters), ORDER);
const steps = report.flatMap(r => r.steps);
assert.deepEqual(steps, ORDER.flatMap(id => QUESTS[id].steps.map(s => id + '.' + s.id)));
const supplied = new Set(report.flatMap(r => r.simulated));
const carried = Object.assign({}, ...report.map(r => r.items));
const itemLink = id => {
  const name = ITEMS[id]?.name || id;
  const art = ART.items[id];
  return art ? `[${name}](../public/${art})` : name;
};
const rows = [
  '# Campaign test through the epilogue', '',
  `One isolated campaign save reached the ending through ${ORDER.length} chapters and ${steps.length} objectives. The test loaded each chapter painting, checked each completion save and continued through ${report.length - 1} summary screens.`, '',
  `This is a staged browser run. The test moves Eirik to markers, advances time, chooses dialogue responses and tries interactions. For ${supplied.size} objectives it supplied a quest event directly. The remaining ${steps.length - supplied.size} advanced through game logic. An earlier shortcut may affect later scenes. This run does not verify every walk, battle, choice or item reward.`, '',
  'Chapter links open the artwork. The last column lists the steps that needed a supplied event, with numbers matching the [playtest checklist](CAMPAIGN_CHECKLIST.md). See [campaign notes](CAMPAIGN.md) for the separate movement and combat tests.', '',
  '## What Eirik carried', '',
  'These changes compare the inventory at the end of each chapter with the previous one on this route. They exclude changes in quantity and items both acquired and spent within a chapter. Item links open the base painting.', '',
  '| Chapter | Added | No longer carried |', '| --- | --- | --- |',
];
let previous = [];
for (const [i, id] of ORDER.entries()) {
  const now = carried[id];
  const gained = now.filter(item => !previous.includes(item));
  const lost = previous.filter(item => !now.includes(item));
  if (gained.length || lost.length) rows.push(`| ${i + 1}. ${QUESTS[id].title} | ${gained.map(itemLink).join(', ') || '—'} | ${lost.map(itemLink).join(', ') || '—'} |`);
  previous = now;
}
rows.push('');
for (const act of ACTS) {
  rows.push('## ' + act.title, '', '| # | Chapter | Steps | Supplied events |', '| ---: | --- | ---: | --- |');
  for (const id of act.quests) {
    const { title, steps } = QUESTS[id];
    const direct = steps.map((s, i) => supplied.has(id + '.' + s.id) ? (i + 1) + '. ' + s.text : '')
      .filter(Boolean).join('<br>').replaceAll('{w}', 'Mjöll').replaceAll('{b}', 'Sót').replaceAll('|', '&#124;');
    rows.push(`| ${ORDER.indexOf(id) + 1} | [${title}](../public/${ART.chapters[id]}) | ${steps.length} | ${direct || '—'} |`);
  }
  rows.push('');
}
writeFileSync(new URL('../docs/SERIES_RESULTS.md', import.meta.url), rows.join('\n'));
