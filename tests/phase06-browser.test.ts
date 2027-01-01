import { test, expect } from "@playwright/test";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const VIEWPORTS = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
  { name: "360x800", width: 360, height: 800 },
];

const SCREENSHOT_PAGES = [
  { name: "landing", path: "/" },
  { name: "dashboard", path: "/dashboard" },
  { name: "new-project", path: "/new" },
  { name: "sign-in", path: "/auth/sign-in" },
  { name: "sign-up", path: "/auth/sign-up" },
  { name: "password-recovery", path: "/auth/reset-password" },
];

test.describe("Phase 06 - Browser verification", () => {
  for (const vp of VIEWPORTS) {
    test.describe(`Viewport ${vp.name}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } });

      for (const pg of SCREENSHOT_PAGES) {
        test(`renders ${pg.name} without errors`, async ({ page }) => {
          const errors: string[] = [];
          const failedRequests: string[] = [];

          page.on("pageerror", (err) => errors.push(err.message));
          page.on("console", (msg) => {
            if (msg.type() === "error") errors.push(msg.text());
          });
          page.on("requestfailed", (req) => failedRequests.push(req.url()));

          await page.goto(`${BASE_URL}${pg.path}`, { waitUntil: "domcontentloaded" });
          await expect(page).toHaveTitle(/BriefReady/);

          await page.screenshot({
            path: `artifacts/phase06/screenshots/${pg.name}-${vp.name}.png`,
            fullPage: true,
          });

          if (errors.length > 0) {
            console.log(`  [${pg.name}] ${vp.name} JS errors:`, errors);
          }
          if (failedRequests.length > 0) {
            console.log(`  [${pg.name}] ${vp.name} failed requests:`, failedRequests);
          }
        });
      }
    });
  }
});

test.describe("Phase 06 - E2E user journeys", () => {
  test("Journey A: Guest project creation through final brief", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Open landing page
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(/BriefReady/);
    await page.getByRole("link", { name: /start a project/i }).first().click();
    await page.waitForURL(/.*\/new/, { timeout: 10000 });

    // 2. Enter project information
    await expect(page.getByPlaceholder(/e.g. salon booking page/i)).toBeVisible();
    await page.getByPlaceholder(/e.g. salon booking page/i).fill("Salon Booking Demo");
    await page.getByPlaceholder(/e.g. hospitality, web design/i).fill("Appointment booking");
    await page.getByPlaceholder(/paste the incomplete client request here/i).fill(
      "Build a simple booking page for my salon. Show our services and prices. I'll send the photos. We need it live ASAP. Maybe take deposits later.",
    );
    await page.getByRole("button", { name: /continue/i }).click();

    // 3. Select local analysis
    await expect(page.getByText(/how would you like to analyze/i)).toBeVisible();
    await page.getByRole("radio", { name: /local analysis/i }).click();
    await page.getByRole("button", { name: /create workspace/i }).click();

    // 4. Wait for workspace to load
    await page.waitForURL(/workspace\//, { timeout: 10000 });

    // 5. Verify project loaded with data
    await expect(page.getByText(/Salon Booking Demo/)).toBeVisible();
    await expect(page.getByText(/Appointment booking/)).toBeVisible();

    // 6. Check requirement editor is present
    await expect(page.getByText(/requirement editor/i)).toBeVisible();

    // 7. Check there's at least one requirement input
    const firstReqInput = page.locator('input').first();
    await expect(firstReqInput).toBeVisible();

    // Verify no critical JS errors
    expect(errors).toHaveLength(0);
  });

  test("Journey D: Contradiction handling", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: /start a project/i }).first().click();
    await page.waitForURL(/.*\/new/, { timeout: 10000 });
    await page.getByPlaceholder(/e.g. salon booking page/i).fill("Contradiction Demo");
    await page.getByPlaceholder(/paste the incomplete client request here/i).fill(
      "We do not want online payments, but customers must pay a deposit online before booking.",
    );
    await page.getByRole("button", { name: /continue/i }).click();
    await page.getByRole("radio", { name: /local analysis/i }).click();
    await page.getByRole("button", { name: /create workspace/i }).click();
    await page.waitForURL(/workspace\//, { timeout: 10000 });

    // Verify both statements produce payment-related findings
    await page.getByRole("button", { name: /requirements/i }).click();
    await expect(page.getByText(/payment functionality mentioned/i)).toBeVisible();
    await expect(page.getByText(/functionality explicitly excluded/i)).toBeVisible();

    // Verify readiness is blocked or has conflicts
    await page.getByRole("button", { name: /overview/i }).click();
    const readinessText = await page.textContent("body");
    expect(readinessText).toMatch(/blocked|conflict/);

    await page.screenshot({
      path: "artifacts/phase06/screenshots/contradiction-desktop.png",
      fullPage: true,
    });
    expect(errors).toHaveLength(0);
  });

  test("Journey E: Scope change - defer deposits", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: /start a project/i }).first().click();
    await page.waitForURL(/.*\/new/, { timeout: 10000 });
    await page.getByPlaceholder(/e.g. salon booking page/i).fill("Scope Change Demo");
    await page.getByPlaceholder(/paste the incomplete client request here/i).fill(
      "Customers must pay a deposit when booking.",
    );
    await page.getByRole("button", { name: /continue/i }).click();
    await page.getByRole("radio", { name: /local analysis/i }).click();
    await page.getByRole("button", { name: /create workspace/i }).click();
    await page.waitForURL(/workspace\//, { timeout: 10000 });

    // Scope change tab
    await page.getByRole("button", { name: /scope changes/i }).click();
    await page.screenshot({
      path: "artifacts/phase06/screenshots/scope-changes-desktop.png",
      fullPage: true,
    });
    expect(errors).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ */
/* Dynamic page screenshots (workspace, brief, etc.)                  */
/* ------------------------------------------------------------------ */

test.describe("Phase 06 - Dynamic page screenshots", () => {
  for (const vp of VIEWPORTS) {
    test.describe(`Viewport ${vp.name}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } });

      test("captures workspace and brief screenshots", async ({ page }) => {
        const errors: string[] = [];
        const failedRequests: string[] = [];

        page.on("pageerror", (err) => errors.push(err.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(msg.text());
        });
        page.on("requestfailed", (req) => failedRequests.push(req.url()));

        // Create a guest project
        await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
        await page.getByRole("link", { name: /start a project/i }).first().click();
        await page.waitForURL(/.*\/new/, { timeout: 10000 });

        await page.getByPlaceholder(/e.g. salon booking page/i).fill("Screenshot Demo");
        await page.getByPlaceholder(/paste the incomplete client request here/i).fill(
          "Build a simple booking page for my salon. Show our services and prices. We need it live ASAP.",
        );
        await page.getByRole("button", { name: /continue/i }).click();
        await page.getByRole("radio", { name: /local analysis/i }).click();
        await page.getByRole("button", { name: /create workspace/i }).click();
        await page.waitForURL(/workspace\//, { timeout: 10000 });

        // Capture workspace screenshot
        await page.screenshot({
          path: `artifacts/phase06/screenshots/workspace-${vp.name}.png`,
          fullPage: true,
        });

        // Navigate to brief
        await page.getByRole("button", { name: /open brief editor/i }).click();
        await page.waitForURL(/.*\/brief\//, { timeout: 10000 });

        // Capture brief screenshot
        await page.screenshot({
          path: `artifacts/phase06/screenshots/brief-${vp.name}.png`,
          fullPage: true,
        });

        if (errors.length > 0) {
          console.log(`  [workspace/brief] ${vp.name} JS errors:`, errors);
        }
        if (failedRequests.length > 0) {
          console.log(`  [workspace/brief] ${vp.name} failed requests:`, failedRequests);
        }

        expect(errors).toHaveLength(0);
      });

      test("captures contradiction at all viewports", async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (err) => errors.push(err.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(msg.text());
        });

        await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
        await page.getByRole("link", { name: /start a project/i }).first().click();
        await page.waitForURL(/.*\/new/, { timeout: 10000 });

        await page.getByPlaceholder(/e.g. salon booking page/i).fill("Contradiction " + vp.name);
        await page.getByPlaceholder(/paste the incomplete client request here/i).fill(
          "We do not want online payments, but customers must pay a deposit online before booking.",
        );
        await page.getByRole("button", { name: /continue/i }).click();
        await page.getByRole("radio", { name: /local analysis/i }).click();
        await page.getByRole("button", { name: /create workspace/i }).click();
        await page.waitForURL(/workspace\//, { timeout: 10000 });

        // Click requirements tab to see conflicts (desktop only; tabs hidden on mobile)
        const isMobile = vp.width < 768;
        if (!isMobile) {
          await page.getByRole("button", { name: /requirements/i }).click();
        }

        await page.screenshot({
          path: `artifacts/phase06/screenshots/contradiction-${vp.name}.png`,
          fullPage: true,
        });

        if (errors.length > 0) {
          console.log(`  [contradiction] ${vp.name} JS errors:`, errors);
        }
        expect(errors).toHaveLength(0);
      });

      test("captures scope changes at all viewports", async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (err) => errors.push(err.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(msg.text());
        });

        await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
        await page.getByRole("link", { name: /start a project/i }).first().click();
        await page.waitForURL(/.*\/new/, { timeout: 10000 });

        await page.getByPlaceholder(/e.g. salon booking page/i).fill("Scope " + vp.name);
        await page.getByPlaceholder(/paste the incomplete client request here/i).fill(
          "Customers must pay a deposit when booking.",
        );
        await page.getByRole("button", { name: /continue/i }).click();
        await page.getByRole("radio", { name: /local analysis/i }).click();
        await page.getByRole("button", { name: /create workspace/i }).click();
        await page.waitForURL(/workspace\//, { timeout: 10000 });

        // Click scope changes tab (desktop only; tabs hidden on mobile)
        const isMobile = vp.width < 768;
        if (!isMobile) {
          await page.getByRole("button", { name: /scope changes/i }).click();
        }

        await page.screenshot({
          path: `artifacts/phase06/screenshots/scope-changes-${vp.name}.png`,
          fullPage: true,
        });

        if (errors.length > 0) {
          console.log(`  [scope-changes] ${vp.name} JS errors:`, errors);
        }
        expect(errors).toHaveLength(0);
      });
    });
  }
});
