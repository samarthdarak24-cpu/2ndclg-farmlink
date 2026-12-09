import fs from 'node:fs';
import { chromium } from 'playwright';

const routes = {
  farmer: ['marketplace','farm','produce','orders','logistics','ai-intelligence','ai-insights','demand','price','quality-verify','traceability','payments','schemes','assistant','settings','blockchain'],
  fpo: ['dashboard','farmers','produce','stock-hub','aggregation','lots','listings','inventory','notifications','profile','settlements','orders','buyers','marketplace','requirements','quality','certificates','payments','logistics','traceability','analytics','reports','ai-insights','schemes','assistant','settings','blockchain'],
  buyer: ['dashboard','marketplace','orders','suppliers','procurement','bulk-procurement','insights','profile','requirements','matches','bids','quality','traceability','payments','escrow','logistics','analytics','ai-insights','schemes','assistant','blockchain','settings'],
};
const emails = { farmer: 'farmer@demo.com', fpo: 'fpo@demo.com', buyer: 'buyer@demo.com' };
const report = [];

for (const [role, segs] of Object.entries(routes)) {
  const login = await fetch('http://127.0.0.1:3011/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: emails[role], password: 'password123' }),
  }).then((r) => r.json());
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.addInitScript((d) => {
    localStorage.setItem('kisanexus_token', d.token);
    localStorage.setItem('kn_token', d.token);
    localStorage.setItem('kisanexus_user', JSON.stringify(d.user));
    localStorage.setItem('kisanexus_mode', 'live');
  }, login);

  for (const seg of segs) {
    const apiBad = [];
    page.removeAllListeners('response');
    page.on('response', (r) => {
      const u = r.url();
      if (r.status() >= 400 && (u.includes('/api/') || u.includes('/ml/'))) apiBad.push(`${r.status()} ${u}`);
    });
    await page.goto(`http://localhost:5173/${role}/${seg}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(3500);
    const s = await page.evaluate(() => {
      const ms = [...document.querySelectorAll('main')];
      const m = ms[ms.length - 1];
      const text = (m?.innerText || '').replace(/\s+/g, ' ').trim();
      return {
        len: text.length,
        text: text.slice(0, 500),
        tables: m?.querySelectorAll('table').length ?? 0,
        rows: m?.querySelectorAll('table tbody tr').length ?? 0,
      };
    });
    const emptyMatches = s.text.match(/No (?:member lots|bulk suppliers|data|results|records|suppliers|orders|payments|requirements|batches|farmers|listings)[^.]{0,60}|Nothing to show/gi);
    const flags = [];
    if (s.len < 200) flags.push('MAIN_EMPTY');
    if (emptyMatches) flags.push('EMPTY_PANEL');
    if (s.tables > 0 && s.rows === 0) flags.push('EMPTY_TABLE');
    if (apiBad.length) flags.push('API_ERROR');
    report.push({ role, route: `/${role}/${seg}`, flags, ...s, emptyMatches: emptyMatches ? [...new Set(emptyMatches)] : [], apiBad: [...new Set(apiBad)] });
    console.log(`${role.padEnd(6)} ${seg.padEnd(16)} ${flags.join(',') || 'PASS'} len=${s.len} tables=${s.tables}/${s.rows}`);
  }
  await browser.close();
}
fs.writeFileSync('reports/all-empty-scan.json', JSON.stringify(report, null, 2));
console.log('\nFLAGGED:');
for (const r of report.filter((x) => x.flags.length)) console.log(r.route, r.flags.join(','), 'len=' + r.len, '::', (r.emptyMatches || []).join(' | '), r.apiBad.join(' '));
