import { chromium } from "playwright-core";
// Uses a locally installed Chrome; set CHROME_PATH if yours lives elsewhere.
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: Number(process.argv[2] || 1) });
const out = process.argv[3] || "out";
for (const s of ["kalesa-1","kalesa-2","kalesa-3","natwin-1","natwin-2","natwin-3"]) {
  await p.goto("http://localhost:8811/mock.html?s=" + s, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${s}.${process.argv[4] || "png"}`, ...(process.argv[4] === "jpeg" ? { type: "jpeg", quality: 90 } : {}) });
}
await b.close();
