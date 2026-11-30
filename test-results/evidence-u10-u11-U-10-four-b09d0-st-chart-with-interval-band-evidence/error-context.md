# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: evidence-u10-u11.spec.ts >> U-10 four-week forecast chart with interval band
- Location: e2e\evidence-u10-u11.spec.ts:39:1

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/farmer\/dashboard/
Received string:  "http://127.0.0.1:4178/login"
Timeout: 30000ms

Call log:
  - Expect "toHaveURL" with timeout 30000ms
    61 × locator resolved to <html lang="en" class="scroll-smooth">…</html>
       - unexpected value "http://127.0.0.1:4178/login"

```

```yaml
- main:
  - img "Agricultural scene"
  - heading "Better markets start at the farm." [level=1]
  - paragraph: Find buyers, understand market prices, and sell your produce with confidence.
  - heading "Find Buyers" [level=3]
  - paragraph: Connect with buyers looking for your produce.
  - heading "Know Prices" [level=3]
  - paragraph: Check current and expected prices.
  - heading "Sell Directly" [level=3]
  - paragraph: Reduce unnecessary intermediaries.
  - button "English ▾"
  - heading "KisanNexus" [level=2]
  - paragraph: Connecting Farms to Better Markets
  - button "Farmer"
  - button "Fpo"
  - button "Buyer"
  - heading "Welcome back!" [level=3]
  - paragraph: Sign in to continue.
  - textbox "Mobile Number or Email": farmer@demo.com
  - textbox "Password": password123
  - button
  - checkbox "Remember me"
  - text: Remember me
  - button "Forgot password?"
  - button "Sign In"
  - text: or
  - button "Continue with Google":
    - img
    - text: Continue with Google
  - button "Continue with Email OTP"
  - text: Quick Demo Access
  - button "🌾 Farmer"
  - button "👥 FPO"
  - button "🛒 Buyer"
  - text: Don't have an account?
  - button "Create account →"
  - paragraph: Your data is secure with us
- button "Open AI Assistant"
```

# Test source

```ts
  1  | import { expect, test, type Page } from '@playwright/test';
  2  | import fs from 'node:fs';
  3  | import type { Server } from 'node:http';
  4  | import path from 'node:path';
  5  | import { startEvidenceServer, stopEvidenceServer } from '../playwright.config';
  6  | 
  7  | /**
  8  |  * U-10 / U-11 evidence.
  9  |  *
  10 |  * U-10 asks for a 4-week forecast chart with an interval band. The chart is
  11 |  * drawn by FairPriceCard as inline SVG from POST /ml/forecast, which returns
  12 |  * price_pred plus price_low/price_high; the shaded polygon is the band. The
  13 |  * card is mounted on the farmer Produce page.
  14 |  *
  15 |  * U-11 asks for gender-sensitive onboarding. /register carries an optional
  16 |  * gender select (including "Prefer not to say") and a separate, optional
  17 |  * SHG / women-farmer tag that is never bundled with required fields.
  18 |  */
  19 | const PORT = Number(process.env.E2E_SHOTS_PORT ?? 4178);
  20 | const APP = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;
  21 | const SHOTS = path.resolve('reports/screenshots');
  22 | let server: Server | undefined;
  23 | 
  24 | test.beforeAll(async () => { server = await startEvidenceServer(PORT); });
  25 | test.afterAll(async () => { await stopEvidenceServer(server); });
  26 | 
  27 | test.use({ baseURL: APP });
  28 | 
  29 | fs.mkdirSync(SHOTS, { recursive: true });
  30 | 
  31 | async function signIn(page: Page, email: string, zone: string) {
  32 |   await page.goto('/login');
  33 |   await page.getByPlaceholder('Mobile Number or Email').fill(email);
  34 |   await page.getByPlaceholder('Password').fill('password123');
  35 |   await page.getByRole('button', { name: 'Sign In' }).click();
> 36 |   await expect(page).toHaveURL(new RegExp(`/${zone}/dashboard`), { timeout: 30_000 });
     |                      ^ Error: expect(page).toHaveURL(expected) failed
  37 | }
  38 | 
  39 | test('U-10 four-week forecast chart with interval band', async ({ page }) => {
  40 |   page.setDefaultTimeout(30_000);
  41 |   await signIn(page, 'farmer@demo.com', 'farmer');
  42 |   await page.goto('/farmer/produce');
  43 |   await page.waitForLoadState('networkidle').catch(() => undefined);
  44 | 
  45 |   const chart = page.locator('svg[aria-label*="price forecast"]').first();
  46 |   await expect(chart).toBeVisible({ timeout: 30_000 });
  47 | 
  48 |   // The band is the polygon sibling of the prediction polyline. Assert both
  49 |   // exist so the screenshot cannot pass on a bare line with no interval.
  50 |   const band = chart.locator('polygon').first();
  51 |   await expect(band).toBeVisible();
  52 |   const points = await band.getAttribute('points');
  53 |   expect(points && points.split(' ').length).toBeGreaterThanOrEqual(8);
  54 | 
  55 |   await page.waitForTimeout(1200);
  56 |   await page.screenshot({ path: path.join(SHOTS, 'u10-forecast-band.png'), fullPage: true });
  57 |   console.log('[screenshot] /farmer/produce -> reports/screenshots/u10-forecast-band.png');
  58 | });
  59 | 
  60 | test('U-11 gender-sensitive onboarding fields', async ({ page }) => {
  61 |   page.setDefaultTimeout(30_000);
  62 |   await page.goto('/register');
  63 |   await page.waitForLoadState('networkidle').catch(() => undefined);
  64 | 
  65 |   const gender = page.locator('select').filter({ hasText: 'Prefer not to say' }).first();
  66 |   await expect(gender).toBeVisible({ timeout: 20_000 });
  67 | 
  68 |   const shg = page.getByText(/member of an SHG/i).first();
  69 |   await expect(shg).toBeVisible();
  70 | 
  71 |   await page.waitForTimeout(800);
  72 |   await page.screenshot({ path: path.join(SHOTS, 'u11-gender-shg-onboarding.png'), fullPage: true });
  73 |   console.log('[screenshot] /register -> reports/screenshots/u11-gender-shg-onboarding.png');
  74 | });
  75 | 
```