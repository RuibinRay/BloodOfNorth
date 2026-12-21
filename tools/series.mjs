// Staged story regression in a throwaway browser. Each part resumes from the previous checkpoint.
import { build, createServer } from 'vite';
import { Browser } from './check/browser.mjs';
import { ORDER } from '../src/data/chapters.js';
import { mkdirSync, writeFileSync } from 'node:fs';

const starts = ['q_morning', 'q_white', 'q_hearth', 'q_ten', 'q_isle', 'q_gold', 'q_carry', 'q_marsh', 'q_firewater', 'q_ravenhold'];
const live = process.argv.includes('--live');
const only = process.argv.slice(2).filter(a => a !== '--live');
for (const id of only) if (!starts.includes(id)) throw Error('Choose a section from ' + starts.join(', '));
// Run the driver inside the temporary page. No testing scripts are shipped with the game.
const driver = live ? (await build({ configFile: BloodOfNorth/false, logLevel: 'error', build: {
  write: false, lib: { entry: 'tools/check/series.js', name: 'StoryTest', formats: ['iife'] },
} }))[0].output[0].code : null;
const server = live ? null : await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5198, hmr: false, watch: null } });
const report = [];
let browser;
try {
  await server?.listen();
  const url = live ? 'https://ruibinray.github.io/BloodOfNorth/?playtest=' + Date.now() : server.resolvedUrls.local[0];
  browser = await Browser.launch();
  for (const [i, id] of starts.entries()) {
    if (only.length && !only.includes(id)) continue;
    const ids = ORDER.slice(ORDER.indexOf(id), ORDER.indexOf(starts[i + 1]) < 0 ? ORDER.length : ORDER.indexOf(starts[i + 1]));
    const args = JSON.stringify([ids, starts[i + 1] || null, !!only.length]);
    const expression = live ? `(async () => { ${driver}\nreturn StoryTest.part(...${args}); })()` :
      `(async () => (await import('/tools/check/series.js')).part(...${args}))()`;
    const { value, thrown } = await browser.run(url, expression, 360000);
    if (thrown.length) value.error ||= thrown.join('\n');
    report.push(value);
    console.log(id, value.chapters.length, 'chapters,', value.steps.length, 'objectives,', value.simulated.length, 'simulated', value.error || 'ok');
    if (value.error) {
      console.error(value.at, thrown, value.steps.slice(-4));
      process.exitCode = 1;
      break;
    }
  }
  const chapters = report.flatMap(r => r.chapters);
  if (!only.length && JSON.stringify(chapters) !== JSON.stringify(ORDER)) throw new Error('incomplete series');
  if (!only.length) {
    const { value, thrown } = await browser.run(url, `(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)), el = s => document.querySelector(s);
      for (let i = 0; i < 400 && !el('#menu-buttons button'); i++) await wait(100);
      el('#menu-buttons button').click(); await wait(700);
      const count = el('.journey progress').value, script = el('script[src]').src;
      await new Promise(done => { window.__snapDone = done; window.__snap('${live ? 'live' : 'local'}-series'); });
      el('.roads button').click();
      let pages = 1;
      while (el('.next-page') && pages <= ${ORDER.length}) { el('.next-page').click(); pages++; }
      el('#follow-story').click();
      return { count, pages, ending: !!el('#tomenu') && !el('#next'), script };
    })()`);
    console.log('After reload', value);
    if (thrown.length || !value.ending || value.pages !== ORDER.length || value.count !== ORDER.length)
      throw Error('Incomplete saved journal ' + thrown.join(' '));
  }
  console.log(chapters.length, 'chapters,', report.flatMap(r => r.steps).length, 'steps,', report.flatMap(r => r.simulated).length, 'simulated');
} finally {
  mkdirSync('.playtest', { recursive: true });
  writeFileSync('.playtest/series' + (live ? '-live' : '') + (only.length ? '-part' : '') + '.json', JSON.stringify(report, null, 2));
  browser?.close(); await server?.close();
}
