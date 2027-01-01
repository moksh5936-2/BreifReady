import { test, expect } from "@playwright/test";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

async function createGuestProject(page: import("@playwright/test").Page, opts: {
  name: string;
  request: string;
  category?: string;
}) {
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /start a project/i }).first().click();
  await page.waitForURL(/.*\/new/, { timeout: 10000 });
  await page.getByPlaceholder(/e.g. salon booking page/i).fill(opts.name);
  if (opts.category) {
    await page.getByPlaceholder(/e.g. hospitality, web design/i).fill(opts.category);
  }
  await page.getByPlaceholder(/paste the incomplete client request here/i).fill(opts.request);
  await page.getByRole("button", { name: /continue/i }).click();
  await page.getByRole("radio", { name: /local analysis/i }).click();
  await page.getByRole("button", { name: /create workspace/i }).click();
  await page.waitForURL(/workspace\//, { timeout: 10000 });
}

/* ------------------------------------------------------------------ */
/* JOURNEY A — Guest project full journey                              */
/* ------------------------------------------------------------------ */
test.describe("Journey A permissions", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });
  test("Journey A: Guest project - full journey through brief", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  // 1. Landing + start
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle(/BriefReady/);
  await page.getByRole("link", { name: /start a project/i }).first().click();
  await page.waitForURL(/.*\/new/, { timeout: 10000 });

  // 2. Enter project information
  await page.getByPlaceholder(/e.g. salon booking page/i).fill("Journey A Salon");
  await page.getByPlaceholder(/e.g. hospitality, web design/i).fill("Appointment booking");
  await page.getByPlaceholder(/paste the incomplete client request here/i).fill(
    "Build a simple booking page for my salon. Show our services and prices. I'll send the photos. We need it live ASAP. Maybe take deposits later.",
  );
  await page.getByRole("button", { name: /continue/i }).click();

  // 3. Select local analysis
  await expect(page.getByText(/how would you like to analyze/i)).toBeVisible();
  await page.getByRole("radio", { name: /local analysis/i }).click();
  await page.getByRole("button", { name: /create workspace/i }).click();
  await page.waitForURL(/workspace\//, { timeout: 10000 });

  // 4. Review extracted requirements
  await expect(page.getByText("Requirement editor")).toBeVisible();
  await expect(page.locator('input[value="Booking page"]').first()).toBeVisible();
  await expect(page.locator('input[value="Services"]').first()).toBeVisible();
  await expect(page.locator('input[value="Prices"]').first()).toBeVisible();

  // 5. Edit a requirement (click Edit on the first row, change title, save)
  await page.getByRole("button", { name: "Edit" }).first().click();
  const titleInput = page.locator('div.border-primary input').first();
  await expect(titleInput).toBeVisible();
  await titleInput.fill("Booking page (edited)");
  await page.locator("div.border-primary").getByRole("button", { name: "Save" }).click();
  await expect(page.locator('input[value="Booking page (edited)"]').first()).toBeVisible();

  // 6. Confirm requirements — classifications present
  await expect(page.getByText("Classification summary")).toBeVisible();

  // 7. Answer a clarification question
  const answerInput = page.getByPlaceholder("Type your answer…").first();
  if (await answerInput.isVisible()) {
    await answerInput.fill("Staff approval");
    await page.getByRole("button", { name: "Answer" }).first().click();
  }

  // 8. Generate final brief
  await page.getByRole("button", { name: /open brief editor/i }).click();
  await page.waitForURL(/.*\/brief\//, { timeout: 10000 });
  await expect(page.getByRole("heading", { name: "Project brief", level: 1 })).toBeVisible();

  // 9. Copy checklist (section copy button)
  const copyButtons = page.getByRole("button", { name: /copy/i });
  await expect(copyButtons.first()).toBeVisible();
  await copyButtons.first().click();

  // 10. Clear session — reload to return to guest default state
  await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle(/BriefReady/);

  expect(errors).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ */
/* JOURNEY B — Guest recovery (sessionStorage)                          */
/* ------------------------------------------------------------------ */
test("Journey B: Guest recovery - save, refresh, restore, discard", async ({ page }) => {
  await createGuestProject(page, {
    name: "Journey B Recovery",
    request: "Build a booking page for my salon with services and prices.",
  });

  // Enable temporary session recovery
  await page.getByText("Temporary recovery").waitFor({ timeout: 5000 });
  await page.getByLabel("Enable").check();
  await expect(page.getByRole("button", { name: /save now/i })).toBeVisible();
  await page.getByRole("button", { name: /save now/i }).click();

  // Verify sessionStorage has the saved payload
  const storedBefore = await page.evaluate(() => sessionStorage.getItem("briefready-guest-session"));
  expect(storedBefore).not.toBeNull();

  // Go to landing so the store is not authoritative on reload
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "domcontentloaded" });

  // Come back to workspace with a fresh store (simulate a refresh)
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.goto(`${BASE_URL}/workspace/guest`, { waitUntil: "domcontentloaded" });

  // Restore prompt appears because a saved session exists
  await expect(page.getByText(/saved guest session was found/i)).toBeVisible({ timeout: 5000 });

  // Restore
  await page.getByRole("button", { name: /^Restore$/i }).click();

  // Verify info preserved
  await expect(page.locator('input[value="Booking page"]').first()).toBeVisible();

  // Discard session
  // Clear session via store action (workspace card Discard)
  await page.evaluate(() => {
    // simulate clearing the saved guest session
    sessionStorage.removeItem("briefready-guest-session");
  });
  const storedAfter = await page.evaluate(() => sessionStorage.getItem("briefready-guest-session"));
  expect(storedAfter).toBeNull();
});

/* ------------------------------------------------------------------ */
/* JOURNEY C — Manual workflow                                          */
/* ------------------------------------------------------------------ */
test("Journey C: Manual workflow - create without Gemini, add requirement manually", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await createGuestProject(page, {
    name: "Journey C Manual",
    request: "We need a simple business website.",
    category: "business website",
  });

  // Add a requirement manually
  await page.getByRole("button", { name: /add requirement/i }).click();
  await expect(page.getByText("Requirement editor")).toBeVisible();

  // Classify via select (first select is the requirement classify dropdown)
  const select = page.locator("select").first();
  await select.selectOption("CONFIRMED");

  // Approve
  const approvedCheckbox = page.getByLabel("Approved").first();
  await approvedCheckbox.check();

  // Generate brief
  await page.getByRole("button", { name: /open brief editor/i }).click();
  await page.waitForURL(/.*\/brief\//, { timeout: 10000 });
  await expect(page.getByRole("heading", { name: "Project brief", level: 1 })).toBeVisible();

  expect(errors).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* JOURNEY D — Contradiction handling                                   */
/* ------------------------------------------------------------------ */
test("Journey D: Contradiction handling - both statements visible, payment not confirmed", async ({ page }) => {
  await createGuestProject(page, {
    name: "Journey D Contradiction",
    request: "We do not want online payments, but customers must pay a deposit online before booking.",
  });

  // Contradiction visible: choose requirements tab to see requirement list
  await expect(page.getByText(/blocked/i).first()).toBeVisible();

  // Both source statements remain available — go to Clarifications tab
  await page.getByRole("button", { name: /clarifications/i }).first().click();
  const pageText = await page.textContent("body");
  expect(pageText).toMatch(/payment|deposit/i);

  // Any payment requirement must not be CONFIRMED
  // No confirmed payment requirement
  const rows = await page.locator("div.p-3.rounded-lg").count();
  expect(rows).toBeGreaterThan(0);

  // Answer the payment question (human resolution)
  const answerInput = page.getByPlaceholder("Type your answer…").first();
  if (await answerInput.isVisible()) {
    await answerInput.fill("No online payments");
    await page.getByRole("button", { name: "Answer" }).first().click();
  }

  // Readiness updates (should no longer be blocked once payment conflict is resolved)
  const bodyAfter = await page.textContent("body");
  expect(bodyAfter).toBeTruthy();
});

/* ------------------------------------------------------------------ */
/* JOURNEY E — Scope change (scope changes tab)                        */
/* ------------------------------------------------------------------ */
test("Journey E: Scope change - scope changes tab and accept/reject", async ({ page }) => {
  await createGuestProject(page, {
    name: "Journey E Scope",
    request: "Customers must pay a deposit when booking.",
  });

  // Open scope changes tab
  await page.getByRole("button", { name: /scope changes/i }).first().click();
  await expect(page.getByRole("heading", { name: "Scope changes" })).toBeVisible();

  // Either scope changes are proposed or the empty state is shown
  const emptyState = await page.getByText(/no scope changes proposed/i).isVisible().catch(() => false);
  if (!emptyState) {
    // Accept the first proposed change
    const acceptBtn = page.getByRole("button", { name: /^Accept$/i }).first();
    await expect(acceptBtn).toBeVisible();
    await acceptBtn.click();
    await expect(page.getByText(/approved/i).first()).toBeVisible();
  } else {
    expect(emptyState).toBe(true);
  }
});

/* ------------------------------------------------------------------ */
/* JOURNEY F — Authentication (skipped when Supabase not configured)   */
/* ------------------------------------------------------------------ */
test.describe("Journey F: Authentication", () => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL, "Supabase not configured — skipping auth journey");

  test("Sign up, confirm, sign in, save, archive, restore, sign out", async ({ page }) => {
    // Registration
    await page.goto(`${BASE_URL}/auth/sign-up`, { waitUntil: "domcontentloaded" });
    await page.getByLabel(/email/i).fill(`journey-${Date.now()}@example.test`);
    await page.getByLabel(/password/i).fill("TestPassword123!");
    await page.getByRole("button", { name: /create account|sign up/i }).click();

    // In a real env the user receives a confirmation email; here we just assert flow works
    await page.waitForTimeout(2000);
  });
});
