import config from "../vercel.json" with { type: "json" };
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: {
    headers: Object.fromEntries(
      config.headers
        .find((h) => h.source === "/(.*)")
        .headers.map((h) => [h.key, h.value]),
    ),
    host: "127.0.0.1",
    port: 4188,
  },
});
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ timezoneId: "Asia/Kolkata" });
  const page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  const saved = () => page.locator('article[aria-busy="false"]').waitFor();
  const data = async () => {
    await saved();
    return page.evaluate(async () => {
      const { user, key } = JSON.parse(sessionStorage.getItem("ddc:session:1"));
      const name = "ddc:account:1:" + user;
      const record = await new Promise((resolve, reject) => {
        const request = indexedDB.open("ddc");
        request.onsuccess = () => {
          const conn = request.result;
          const read = conn
            .transaction("workspaces")
            .objectStore("workspaces")
            .get(user);
          read.onsuccess = () => {
            resolve(read.result);
            conn.close();
          };
          read.onerror = () => reject(read.error);
        };
      });
      if (record.mode === "open") return record.workspace;
      const { nonce, data } = record;
      const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      const aes = await crypto.subtle.importKey(
        "raw",
        bytes(key),
        "AES-GCM",
        false,
        ["decrypt"],
      );
      const plain = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: nonce,
          additionalData: new TextEncoder().encode(name),
        },
        aes,
        data,
      );
      return JSON.parse(new TextDecoder().decode(plain));
    });
  };
  const click = (t) => page.getByText(t, { exact: true }).first().click();
  const quick = async (label, title) => {
    const f = page.getByRole("textbox", { name: label, exact: true });
    await f.fill(title);
    await f.press("Enter");
  };
  const check = (name) =>
    page.getByRole("checkbox", { name, exact: true }).click();
  const go = async (route) => {
    if (await page.locator("article").count()) await saved();
    await page.goto(url + route);
    await page.locator("article section").first().waitFor();
  };
  async function expectTheme(dark) {
    await page.waitForFunction((dark) => {
      const card = document.querySelector("section");
      return (
        card &&
        getComputedStyle(document.body).backgroundColor ===
          (dark ? "rgb(20, 20, 19)" : "rgb(246, 245, 241)") &&
        getComputedStyle(card).backgroundColor ===
          (dark ? "rgb(28, 28, 26)" : "rgb(255, 255, 255)")
      );
    }, dark);
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(url + "about");
  await page.locator("figure img").evaluate((img) => img.decode());
  await page.getByText("Create a local account").click();
  await page.getByText("Create your account").waitFor();
  await page.goto(url);
  await expectTheme(true);
  const privacy = page.getByRole("button", { name: "Privacy & terms" });
  await privacy.click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => document.activeElement.textContent === "Privacy & terms",
  );
  await page.emulateMedia({ colorScheme: "light" });
  await expectTheme(false);
  await page.evaluate(() => {
    for (const key of ["ddc-v3", "ddc2", "discipline-v1", "unrelated"])
      localStorage.setItem(key, "{}");
  });
  await page.goto(url + "?reset=1");
  await click("Delete old data");
  await page.getByLabel("Dismiss notice").click();
  assert.equal(await page.getByRole("status").count(), 0);
  await page.evaluate(() => localStorage.setItem("ddc-v3", "{}"));
  await page.reload();
  await click("Delete old data");
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [
    "unrelated",
  ]);
  const password = "sample password 123";
  const credentials = async (name, register = false) => {
    await page.getByLabel("Username").fill(name);
    await page.getByLabel("Password", { exact: true }).fill(password);
    if (register) await page.getByLabel("Confirm password").fill(password);
  };
  await page.screenshot({ path: "/tmp/newuser.png", fullPage: true });
  await page.getByRole("status").waitFor();
  await page.getByLabel("Username").fill("x!");
  assert.equal(await page.getByRole("status").count(), 0);
  await page.getByText(/Use 3–32/).waitFor();
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByText("Use at least 10 characters.").waitFor();
  await page.getByLabel("Confirm password").fill("wrong");
  await page.getByText("Passwords do not match.").waitFor();
  await click("Create my account");
  await credentials("tester", true);
  await click("Create my account");
  await page.getByText("Set up your workspace").waitFor();
  await page.reload();
  await page.getByText("Signed in as @tester").waitFor();
  await click("Sign out");
  await credentials("tester");
  await page.locator("form button.primary").click();
  await page.getByText("Set up your workspace").waitFor();
  const themePicker = page.getByRole("combobox", { name: "Theme" });
  await themePicker.selectOption("Dark");
  await expectTheme(true);
  assert.equal(
    await page.getByRole("combobox", { name: "Timezone" }).inputValue(),
    await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone),
  );
  await click("Select all seven");
  await click("Choose categories (0)");
  await click("Health");
  await click("Sign out");
  await credentials("tester");
  await page.locator("form button.primary").click();
  await page.getByText("Choose categories (1)").waitFor();
  await expectTheme(true);
  await click("Save and open Today");
  await page.getByText("No tasks yet").waitFor();
  assert.deepEqual((await data()).categories, ["Health"]);
  await go("");
  await expectTheme(true);
  await page.getByTitle("Toggle theme").click();
  await expectTheme(false);
  await saved();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.getByText("No tasks yet").waitFor();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = original;
      throw new DOMException("Test storage failure", "QuotaExceededError");
    };
  });
  await quick("Add a task", "Read");
  await page.getByText(/Changes not saved/).waitFor();
  assert.equal((await data()).tasks.length, 0);
  await click("Retry");
  assert.equal((await data()).tasks.length, 1);
  await check("Read");
  assert.equal((await data()).tasks[0].done, true);
  await check("Read");
  assert.equal((await data()).tasks[0].done, false);
  await page.locator(".tasks").getByText("Read").click();
  await page.getByLabel("Task name").fill("Write");
  await click("Add subtask");
  await page.locator("dialog input[required]").last().fill("Draft");
  await click("Save task");
  await check("Draft");
  await check("Wake up on time");
  await saved();
  await page.reload();
  await page.locator(".tasks").getByText("Write", { exact: true }).waitFor();
  assert.equal(
    (await data()).records[(await data()).last].rows[0].state,
    "Completed",
  );
  await page.locator(".tasks").getByText("Write").click();
  await click("Delete");
  assert.equal((await data()).tasks.length, 0);
  await go("tomorrow");
  await quick("Add a task", "Tomorrow task");
  assert.notEqual((await data()).tasks[0].date, (await data()).last);
  await page.getByLabel("Priority 1").fill("First");
  const block = async (from, to) => {
    await page.getByLabel("Activity").fill("Practice");
    await page.getByLabel("From", { exact: true }).fill(from);
    await page.getByLabel("To", { exact: true }).fill(to);
    await click("Add block");
  };
  await block("09:00", "10:00");
  await block("09:30", "11:00");
  assert.equal(Object.values((await data()).plans)[0].blocks.length, 1);
  await page.getByText(/Overlaps Practice/).waitFor();
  await page.getByTitle("Edit block").click();
  await page.getByLabel("To", { exact: true }).fill("10:30");
  await click("Save block");
  await saved();
  await page.reload();
  await page
    .getByText(/90 min/)
    .first()
    .waitFor();
  await go("habits");
  await quick("New habit", "Meditate");
  await click("New routine");
  await page.getByLabel("Task name").fill("Run");
  await click("Save routine");
  await go("study");
  await quick("Add project", "Math");
  await quick("Add section", "Numbers");
  await quick("Add step", "Algebra");
  assert.equal(await page.locator("article [placeholder]").count(), 0);
  await check("done");
  await click("Select task");
  await page.getByRole("dialog").getByText(/^Tomorrow task/).click();
  const focusTask = (await data()).tasks.find((x) => x.title === "Tomorrow task");
  await click("Start");
  await page.waitForTimeout(1150);
  await saved();
  await page.reload();
  await click("Pause");
  await click("Resume");
  await click("End session");
  assert.ok((await data()).sessions[0].seconds >= 1);
  assert.equal((await data()).sessions[0].link, focusTask.id);
  await go("calendar");
  await page.getByTitle("Next month").click();
  await page.getByTitle("Previous year").click();
  await go("goals");
  await quick("Add a goal", "Learn");
  await quick("Add milestone", "Step");
  await quick("Add a daily habit", "Read daily");
  await check("Read daily");
  await quick("Add a goal", "Grow");
  const grow = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Grow", exact: true }),
  });
  await grow.getByText("Link existing habits").click();
  await grow.getByRole("button", { name: "Link Read daily" }).click();
  await go("goals");
  const shared = (checked) =>
    page.getByRole("checkbox", { name: "Read daily", exact: true, checked });
  assert.equal(await shared(true).count(), 2);
  await go("habits");
  await check("Read daily");
  await go("goals");
  assert.equal(await shared(false).count(), 2);
  await go("reflection");
  await page.getByLabel("Biggest achievement").fill("Finished");
  assert.equal(
    Object.values((await data()).reflections)[0]["Biggest achievement"],
    "Finished",
  );
  await go("settings");
  await page.getByRole("combobox", { name: "Theme" }).selectOption("Dark");
  await saved();
  await page.reload();
  await expectTheme(true);
  const event = page.waitForEvent("download");
  await click("Export JSON backup");
  const file = await (await event).path();
  await page.getByLabel("Display name").fill("Test");
  await page.locator("input[type=file]").setInputFiles(file);

  await page.waitForFunction(
    () =>
      document.querySelector('article input:not([type="file"])')?.value ===
      "tester",
  );
  await page.setViewportSize({ width: 320, height: 780 });
  const nav = page.locator(".bottom");
  for (const [label, path] of [
    ["Plan", "upcoming"],
    ["Focus", "study"],
    ["Progress", "analytics"],
    ["Today", ""],
  ]) {
    await nav.getByText(label, { exact: true }).click();
    await page.waitForURL(url + path);
  }
  await nav.getByLabel("Add task").click();
  await page.getByLabel("Task name").waitFor();
  await page.keyboard.press("Escape");
  await nav.getByText("More").click();
  await page.getByRole("dialog").getByText("Calendar").click();
  await page.waitForURL(url + "calendar");
  await page.setViewportSize({ width: 360, height: 780 });
  for (const route of [
    "",
    "tomorrow",
    "upcoming",
    "habits",
    "study",
    "goals",
    "reflection",
    "calendar",
    "analytics",
    "settings",
  ]) {
    await go(route);
    for (const size of [320, 390, 430, 360]) {
      await page.setViewportSize({ width: size, height: 780 });
      const measure = () =>
        page.evaluate(() => document.documentElement.scrollWidth);
      const initial = await measure();
      await page.waitForTimeout(150);
      const width = await measure();
      if (initial > size || width > size)
        errors.push({ route, size, initial, width });
    }
    if (!route)
      await page.screenshot({ path: "/tmp/ddcm.png", fullPage: true });
  }
  await context.setOffline(true);
  await go("analytics");
  await go("");
  await page.locator(".tasks").getByText("Run", { exact: true }).waitFor();
  await context.setOffline(false);
  const old = await data();
  await page.clock.install({ time: new Date(old.last + "T18:29:55Z") });
  await saved();
  await page.reload();
  await saved();
  await page.clock.fastForward(7000);
  await page
    .locator(".tasks")
    .getByText("Tomorrow task", { exact: true })
    .waitFor();
  assert.equal((await data()).tasks.filter((t) => t.title === "Run").length, 2);
  assert.equal((await data()).records[old.last].rows[1].state, "Missed");
  await saved();
  await page.reload();
  await page
    .locator(".tasks")
    .getByText("Tomorrow task", { exact: true })
    .waitFor();
  assert.equal((await data()).tasks.filter((t) => t.title === "Run").length, 2);
  await go("study");
  await click("Start");
  await page.clock.fastForward(26 * 60000);
  await page.getByText("Start", { exact: true }).waitFor();
  assert.equal((await data()).sessions.at(-1).seconds, 1500);
  await go("settings");
  await click("Sign out");
  await page.getByText("Welcome back").waitFor();
  await expectTheme(true);
  await page.getByTitle("Toggle theme").click();
  await expectTheme(false);
  await click("Create account");
  await credentials("second", true);
  await click("Create my account");
  await page.getByLabel("Goal for today").fill("Prepare for quiz");
  await page.getByLabel("First task for today").fill("Read chapter");
  await page.getByLabel("Focus target (hours)").fill("2");
  await click("Save and open Today");
  await click("Start focus · 25 min");
  await page.getByText("Pause", { exact: true }).waitFor();
  const snapshot = await data();
  assert.equal(snapshot.timer.link, snapshot.tasks[0].id);
  assert.equal(snapshot.goals[0].links[0], snapshot.timer.link);
  assert.equal(snapshot.habits.length, 0);
  await page.clock.fastForward(26 * 60000);
  await page.getByText("Start", { exact: true }).waitFor();
  assert.equal((await data()).sessions[0].link, snapshot.timer.link);
  await go("reflection");
  await click("Move to tomorrow");
  assert.notEqual((await data()).tasks[0].date, snapshot.last);
  await go("settings");
  await click("Delete account");
  await page.getByLabel("Confirm your password").fill("wrong");
  await click("Permanently delete account");
  await page.getByText("Incorrect password.").waitFor();
  await page.getByLabel("Confirm your password").fill(password);
  await click("Permanently delete account");
  await page
    .locator("form button[type=submit],form button.primary")
    .first()
    .waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("ddc:account:1:second")),
    null,
  );
  await credentials("tester");
  await page.locator("form button.primary").click();
  await page
    .locator(".tasks")
    .getByText("Tomorrow task", { exact: true })
    .waitFor();
  assert.equal((await data()).settings.name, "tester");
  await go("settings");
  await click("Sign out");
  await click("Create account");
  await page.getByLabel("Username").fill("no-password");
  await page.getByLabel("Continue without password", { exact: true }).check();
  await click("Create my account");
  await click("Skip for now");
  await page.getByText("No tasks yet").waitFor();
  assert.equal((await data()).habits.length, 0);
  await go("settings");
  await click("Sign out");
  await page.getByLabel("Username").fill("no-password");
  await page.locator("form button.primary").click();
  await page.getByText("No tasks yet").waitFor();
  await go("settings");
  await click("Delete account");
  await page.getByLabel("Type your username to confirm").fill("no-password");
  await click("Permanently delete account");
  await page.getByText("Welcome back").waitFor();
  await click("Create account");
  await credentials("tester", true);
  await click("Create my account");
  await page
    .getByText("This username is already taken on this browser.")
    .waitFor();
  await page.getByLabel("Username").fill("shortcut");
  await click("Create my account");
  await click("Skip for now");
  await page.getByText("No tasks yet").waitFor();
  assert.equal((await data()).habits.length, 0);
  assert.equal((await data()).categories.length, 1);
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
