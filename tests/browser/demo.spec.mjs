import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function ready(page) {
  await expect(page.locator(".ck-widget [role=status]")).toContainText("Challenge ready");
}
async function mathAnswer(page) {
  const question = await page.locator(".ck-controls > p").first().textContent();
  const [, a, op, b] = question.match(/^(\d+) ([+*-]) (\d+) =/);
  return String(op === "+" ? Number(a) + Number(b) : op === "-" ? Number(a) - Number(b) : Number(a) * Number(b));
}

test("keyboard alternative, successful action, and refresh", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByLabel("Your message").fill("Hello from the browser");
  const alternative = page.getByRole("button", { name: "Use a text-based question" });
  await alternative.focus();
  await page.keyboard.press("Enter");
  await ready(page);
  await expect(page.getByLabel("Answer to the question")).toBeFocused();
  await page.keyboard.type(await mathAnswer(page));
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator("#result")).toContainText("Message accepted");
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await page.getByRole("button", { name: "New challenge" }).click();
  await ready(page);
  await expect(page.getByLabel("Answer to the question")).toBeFocused();
});

test("wrong answer gets an actionable error and a new challenge", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Use a text-based question" }).click();
  await ready(page);
  await page.getByLabel("Your message").fill("Try again");
  await page.getByLabel("Answer to the question").fill("999999");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator("#result")).toContainText("Verification failed");
  await page.getByRole("button", { name: "New challenge" }).click();
  await ready(page);
});

test("all controls render, work by keyboard, and pass automated accessibility checks", async ({ page }) => {
  await page.goto("/");
  for (const type of ["text", "math", "slider", "rotate", "image-select", "odd-one-out", "drag-drop"]) {
    await page.getByLabel("Challenge", { exact: true }).selectOption(type);
    await ready(page);
    if (["slider", "rotate"].includes(type)) {
      const slider = page.getByRole("slider");
      await slider.focus();
      const initial = Number(await slider.inputValue());
      await page.keyboard.press("ArrowRight");
      await expect(slider).toHaveValue(String(initial + 1));
    } else if (["image-select", "odd-one-out"].includes(type)) {
      const input = page.locator(".ck-tile input").first();
      await input.focus();
      await page.keyboard.press("Space");
      await expect(input).toBeChecked();
    } else if (type === "drag-drop") {
      const select = page.locator(".ck-placements select").first();
      await select.focus();
      await page.keyboard.press("ArrowDown");
      await expect(select).toHaveValue("0");
    }
    const report = await new AxeBuilder({ page }).analyze();
    expect(report.violations, JSON.stringify(report.violations, null, 2)).toEqual([]);
  }
});

test("expiry and loading failure recover without losing the message", async ({ page }) => {
  let fail = false;
  await page.route("**/api/challenges", async route => {
    if (fail) return route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"offline"}' });
    const response = await route.fetch();
    const data = await response.json();
    data.expiresAt = Date.now() + 1000;
    await route.fulfill({ json: data });
  });
  await page.goto("/");
  await ready(page);
  await page.getByLabel("Your message").fill("Keep this message");
  await expect(page.locator(".ck-widget [role=status]")).toContainText("expired", { timeout: 5000 });
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  fail = true;
  await page.getByRole("button", { name: "New challenge" }).click();
  await expect(page.locator(".ck-widget [role=status]")).toContainText("Could not load");
  fail = false;
  await page.getByRole("button", { name: "New challenge" }).click();
  await ready(page);
  await expect(page.getByLabel("Your message")).toHaveValue("Keep this message");
});

test("mobile layout fits the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await ready(page);
  for (const type of ["text", "slider", "image-select", "drag-drop"]) {
    await page.getByLabel("Challenge", { exact: true }).selectOption(type);
    await ready(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  }
});
