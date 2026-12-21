// Fresh browser profile. Each visit shares only its saved games with the previous one.
import { createServer } from 'vite';
import { Browser } from './check/browser.mjs';
const server = await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5192, hmr: false, watch: null } });
await server.listen();
let browser;
try {
  browser = await Browser.launch();
  const winter = ['winter', 'winterResume', 'emptyQuiver', 'hunt', 'harvest', 'rescue'];
  const crossing = ['ice', 'nest', 'nestResume'];
  const visits = process.argv.includes('--hill') ? ['hill'] : process.argv.includes('--winter') ? winter :
    process.argv.includes('--ice') ? crossing :
    ['opening', 'resume', 'jump', 'sequence', 'ending', 'hill', ...winter, ...crossing];
  for (const name of visits) {
    const { value, thrown } = await browser.run(server.resolvedUrls.local[0],
      `(async () => (await import('/tools/check/campaign.js')).${name}())()`, 300000);
    if (thrown.length) throw new Error(thrown.join('\n'));
    console.log('ok', name, value);
  }
} finally {
  browser?.close();
  await server.close();
}
