import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4189 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
async function profile(username, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 820 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.goto(url);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Continue without password", { exact: true }).check();
  await page.getByText("Create my account").click();
  await page.getByText("Select all seven").click();
  await page.getByText("Save and open Today").click();
  await saved(page);
  return page;
}
const saved = (p) => p.locator("article[aria-busy=false]").waitFor();
async function route(page, path) {
  await saved(page);
  await page.goto(url + path);
  await page.locator("article section").first().waitFor();
}
async function backup(page) {
  const event = page.waitForEvent("download");
  await page.getByText("Export JSON backup").click();
  return JSON.parse(await readFile(await (await event).path(), "utf8"));
}
try {
  const a = await profile("source", 1200);
  const input = a.getByRole("textbox", { name: "Add a task", exact: true });
  await input.fill("Read chapter 4");
  await input.press("Enter");
  await a.getByRole("checkbox", { name: "Wake up on time" }).click();
  await route(a, "reflection");
  await a.getByLabel("Biggest achievement").fill("Reviewed notes");
  await a.getByText("More details", { exact: true }).click();
  await a.getByLabel("Additional focus time (h)").fill("1");
  await route(a, "settings");
  const original = await backup(a);
  assert.equal(original.sessions.length, 1);
  assert.equal(original.tasks.length, 1);
  const b = await profile("destination", 360);
  await route(b, "settings");
  const upload = b.locator("input[type=file]");
  const file = (data) => ({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  const before = await backup(b);
  await upload.setInputFiles(file({ version: 99 }));
  assert.deepEqual(await backup(b), before);
  await upload.setInputFiles(file(original));
  await b.getByLabel("Display name").evaluate((el) => el.value);
  await b.waitForFunction(
    () =>
      document.querySelector("article input:not([type=file])")?.value ===
      "source",
  );
  await saved(b);
  await b.reload();
  await saved(b);
  assert.deepEqual(await backup(b), original);
  await b
    .getByText("@destination", { exact: true })
    .first()
    .waitFor({ state: "attached" });
  console.log(
    "Cross-profile JSON equality, invalid import and account isolation passed",
  );
  for (const name of [
    "",
    "tomorrow",
    "upcoming",
    "habits",
    "study",
    "calendar",
    "analytics",
    "reflection",
    "goals",
    "settings",
  ]) {
    await route(b, name);
    await b.evaluate(() => {
      const els = [
        ...document.querySelectorAll("body,body *:not(svg):not(svg *)"),
      ];
      const sizes = els.map((el) => parseFloat(getComputedStyle(el).fontSize));
      els.forEach((el, i) => (el.style.fontSize = sizes[i] * 2 + "px"));
    });
    await b.waitForTimeout(200);
    const width = await b.evaluate(() => document.documentElement.scrollWidth);
    if (width > 360)
      errors.push([
        name,
        width,
        await b.evaluate(() =>
          [...document.querySelectorAll("body *")]
            .filter((e) => e.getBoundingClientRect().right > 361)
            .slice(0, 5)
            .map((e) => e.tagName + "." + e.className),
        ),
      ]);
  }
  assert.deepEqual(errors, []);
  console.log("200% text page-width checks passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
