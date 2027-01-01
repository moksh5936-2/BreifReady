import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto("http://localhost:3000/new", { waitUntil: "networkidle" }); await p.waitForTimeout(500);
await p.getByPlaceholder(/e.g. salon booking page/i).fill("Salon QA");
await p.getByPlaceholder(/paste the incomplete client request here/i).fill('Build a simple booking page for my salon. Show our services and prices. I\'ll send the photos. We need it live ASAP. Maybe take deposits later.');
await p.getByRole("button", { name: /continue/i }).click();
await p.getByRole("button", { name: /create workspace/i }).click();
await p.waitForURL(/workspace\//, { timeout: 15000 });
await p.getByRole("button", { name: /^Clarifications$/ }).click();
await p.waitForTimeout(300);
async function answer(text, ans) {
  const card = p.locator("div", { hasText: text }).filter({ has: p.getByPlaceholder(/type your answer/i) }).last();
  const input = p.getByPlaceholder(/type your answer/i).first();
  // find input in card
  const inp = card.getByPlaceholder(/type your answer/i).last();
  await inp.fill(ans);
  await card.getByRole("button", { name: /^answer$/i }).last().click();
  await p.waitForTimeout(500);
}
await answer("Should appointments be confirmed automatically", "Staff approval only.");
console.log("AFTER Q1:\n", (await p.locator("body").innerText()).match(/Prioritised questions[\s\S]{0,500}/)?.[0]);
await answer("What is the target delivery date", "15 February 2027, fixed.");
const body = await p.locator("body").innerText();
console.log("AFTER Q2 READINESS:\n", body.match(/Project readiness[\s\S]{0,300}/)?.[0]);
console.log("CLARIF:\n", body.match(/Clarifications[\s\S]{0,1000}/)?.[0]);
await b.close();
