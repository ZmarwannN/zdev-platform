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
    for (const p of ["/portal/audit", "/portal/settings", "/portal/content/portfolio", "/portal/inquiries", "/portal/team", "/portal/clients"])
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

  // ── Phase 3: temporary passwords, IDs, reset links, deactivation ──
  // Creates real accounts with the next ZDEV IDs (a local or staging database only).
  const stamp = Date.now();
  const devEmail = `e2e-member-${stamp}@example.test`;
  const PW1 = "e2e first passphrase 2026";
  const PW2 = "e2e second passphrase 2026";
  let tempPw = "";
  let empId = "";
  await step("owner adds a developer and gets a generated temporary password", async () => {
    await owner.goto(`${BASE}/portal/team/new`);
    await owner.fill("#email", devEmail);
    await owner.fill("#name", "E2E Member");
    await owner.fill("#skills", "TypeScript, Testing");
    await owner.getByRole("button", { name: "Generate" }).click();
    assert.match(await owner.inputValue("#tempPassword"), /^\w{4}(-\w{4}){3}$/);
    await owner.getByRole("button", { name: "Create account" }).click();
    tempPw = (await owner.getByTestId("credential-password").innerText()).trim();
    empId = (await owner.getByTestId("credential-id").innerText()).trim();
    assert.match(empId, /^ZDEV-EMP-\d{4}$/);
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-add-member.png`, fullPage: true });
  });
  const invitee = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await step("member signs in with it, must choose their own password, then lands in the portal", async () => {
    await invitee.goto(`${BASE}/login`);
    await invitee.fill("#identifier", empId);
    await invitee.fill("#password", tempPw);
    await Promise.all([invitee.waitForURL(/\/choose-password/), invitee.getByRole("button", { name: "Sign in" }).click()]);
    assert.equal((await invitee.getByTestId("choose-public-id").innerText()).trim(), empId);
    // The portal stays closed until they do.
    await invitee.goto(`${BASE}/portal/projects`);
    await invitee.waitForURL(/\/choose-password/);
    if (SHOTS) await invitee.screenshot({ path: `${SHOTS}/choose-password.png`, fullPage: true });
    await invitee.fill("#password", PW1);
    await invitee.fill("#confirm", PW1);
    await Promise.all([invitee.waitForURL(/\/portal/), invitee.getByRole("button", { name: "Save password and continue" }).click()]);
    assert.equal(await refused(invitee, "/portal/team"), true, "new developer can open Team");
  });
  await step("the temporary password no longer works", async () => {
    const other = await (await browser.newContext()).newPage();
    await other.goto(`${BASE}/login`);
    await other.fill("#identifier", empId);
    await other.fill("#password", tempPw);
    await other.getByRole("button", { name: "Sign in" }).click();
    await other.getByText("don't match an active account").waitFor();
  });
  let resetLink = "";
  await step("owner sees them on the Team page and creates a reset link", async () => {
    await owner.goto(`${BASE}/portal/team`);
    await owner.getByText(empId).waitFor();
    await owner.locator("tr", { hasText: empId }).getByRole("link").click();
    await owner.getByRole("button", { name: "Create password reset link" }).click();
    resetLink = (await owner.getByTestId("one-time-link").innerText()).trim();
    assert.match(resetLink, /\/reset-password\//);
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-person.png`, fullPage: true });
  });
  await step("reset link changes the password and signs out their sessions", async () => {
    const r = await (await browser.newContext()).newPage();
    await r.goto(resetLink);
    await r.fill("#password", PW2);
    await r.fill("#confirm", PW2);
    await Promise.all([r.waitForURL(/\/login\?reset=1/), r.getByRole("button", { name: "Save new password" }).click()]);
    // The cookie is still there, so the server-side session check redirects while streaming.
    await invitee.goto(`${BASE}/portal`);
    await invitee.waitForURL(/\/login/);
    await signIn(invitee, empId, PW2);
  });
  await step("owner deactivates them and they are signed out at once", async () => {
    await owner.getByText("Deactivate account").click();
    await owner.check("input[name=confirm]");
    await owner.getByRole("button", { name: "Deactivate", exact: true }).click();
    await owner.getByRole("button", { name: "Reactivate account" }).waitFor();
    // The cookie is still there, so the server-side session check redirects while streaming.
    await invitee.goto(`${BASE}/portal`);
    await invitee.waitForURL(/\/login/);
  });
  await step("owner adds a client with a new company and their own temporary password", async () => {
    await owner.goto(`${BASE}/portal/clients/new`);
    await owner.fill("#companyName", `E2E Company ${stamp}`);
    await owner.fill("#name", "E2E Client Contact");
    await owner.fill("#email", `e2e-client-${stamp}@example.test`);
    await owner.fill("#tempPassword", "E2E-Client-Temp-2026");
    await owner.getByRole("button", { name: "Create account" }).click();
    assert.match(await owner.getByTestId("credential-id").innerText(), /^ZDEV-CLI-\d{4}$/);
    assert.equal((await owner.getByTestId("credential-password").innerText()).trim(), "E2E-Client-Temp-2026");
    await owner.goto(`${BASE}/portal/clients`);
    await owner.getByText(`E2E Company ${stamp}`).waitFor();
  });
  await step("forgot-password gives the same answer for any email", async () => {
    const f = await (await browser.newContext()).newPage();
    for (const e of [devEmail, `nobody-${stamp}@example.test`]) {
      await f.goto(`${BASE}/forgot-password`);
      await f.fill("#email", e);
      await f.getByRole("button", { name: "Send reset link" }).click();
      await f.getByText("If an active account uses that email").waitFor();
    }
  });

  // ── Phase 4: projects, tasks, milestones, client portal ──
  // Uses E2E-DEV (developer) and E2E-CLI (client contact at "E2E Client Co").
  const projectName = `E2E Project ${stamp}`;
  let projectUrl = "";
  await step("owner creates a project for the client and gets a ZDEV-PRJ ID", async () => {
    await owner.goto(`${BASE}/portal/projects/new`);
    await owner.fill("#name", projectName);
    await owner.fill("#description", "Browser-test project.");
    await owner.selectOption("#organizationId", { label: "E2E Client Co" });
    await owner.fill("#budget", "5000");
    await Promise.all([owner.waitForURL(/\/portal\/projects\/[0-9a-f-]{36}\?created=1/), owner.getByRole("button", { name: "Create project" }).click()]);
    projectUrl = new URL(owner.url()).pathname;
    assert.match(await owner.locator("#main").innerText(), /ZDEV-PRJ-\d{4}/);
  });
  await step("owner adds the developer to the team", async () => {
    await owner.goto(`${BASE}${projectUrl}/settings`);
    await owner.selectOption("#userId", { label: "E2E Developer · Developer" });
    await owner.fill("#projectRole", "Frontend");
    await owner.getByRole("button", { name: "Add to team" }).click();
    await owner.getByText("added to the team").waitFor();
  });
  await step("owner adds a milestone that needs client approval and marks it ready", async () => {
    await owner.goto(`${BASE}${projectUrl}`);
    await owner.locator("summary", { hasText: "Add milestone" }).click();
    await owner.fill("#new-m-title", "Design sign-off");
    await owner.selectOption("#new-m-status", "AWAITING_APPROVAL");
    await owner.locator("details[open] input[name=requiresClientApproval]").check();
    await owner.getByRole("button", { name: "Add milestone" }).click();
    await owner.getByText("Milestone added").waitFor();
  });
  await step("owner posts a client update and an internal one", async () => {
    await owner.fill("#u-period", "Week 1");
    await owner.fill("#u-summary", "Kick-off done, designs under way.");
    await owner.getByRole("button", { name: "Post update" }).click();
    await owner.getByText("The client can see it").waitFor();
    await owner.reload();
    await owner.fill("#u-period", "Internal note");
    await owner.fill("#u-summary", "Budget looks tight, keep an eye on scope.");
    await owner.locator("input[name=visibleToClient]").uncheck();
    await owner.getByRole("button", { name: "Post update" }).click();
    await owner.getByText("Internal update posted").waitFor();
  });
  await step("owner creates a task for the developer", async () => {
    await owner.goto(`${BASE}${projectUrl}/tasks`);
    await owner.locator("summary", { hasText: "Add task" }).click();
    await owner.fill("#new-title", "Build the hero section");
    await owner.selectOption("#new-assigneeId", { label: "E2E Developer" });
    await Promise.all([owner.waitForURL(/\/tasks\/[0-9a-f-]{36}\?created=1/), owner.getByRole("button", { name: "Create task" }).click()]);
    await owner.goto(`${BASE}${projectUrl}/tasks`);
    await owner.getByText("Build the hero section").waitFor();
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/task-board.png`, fullPage: true });
  });
  const devPage = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await step("developer finds the task in My tasks and moves it to done", async () => {
    await signIn(devPage, "E2E-DEV", process.env.E2E_MEMBER_PASSWORD!);
    await devPage.goto(`${BASE}/portal/tasks`);
    await devPage.getByText("Build the hero section").click();
    await devPage.selectOption("#status", "DONE");
    await devPage.getByRole("button", { name: "Update status" }).click();
    await devPage.getByText("Status updated").waitFor();
    assert.equal(await refused(devPage, `${projectUrl}/settings`), true, "developer opened project settings");
    await devPage.goto(`${BASE}${projectUrl}`);
    assert.ok(!(await devPage.locator("#main").innerText()).includes("5,000"), "developer sees the budget figure");
  });
  const clientPage = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await step("client sees the project with client-safe details only", async () => {
    await signIn(clientPage, "E2E-CLI", process.env.E2E_MEMBER_PASSWORD!);
    await clientPage.getByText("waiting for your review").first().waitFor();
    await clientPage.getByText(projectName).click();
    await clientPage.getByText("Kick-off done").waitFor();
    const text = await clientPage.locator("#main").innerText();
    for (const hidden of ["Budget looks tight", "Build the hero section", "5,000", "Settings"]) assert.ok(!text.includes(hidden), `client sees ${hidden}`);
    assert.equal(await refused(clientPage, `${projectUrl}/tasks`), true, "client opened the task board");
    await clientPage.goto(`${BASE}${projectUrl}`);
  });
  await step("client approves the milestone and requests a change", async () => {
    const m = clientPage.locator("li", { hasText: "Design sign-off" });
    await m.getByLabel("Approve").check();
    await m.getByRole("button", { name: "Send decision" }).click();
    await m.getByText("Approved", { exact: true }).waitFor();
    await clientPage.fill("#cr-title", "Darker orange");
    await clientPage.fill("#cr-description", "Please try a slightly darker orange on buttons.");
    await clientPage.getByRole("button", { name: "Send request" }).click();
    await clientPage.getByText("Request sent").waitFor();
    if (SHOTS) await clientPage.screenshot({ path: `${SHOTS}/client-project.png`, fullPage: true });
  });
  await step("owner sees the approval and the change request, at 100% progress", async () => {
    await owner.goto(`${BASE}${projectUrl}`);
    const text = await owner.locator("#main").innerText();
    assert.match(text, /Approved/);
    assert.match(text, /Darker orange/);
    assert.match(text, /100%/);
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-project.png`, fullPage: true });
  });
  // ── Phase 5: files, notifications, invoices, reports ──
  await step("owner shares a file with the client; the client is notified and downloads it", async () => {
    await owner.goto(`${BASE}${projectUrl}`);
    await owner.setInputFiles("#upload-file", { name: "brief.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 e2e") });
    await owner.locator("input[name=visibility][value=CLIENT]").check();
    await owner.getByRole("button", { name: "Upload" }).click();
    await owner.getByText("Uploaded and shared with the client").waitFor();
    await clientPage.goto(`${BASE}/portal/notifications`);
    await clientPage.getByText("New file on").first().waitFor();
    await clientPage.goto(`${BASE}${projectUrl}`);
    const [dl] = await Promise.all([clientPage.waitForEvent("download"), clientPage.getByRole("link", { name: "brief.pdf" }).click()]);
    assert.equal(dl.suggestedFilename(), "brief.pdf");
  });
  await step("owner drafts and sends an invoice; it gets a ZDEV-INV number", async () => {
    await owner.goto(`${BASE}/portal/finance/invoices/new`);
    await owner.selectOption("#organizationId", { label: "E2E Client Co" });
    await owner.fill("#dueDate", "2027-01-31");
    await owner.fill("input[name=item_description]", "Design sprint");
    await owner.fill("input[name=item_quantity]", "2");
    await owner.fill("input[name=item_price]", "1500");
    await Promise.all([owner.waitForURL(/created=1/), owner.getByRole("button", { name: "Save draft" }).first().click()]);
    await owner.getByRole("button", { name: "Send to client" }).click();
    await owner.getByRole("button", { name: "Record payment" }).waitFor();
    await owner.getByText(/^ZDEV-INV-\d{4}$/).waitFor();
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/owner-invoice.png`, fullPage: true });
  });
  await step("client sees the invoice in their portal, but not finance or reports", async () => {
    await clientPage.goto(`${BASE}/portal/invoices`);
    await clientPage.getByText(/ZDEV-INV-\d{4}/).first().click();
    await clientPage.getByText("$3,000.00").first().waitFor();
    if (SHOTS) await clientPage.screenshot({ path: `${SHOTS}/client-invoice.png`, fullPage: true });
    for (const p of ["/portal/finance", "/portal/finance/invoices", "/portal/reports"]) assert.equal(await refused(clientPage, p), true, p);
  });
  await step("owner records a payment and the invoice shows as paid", async () => {
    await owner.getByRole("button", { name: "Record payment" }).click();
    await owner.getByText("Paid", { exact: true }).first().waitFor();
  });
  await step("owner opens reports and downloads a CSV", async () => {
    await owner.goto(`${BASE}/portal/reports`);
    await owner.getByText("Revenue, last 12 months").waitFor();
    const [dl] = await Promise.all([owner.waitForEvent("download"), owner.locator("a[href='/portal/reports/export?kind=projects']").click()]);
    assert.match(dl.suggestedFilename(), /^zdev-projects-.*\.csv$/);
    if (SHOTS) await owner.screenshot({ path: `${SHOTS}/reports.png`, fullPage: true });
  });
  await step("developer can't open finance, reports or the client's invoices", async () => {
    for (const p of ["/portal/finance", "/portal/reports", "/portal/invoices"]) assert.equal(await refused(devPage, p), true, p);
  });

  await devPage.context().close();
  await clientPage.context().close();

  for (const [label, id] of [["developer", "E2E-DEV"], ["client", "E2E-CLI"]] as const) {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await step(`${label} signs in and is refused owner pages`, async () => {
      await signIn(page, id, process.env.E2E_MEMBER_PASSWORD!);
      for (const p of ["/portal/audit", "/portal/settings", "/portal/content/portfolio", "/portal/content/founder", "/portal/inquiries", "/portal/team", "/portal/clients", "/portal/team/new"])
        assert.equal(await refused(page, p), true, `${label} ${p}`);
    });
    await step(`${label} navigation hides owner sections`, async () => {
      await page.goto(`${BASE}/portal`);
      await page.getByRole("button", { name: "Open menu" }).click();
      const nav = await page.locator("#portal-drawer").innerText();
      for (const hidden of ["Audit log", "Company settings", "Portfolio", "Inquiries", "Team", "Clients"]) assert.ok(!nav.includes(hidden), `${label} sees ${hidden}`);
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
