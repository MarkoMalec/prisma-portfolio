import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const colorScheme of ["dark", "light"] as const) {
  test(
    "Navigation, forms and accessibility in " + colorScheme,
    async ({ page }) => {
      const mobile = colorScheme === "light";
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize(
        mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      );
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto("/");
      await expect(page.locator(".incident button")).toBeHidden();
      // Dark is the default whatever the system prefers.
      await expect(page.locator("html")).toHaveClass(/dark/);
      const sound = page.locator(".sound");
      await sound.click();
      await expect(sound).toHaveAttribute("aria-pressed", "true");
      await sound.click();
      await page.locator(".theme").click();
      await page.reload();
      await expect(page.locator("html")).toHaveClass(/light/);
      await page.locator(".theme").click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      if (mobile) {
        await page.getByRole("button", { name: "Open menu" }).click();
        await page
          .getByRole("dialog")
          .getByRole("link", { name: "Work" })
          .click();
      } else await page.locator(".actions .solid").click();
      await expect(page).toHaveURL(/#work$/);
      await expect(page.locator("#work h2")).toBeInViewport();
      await expect(page.locator(".sloth-brand img")).toHaveAttribute(
        "src",
        "/work/sloth-mark.svg",
      );
      await expect(page.locator(".smartsite .stage img")).toHaveAttribute(
        "src",
        "/work/smartsite.webp",
      );
      for (const project of await page.locator(".item button").all()) {
        await project.click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await expect(page.getByRole("dialog").locator("img")).toHaveJSProperty(
          "complete",
          true,
        );
        expect(
          await page
            .getByRole("dialog")
            .locator("img")
            .evaluate((el) => (el as HTMLImageElement).naturalWidth),
        ).toBeGreaterThan(0);
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
      }
      const service = page.locator("[data-slot=accordion-trigger]").nth(3);
      await service.click();
      await expect(service).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator(".lr-canvas")).toBeVisible();
      await page.locator(".optical-study").scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.screenshot({ path: test.info().outputPath("expertise.png") });
      await page.locator(".talk").click();
      await page.locator("form button").click();
      await expect(page.locator("input[name=name]")).toBeFocused();
      await page.locator("input[name=name]").fill("Test User");
      await page.locator("input[name=email]").fill("user@example.test");
      await page
        .locator("textarea")
        .fill("Test message with no external delivery.");
      // Only test live submission with a disabled provider on a local server.
      {
        await page.locator("form button").click();
        await expect(page.locator("form output")).toContainText("offline");
        await expect(page.locator("textarea")).not.toBeEmpty();
      }
      await page.getByRole("link", { name: "Back to top" }).click();
      await expect(page.locator("h1")).toBeInViewport();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(errors).toEqual([]);
      expect(
        results.violations.map((v) => [
          v.id,
          v.nodes.map((n) => [n.target, n.failureSummary]),
        ]),
      ).toEqual([]);
    },
  );
}
test("Malformed input never enters the delivery path", async ({ request }) => {
  const response = await request.post("/api/contact", {
    data: { name: "Tester", email: "invalid", project: "Project description" },
  });
  expect(response.status()).toBe(400);
});
test("Motion, WebGL and the complete scroll path", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForFunction(
    () => document.querySelector("canvas")!.width > 300,
  );
  const replay = page.getByRole("button", { name: "Replay light animation" });
  await expect(replay).toBeVisible();
  await expect(replay).toBeEnabled({ timeout: 10000 });
  await replay.click();
  await expect(replay).toBeDisabled();
  await expect(replay).toBeEnabled({ timeout: 10000 });
  for (const id of ["approach", "work", "expertise", "about", "contact"]) {
    const section = page.locator("#" + id);
    await section.evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(section).toBeInViewport();
    if (id === "expertise" || id === "about") {
      await section.locator("canvas").waitFor();
      await page.waitForTimeout(650);
    }
    await page.screenshot({ path: test.info().outputPath(id + ".png") });
  }
  // The hero, two material studies and closing convergence stay on the page.
  // The navigation renderer is mounted only while its dialog is open.
  await expect(page.locator("canvas")).toHaveCount(4);
  for (const selector of [
    ".beam",
    ".lr-canvas",
    ".glass-canvas",
    ".closing-line canvas",
  ]) {
    const canvas = page.locator(selector);
    await expect
      .poll(() => canvas.evaluate((el) => (el as HTMLCanvasElement).width))
      .toBeGreaterThan(300);
    await expect(canvas).not.toHaveAttribute("data-media-error");
  }
  expect(errors).toEqual([]);
});
test("Readable without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (kind: string, ...args: unknown[]) {
        return kind.includes("webgl")
          ? null
          : Reflect.apply(get, this, [kind, ...args]);
      },
    });
  });
  await page.goto("/");
  await expect(page.locator("h1")).toBeInViewport();
  await expect(page.locator(".backdrop")).toBeVisible();
  await expect(page.locator(".incident button")).toBeHidden();
  await page
    .locator("#expertise")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator(".lr-canvas")).toHaveCSS(
    "background-image",
    /gradient/,
  );
  await page
    .locator("#about")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator(".glass-canvas")).toBeAttached();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.locator(".menu-optics")).toHaveCSS(
    "background-image",
    /menu-(dark|light).webp/,
  );
  await page.getByRole("dialog").getByRole("link", { name: "Work" }).click();
  await expect(page).toHaveURL(/#work$/);
});

test("A slow prism decode never exposes the finished spectrum before the intro", async ({
  page,
}) => {
  await page.emulateMedia({
    reducedMotion: "no-preference",
    colorScheme: "dark",
  });
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      if (this.src.endsWith("/images/prism-dark.webp")) {
        document.documentElement.dataset.waiting = "true";
        await new Promise<void>((resolve) =>
          window.addEventListener("release-prism", () => resolve(), {
            once: true,
          }),
        );
      }
      return decode.call(this);
    };
  });
  await page.goto("/");
  const plate = page.locator(".backdrop");
  await expect(page.locator("html")).toHaveAttribute("data-waiting", "true");
  // Deliberately exceed the old CSS delay, while the actual texture is unavailable.
  await page.waitForTimeout(1700);
  await expect(plate).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("release-prism")));
  const replay = page.locator(".incident button");
  await expect(replay).toBeDisabled();
  await expect(plate).toBeHidden();
  await expect(replay).toBeEnabled({ timeout: 10000 });
  await expect(plate).toBeVisible();
});

test("The prism stays proportional and the replay stays accessible on resize", async ({
  page,
}) => {
  await page.goto("/");
  const replay = page.locator(".incident button");
  await expect(replay).toBeVisible();
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1280, 640],
    [1024, 840],
    [768, 1024],
    [742, 760],
    [680, 560],
    [540, 615],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await replay.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    const frame = await page.locator(".beam").boundingBox();
    expect(frame!.width / frame!.height).toBeCloseTo(1.5, 3);
    expect(frame!.x + frame!.width * 0.255).toBeGreaterThan(0);
    expect(frame!.x + frame!.width * 0.689).toBeLessThan(width);
    expect(
      await replay.evaluate((button) => {
        const r = button.getBoundingClientRect();
        return button.contains(
          document.elementFromPoint(r.left + 16, r.top + r.height / 2),
        );
      }),
    ).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(replay).toBeHidden();
  await expect(page.locator(".backdrop")).toBeVisible();
});
