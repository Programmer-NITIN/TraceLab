import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ROUTES_TO_AUDIT = [
  "/",
  "/labs/sorting",
  "/labs/searching",
  "/labs/pathfinding",
  "/labs/recursion-dp",
  "/labs/trees",
  "/labs/cache",
  "/compare",
  "/challenges",
  "/assignments",
  "/progress",
];

test.describe("WCAG 2.1 AA Automated Accessibility Audit", () => {
  for (const route of ROUTES_TO_AUDIT) {
    test(`zero WCAG 2.1 AA axe violations (any severity) on ${route}`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();

      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    });
  }

  test("zero axe violations during Stage 1 Hypothesis Shield, active Cache Matrix, and Mentor Dialog", async ({
    page,
  }) => {
    await page.goto("/labs/cache");
    await expect(page.getByText(/Hypothesis Shield Active/i)).toBeVisible();
    const predictAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(predictAxe.violations, JSON.stringify(predictAxe.violations, null, 2)).toEqual([]);

    await page.getByRole("tab", { name: /Experiment/i }).click();
    await page.getByRole("button", { name: /End: jump to final step/i }).click();
    const midRunAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(midRunAxe.violations, JSON.stringify(midRunAxe.violations, null, 2)).toEqual([]);

    await page.getByRole("button", { name: /^Ask CS Mentor$/i }).click();
    await expect(page.getByRole("dialog", { name: /CS Lab Mentor/i })).toBeVisible();
    const modalAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(modalAxe.violations, JSON.stringify(modalAxe.violations, null, 2)).toEqual([]);
  });
});
