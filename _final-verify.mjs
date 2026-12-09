// Cross-role smoke test: every role's key screens must render live data with
// no console errors and no raw database ids leaking into the UI.
const API = 'http://localhost:3011';
const BASE = 'http://localhost:5173';

const MATRIX = [
  ['farmer@demo.com', 'farmer', [
    ['dashboard', '/farmer'],
    ['marketplace', '/farmer/marketplace'],
    ['produce', '/farmer/produce'],
    ['orders', '/farmer/orders'],
    ['quality-verify', '/farmer/quality-verify'],
    ['payments', '/farmer/payments'],
  ]],
  ['fpo@demo.com', 'fpo', [
    ['dashboard', '/fpo/dashboard'],
    ['farmers', '/fpo/farmers'],
    ['inventory', '/fpo/inventory'],
    ['payments', '/fpo/payments'],
    ['quality', '/fpo/quality'],
    ['marketplace', '/fpo/marketplace'],
  ]],
  ['buyer@demo.com', 'buyer', [
    ['marketplace', '/buyer/marketplace'],
    ['suppliers', '/buyer/suppliers'],
    ['orders', '/buyer/orders'],
    ['payments', '/buyer/payments'],
    ['quality', '/buyer/quality'],
    ['ai-insights', '/buyer/ai-insights'],
  ]],
  ['admin@demo.com', 'admin', [
    ['dashboard', '/admin'],
    ['users', '/admin/users'],
    ['orders', '/admin/orders'],
    ['payments', '/admin/payments'],
  ]],
];

const { chromium } = await import('playwright');
const browser = await chromium.launch();
const CUID = /\bc[a-z0-9]{24}\b/;
let failures = 0;

for (const [email, role, pages] of MATRIX) {
  const login = await fetch(`${API}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' }),
  }).then((r) => r.json());
  const token = login.token ?? login.data?.token;
  const user = login.user ?? login.data?.user;
  if (!token) { console.log(`LOGIN FAIL ${email}`); failures++; continue; }

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(([t, u]) => {
    localStorage.setItem('kn_token', t);
    localStorage.setItem('kisanexus_token', t);
    localStorage.setItem('kn_user', JSON.stringify(u));
    localStorage.setItem('kisanexus_user', JSON.stringify(u));
  }, [token, user]);
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 120)));

  console.log(`\n########## ${role.toUpperCase()} ##########`);
  for (const [name, path] of pages) {
    errs.length = 0;
    try {
      await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForTimeout(4000);
      const text = await page.locator('body').innerText();
      const flat = text.replace(/\s+/g, ' ');
      const leaks = CUID.test(flat) ? (flat.match(new RegExp(CUID, 'g')) || []).slice(0, 2) : [];
      const realErr = [...new Set(errs)].filter((e) => !e.includes('ERR_FILE_NOT_FOUND'));
      const flag = (!flat || flat.length < 200) ? 'EMPTY' : leaks.length ? `ID-LEAK ${leaks.join(',')}` : realErr.length ? `ERR ${realErr[0]}` : 'ok';
      if (flag !== 'ok') failures++;
      console.log(`  ${flag.padEnd(10)} ${role}/${name}  (${flat.length} chars)`);
    } catch (e) {
      failures++;
      console.log(`  FAIL       ${role}/${name}: ${String(e).slice(0, 100)}`);
    }
  }
  await ctx.close();
}

await browser.close();
console.log(`\n==== ${failures === 0 ? 'ALL PAGES CLEAN' : failures + ' PAGE(S) WITH ISSUES'} ====`);
