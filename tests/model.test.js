import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  advance,
  rows,
  clock,
  shift,
  score,
  streak,
  consistency,
  elapsed,
  finish,
} from "../src/services/model.js";
import { validate, readLegacy } from "../src/services/storage.js";
import { report } from "../src/services/analytics.js";
const d = "2026-12-25",
  tom = shift(d, 1);
function sample(n = 0) {
  const b = fresh();
  advance(b, d);
  b.records[d].tracked = true;
  rows(b, d)
    .slice(0, n)
    .forEach((h) => (h.state = "Completed"));
  return b;
}
test("local midnight and leap year", () => {
  assert.equal(clock("Asia/Kolkata", new Date("2026-12-25T18:30Z")).today, tom);
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
});
test("classification and preserved denominator", () => {
  for (const [n, label] of [
    "Requires Attention",
    "Needs Improvement",
    "Good",
    "Very Good",
    "Excellent",
  ].entries())
    assert.equal(score(sample(n + 3), d).label, label);
  const b = sample(5);
  advance(b, tom);
  rows(b, tom).pop();
  assert.equal(score(b, d).total, 7);
  assert.equal(score(b, tom).total, 6);
  assert.equal(rows(b, d)[6].state, "Missed");
  assert.equal(rows(b, tom)[0].state, "Pending");
});
test("reopen after multiple days, preserve saved tasks without generating recurring tasks", () => {
  const b = sample();
  const r = { date: d, enabled: true, repeat: "Daily", id: "r", subs: [] };
  b.routines.push(r);
  b.tasks.push({ date: tom, title: "Plan" });
  advance(b, d);
  advance(b, shift(d, 4));
  advance(b, shift(d, 4));
  assert.deepEqual(b.tasks, [{ date: tom, title: "Plan" }]);
  assert.deepEqual(b.routines, [r]);
});
test("current streak tolerates today only and respects threshold", () => {
  const b = sample(6);
  advance(b, tom);
  assert.equal(streak(b, tom).current, 1);
  b.settings.threshold = 90;
  assert.equal(streak(b, tom).current, 0);
  b.settings.threshold = 80;
  assert.deepEqual(streak(b, shift(d, 2)), { current: 0, longest: 1 });
});
test("unrecorded days excluded, explicit zero included", () => {
  const b = sample(7);
  advance(b, shift(d, 2));
  assert.equal(report(b, d, shift(d, 2), shift(d, 2)).average, 100);
  b.records[tom].tracked = true;
  assert.equal(report(b, d, shift(d, 2), shift(d, 2)).average, 50);
});
test("timestamp recovery caps countdown time", () => {
  const b = sample();
  b.timer = { start: 1000, elapsed: 2000, limit: 60000 };
  assert.equal(elapsed(b.timer, 3000), 4000);
  finish(b, 100000);
  assert.equal(b.sessions[0].seconds, 60);
  assert.equal(b.timer, null);
});
test("backup round trip and invalid data", () => {
  const b = sample();
  assert.deepEqual(validate(JSON.parse(JSON.stringify(b))), b);
  assert.throws(() => validate({ ...b, tasks: [null] }));
});
test("legacy storage kept, import once", () => {
  const map = new Map([
    ["ddc2", JSON.stringify({ tasks: [{ title: "Legacy", date: d }] })],
  ]);
  global.localStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
  assert.equal(readLegacy().tasks.length, 1);
  assert.equal(readLegacy().tasks.length, 1);
  assert.ok(map.has("ddc2"));
});

test("local accounts isolate records, reject a wrong password, and allow clean username reuse", async () => {
  const { createAccount, login, deleteAccount, signOut, save, resume } =
    await import("../src/services/accounts.js");
  const memory = () => {
    const m = new Map();
    return {
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, v),
      removeItem: (k) => m.delete(k),
    };
  };
  global.localStorage = memory();
  global.sessionStorage = memory();
  const secret = "long test password";
  const a = await createAccount("first", secret, fresh());
  a.settings.name = "Private name";
  await save(a);
  assert.equal(localStorage.getItem("ddc:account:1:first"), null);
  const { read } = await import("../src/services/workspaces.js");
  const record = await read("first");
  assert.equal(record.mode, "encrypted");
  assert.ok(!new TextDecoder().decode(record.data).includes("Private name"));
  assert.ok(!JSON.stringify(record).includes(secret));
  assert.equal((await resume()).settings.name, "Private name");
  signOut();
  assert.equal(await resume(), null);
  await assert.rejects(login("first", "bad"));
  await assert.rejects(createAccount("FIRST", secret, fresh()));
  await createAccount("second", secret, fresh());
  await assert.rejects(deleteAccount("bad"));
  await deleteAccount(secret);
  assert.equal(await resume(), null);
  assert.equal((await login("first", secret)).settings.name, "Private name");
  await deleteAccount(secret);
  await assert.rejects(login("first", secret));
  assert.equal(
    (await createAccount("first", secret, fresh())).settings.name,
    "",
  );
});

test("old encrypted account moves only after a validated unlock", async () => {
  const { login, signOut } = await import("../src/services/accounts.js");
  const { derive, newSalt, seal } = await import("../src/services/crypto.js");
  const { read } = await import("../src/services/workspaces.js");
  signOut();
  const user = "migrating",
    salt = newSalt(),
    secret = "test migration",
    key = await derive(secret, salt);
  const db = fresh();
  advance(db, clock(db.settings.zone).today);
  db.settings.name = "Keep this";
  const { nonce, data } = await seal({ user, salt, key }, db);
  const original = JSON.stringify({
    salt,
    nonce: Buffer.from(nonce).toString("base64"),
    data: Buffer.from(data).toString("base64"),
  });
  const name = "ddc:account:1:" + user;
  localStorage.setItem(name, original);
  await assert.rejects(login(user, "wrong"));
  assert.equal(localStorage.getItem(name), original);
  assert.equal((await login(user, secret)).settings.name, "Keep this");
  assert.equal(localStorage.getItem(name), null);
  assert.ok((await read(user)).revision);
  signOut();
  assert.equal((await login(user, secret)).settings.name, "Keep this");
});
test("large workspaces, queued writes, stale tabs and passwordless deletion", async () => {
  const { createAccount, resume, deleteAccount, save } =
    await import("../src/services/accounts.js");
  const { write, read } = await import("../src/services/workspaces.js");
  const db = await createAccount("large", null, fresh());
  db.reflections[db.last] = { note: "x".repeat(6 * 1024 * 1024) };
  const first = save(db);
  await Promise.all([
    first,
    save({ ...db, settings: { ...db.settings, name: "Last edit" } }),
  ]);
  const latest = await resume();
  assert.equal(latest.settings.name, "Last edit");
  assert.equal(latest.reflections[db.last].note.length, 6 * 1024 * 1024);
  await assert.rejects(
    write("large", "stale", { workspace: db }),
    /Another tab/,
  );
  assert.equal((await read("large")).workspace.settings.name, "Last edit");
  await assert.rejects(deleteAccount("wrong"));
  await deleteAccount("large");
  assert.equal(await read("large"), null);
});

test("rest days protect streaks and prevent midnight auto-miss", () => {
  const b = sample(7);
  const restDay = shift(d, 1);
  const dayAfter = shift(d, 2);
  advance(b, restDay);
  b.records[restDay].rest = true;
  advance(b, dayAfter);
  assert.equal(score(b, restDay).rest, true);
  assert.equal(rows(b, restDay)[0].state, "Pending");
  b.records[dayAfter].tracked = true;
  rows(b, dayAfter)
    .slice(0, 7)
    .forEach((h) => (h.state = "Completed"));
  assert.equal(streak(b, dayAfter).current, 2);
});

test("consistency counts threshold hits and excludes rest days", () => {
  const b = sample(7);
  const restDay = shift(d, 1);
  advance(b, restDay);
  b.records[restDay].rest = true;
  const c = consistency(b, restDay, 7);
  assert.equal(c.hit, 1);
  assert.equal(c.total, 6);
  assert.equal(c.restDays, 1);
});

test("validate accepts legacy workspaces missing useCase and blank optional targets", () => {
  const b = sample();
  delete b.settings.useCase;
  b.settings.wake = "";
  b.settings.study = "";
  b.settings.screen = "";
  b.settings.exercise = "";
  const validated = validate(JSON.parse(JSON.stringify(b)));
  assert.equal(validated.settings.useCase, "study");
  assert.equal(validated.settings.bed, "23:00");
});

test("protectAccount encrypts an unprotected workspace while preserving data", async () => {
  const { createAccount, protectAccount, login, signOut, deleteAccount } =
    await import("../src/services/accounts.js");
  const { read } = await import("../src/services/workspaces.js");
  const db = await createAccount("unprotected", null, fresh());
  db.tasks.push({
    id: "t-keep",
    date: db.last,
    title: "Keep me",
    priority: "High",
    category: "Other",
    minutes: 0,
    deadline: "",
    subs: [],
  });
  await protectAccount("unprotected", "strong-password-123", db);
  assert.equal((await read("unprotected")).mode, "encrypted");
  signOut();
  const opened = await login("unprotected", "strong-password-123");
  assert.equal(opened.tasks[0].title, "Keep me");
  await deleteAccount("strong-password-123");
  assert.equal(await read("unprotected"), null);
});

import {
  addSupportingHabit,
  habitWeek,
  linked,
  markHabit,
  toggleLink,
} from "../src/services/goalHabits.js";

test("shared goal habits have one check-in and preserve earlier history", () => {
  const db = sample();
  const first = {}, second = {};
  const count = db.records[d].rows.length;
  addSupportingHabit(db, first, "Read daily", d);
  addSupportingHabit(db, second, " read DAILY ", d);
  assert.equal(db.records[d].rows.length, count + 1);
  const id = first.habitLinks[0].habitId;
  markHabit(db, d, id, "Completed");
  assert.equal(habitWeek(db, second, id, d).at(-1).state, "Completed");
  advance(db, tom);
  toggleLink(first, id, tom);
  assert.equal(linked(first, id, tom), false);
  assert.equal(habitWeek(db, first, id, tom).at(-2).state, "Completed");
  markHabit(db, tom, id, "Missed");
  assert.equal(habitWeek(db, second, id, tom).at(-1).state, "Missed");
  assert.equal(habitWeek(db, first, id, tom).at(-1).state, "Inactive");
  markHabit(db, tom, id, "Missed");
  assert.equal(habitWeek(db, second, id, tom).at(-1).state, "Pending");
});
