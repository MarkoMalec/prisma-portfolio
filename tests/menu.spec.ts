import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Desktop menu responds to the keyboard and restores the current page", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const open = page.getByRole("button", { name: "Open menu" });
  const menu = page.getByRole("dialog", { name: "Main menu" });
  await open.click();
  await expect(menu.getByRole("button", { name: "Close menu" })).toBeFocused();
  await expect(menu.locator("canvas")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(menu.getByRole("link", { name: "Overview" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.locator("#work h2")).toBeInViewport();
  await open.click();
  await expect(menu.getByRole("link", { name: "Work" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await expect(page.locator("#work h2")).toBeInViewport();
  await expect(page.locator(".menu-art")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("The reduced motion menu stays accessible at phone and tablet sizes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog");
  await expect(menu.locator("canvas")).toBeHidden();
  await expect(menu.locator(".menu-optics")).toHaveCSS(
    "background-image",
    /menu-dark.webp/,
  );
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [667, 375],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(menu.getByRole("link", { name: "Overview" })).toBeInViewport({
      ratio: 1,
    });
    await expect(
      menu.getByRole("link", { name: "info@markomalec.com" }),
    ).toBeInViewport({ ratio: 1 });
  }
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await menu.getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator("#contact h2")).toBeInViewport();
});
