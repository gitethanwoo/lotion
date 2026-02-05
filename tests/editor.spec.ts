import { test, expect } from "@playwright/test";

test.describe("markdown playground", () => {
  test("renders sample markdown with headings and task list", async ({ page }) => {
    await page.goto("/editor");

    const surface = page.getByTestId("editor-surface");
    await expect(surface.locator("h1")).toHaveText("GPS & Location Tracking");
    await expect(surface.locator("h2").first()).toHaveText("Objective");

    const taskCheckboxes = surface.locator(
      "ul[data-type='taskList'] input[type='checkbox']"
    );
    await expect(taskCheckboxes).toHaveCount(2);
    await expect(taskCheckboxes.nth(0)).toBeChecked();
    await expect(taskCheckboxes.nth(1)).not.toBeChecked();
  });

  test("re-renders when markdown input changes", async ({ page }) => {
    await page.goto("/editor");

    await page.getByTestId("markdown-input").fill(`# New Title

- [x] Done
- [ ] Pending

## Subheading`);
    await page.getByTestId("render-markdown").click();

    const surface = page.getByTestId("editor-surface");
    await expect(surface.locator("h1")).toHaveText("New Title");
    await expect(surface.locator("h2")).toHaveText("Subheading");

    const taskCheckboxes = surface.locator(
      "ul[data-type='taskList'] input[type='checkbox']"
    );
    await expect(taskCheckboxes).toHaveCount(2);
  });
});
