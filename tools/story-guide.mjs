// Regenerate the playtest checklist from the same definitions that drive the story.
import { writeFileSync } from 'node:fs';
import { ACTS, ORDER } from '../src/data/chapters.js';
import { QUESTS } from '../src/data/act1.js';
import { ART } from '../src/data/art.js';
for (const part of ['act1_ch2', 'act1_ch3', 'act2', 'act3', 'act4', 'act5', 'act6', 'act7', 'epilogue']) {
  await import('../src/data/' + part + '.js');
}
const text = (s) => s.replaceAll('{w}', 'Mjöll').replaceAll('{b}', 'Sót');
const rows = [
  '# Blood of the North | Campaign checklist', '',
  'Spoilers through the epilogue. Each box is a step for a human playtest. The boxes start empty every time this file is generated. Make a copy to track a run.', '',
  'Use **Guided campaign** on the title screen. Press **J** to check the current objective in play. Use **N** to switch between walking and jogging, **Shift** to sprint and **E** to interact. Mjöll and Sót are the default raven names. A number in parentheses indicates the required count.', '',
  'Generated with `node tools/story-guide.mjs`. See [the campaign notes](CAMPAIGN.md) for test coverage and instructions for adding a chapter.', '',
];
for (const act of ACTS) {
  rows.push('## ' + act.title, '');
  for (const id of act.quests) {
    const def = QUESTS[id], index = ORDER.indexOf(id);
    rows.push('### ' + (index + 1) + '. ' + def.title, '',
      '[Chapter painting](../public/' + ART.chapters[id] + ') · ' + def.xp + ' renown · `' + id + '`', '', text(def.desc), '');
    for (const s of def.steps) rows.push('- [ ] ' + text(s.text) + (s.count > 1 ? ' (' + s.count + ')' : ''));
    if (!def.next) rows.push('', index + 1 === ORDER.length ? '**Check the ending and return to the menu.**' :
      '**Continue from the summary to ' + QUESTS[ORDER[index + 1]].title + '.**');
    rows.push('');
  }
}
writeFileSync(new URL('../docs/CAMPAIGN_CHECKLIST.md', import.meta.url), rows.join('\n'));
