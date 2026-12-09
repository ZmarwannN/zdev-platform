/**
 * Browser test of sign-in and role-based access, against a running server.
 *   BASE_URL=http://localhost:3000 CHROME_PATH=/usr/bin/google-chrome \
 *   E2E_OWNER_ID=ZDEV-EMP-0001 E2E_OWNER_PASSWORD=… E2E_MEMBER_PASSWORD=… npm run test:e2e
 * Expects developer E2E-DEV and client E2E-CLI accounts (see README).
 */
import assert from "node:assert/strict";
import { type Browser, chromium, type Page } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;

async function signIn(page: Page, id: string, password: string) {
  await page.goto(`${BASE}/login`);
  await page.fill("#identifier", id);
  await page.fill("#password", password);
  await Promise.all([page.waitForURL(/\/portal/), page.getByRole("button", { name: "Sign in" }).click()]);
}

// Portal pages stream, so a refused page arrives as the 404 screen (the HTTP
// status may already be 200). Check what the user actually sees.
async function refused(page: Page, path: string) {
  await page.goto(`${BASE}${path}`);
  await page.waitForLoadState("networkidle");
  return (await page.getByText("Page not found").count()) > 0 || (await page.getByText("could not be found").count()) > 0;
}

async function run(browser: Browser) {
  const results: string[] = [];
  const step = async (name: string, fn: () => Promise<void>) => {
    await fn();
    results.push(`✓ ${name}`);
  };

  const anon = await browser.newPage();
  await step("anonymous visit to /portal redirects to sign-in", async () => {
    await anon.goto(`${BASE}/portal/audit`);
    assert.match(anon.url(), /\/login\?next=%2Fportal%2Faudit/);
  });
  await step("wrong password shows a generic error", async () => {
    await anon.fill("#identifier", process.env.E2E_OWNER_ID!);
    await anon.fill("#password", "definitely-wrong-password");
    await anon.getByRole("button", { name: "Sign in" }).click();
    await anon.locator("form [role=alert]").waitFor();
    assert.match(await anon.locator("form [role=alert]").innerText(), /don't match an active account/);
  });

  const owner = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  await step("owner signs in with a Z.Dev ID and sees the company dashboard", async () => {
    await signIn(owner, process.env.E2E_OWNER_ID!, process.env.E2E_OWNER_PASSWORD!);
    await owner.getByText("Owner dashboard").waitFor();
    await owner.getByText("Revenue this month").waitFor();
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-dashboard.png`, fullPage: true });
  });
  await step("owner can open audit log, settings and content", async () => {
    for (const p of ["/portal/audit", "/portal/settings", "/portal/content/portfolio", "/portal/inquiries"])
      assert.equal(await refused(owner, p), false, p);
  });
  await step("owner creates a portfolio project and it appears on the public site", async () => {
    await owner.goto(`${BASE}/portal/content/portfolio/new`);
    await owner.fill("#name", "E2E Showcase Project");
    await owner.fill("#category", "E2E");
    await owner.fill("#overview", "Created by the browser test.");
    await owner.check("input[name=published]");
    await Promise.all([owner.waitForURL(/created=1/), owner.getByRole("button", { name: "Create project" }).click()]);
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-edit-project.png`, fullPage: true });
    await owner.goto(`${BASE}/portfolio`);
    await owner.getByText("E2E Showcase Project").first().waitFor();
  });
  await step("owner deletes it again", async () => {
    await owner.goto(`${BASE}/portal/content/portfolio`);
    await owner.getByText("E2E Showcase Project").click();
    await owner.getByText("Delete project").first().click();
    await owner.check("input[name=confirm]");
    await Promise.all([owner.waitForURL(/\/portal\/content\/portfolio$/), owner.getByRole("button", { name: "Delete project" }).click()]);
    await owner.goto(`${BASE}/portfolio`);
    assert.equal(await owner.getByText("E2E Showcase Project").count(), 0);
  });

  for (const [label, id] of [["developer", "E2E-DEV"], ["client", "E2E-CLI"]] as const) {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await step(`${label} signs in and is refused owner pages`, async () => {
      await signIn(page, id, process.env.E2E_MEMBER_PASSWORD!);
      for (const p of ["/portal/audit", "/portal/settings", "/portal/content/portfolio", "/portal/content/founder", "/portal/inquiries"])
        assert.equal(await refused(page, p), true, `${label} ${p}`);
    });
    await step(`${label} navigation hides owner sections`, async () => {
      await page.goto(`${BASE}/portal`);
      await page.getByRole("button", { name: "Open menu" }).click();
      const nav = await page.locator("#portal-drawer").innerText();
      for (const hidden of ["Audit log", "Company settings", "Portfolio", "Inquiries"]) assert.ok(!nav.includes(hidden), `${label} sees ${hidden}`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-mobile-menu.png` });
    });
    await step(`${label} signs out and loses access`, async () => {
      await page.locator("#portal-drawer").getByRole("button", { name: "Sign out" }).click();
      await page.waitForURL(/\/login/);
      await page.goto(`${BASE}/portal`);
      assert.match(page.url(), /\/login/);
    });
  }
  return results;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
try {
  const results = await run(browser);
  console.log(results.join("\n"));
  console.log(`\n${results.length} browser checks passed`);
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
