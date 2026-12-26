import { advance, clock, fresh, id, valid, OPTIONAL_TARGETS } from "./model.js";
const oldKeys = ["ddc-v3", "ddc2", "discipline-v1"];
export const hasLegacy = () =>
  oldKeys.some((k) => localStorage.getItem(k) !== null);
export function eraseLegacy() {
  for (const k of oldKeys) localStorage.removeItem(k);
}
function migrate(db) {
  for (const key of ["discipline-v1", "ddc2"]) {
    try {
      const old = JSON.parse(localStorage.getItem(key));
      if (!old) continue;
      if (typeof old.settings?.name === "string")
        db.settings.name = old.settings.name;
      const today = clock(db.settings.zone).today;
      const importTask = (t, date) => {
        const title = typeof t === "string" ? t : t?.title || t?.text;
        if (typeof title !== "string" || !title.trim() || !valid(date)) return;
        if (
          typeof t.category === "string" &&
          t.category.trim() &&
          !db.categories.includes(t.category)
        )
          db.categories.push(t.category);
        db.tasks.push({
          id: id(),
          title,
          date,
          priority: ["Low", "High"].includes(t.priority)
            ? t.priority
            : "Medium",
          category: db.categories.includes(t.category)
            ? t.category
            : "Personal",
          subs: [],
          done: !!(t.done || t.completed),
          deadline: valid(t.deadline) ? t.deadline : "",
          minutes: 0,
        });
      };
      if (Array.isArray(old.tasks))
        old.tasks.forEach((t) => importTask(t, t?.date || today));
      else
        for (const [date, list] of Object.entries(old.tasks || {}))
          if (Array.isArray(list)) list.forEach((t) => importTask(t, date));
      for (const [date, day] of Object.entries(
        old.history || old.days || old,
      )) {
        if (!valid(date) || !day) continue;
        if (Array.isArray(day.tasks))
          day.tasks.forEach((t) => importTask(t, date));
        const flags = day.habits || day.checks || day;
        if (
          Array.isArray(flags) &&
          flags.length === 7 &&
          flags.every((f) => [true, false, 1, 0, null].includes(f))
        )
          db.records[date] = {
            tracked: true,
            rows: db.habits.map((h, i) => ({
              ...h,
              state: flags[i]
                ? "Completed"
                : flags[i] === null
                  ? "Pending"
                  : "Missed",
            })),
          };
      }
    } catch {
      /* Incompatible legacy values remain available under their original key. */
    }
  }
}
export function validate(db) {
  const check = (b) => {
    if (!b) throw Error("Invalid or unsupported DDC backup");
  };
  const str = (s) => typeof s === "string",
    obj = (o) => o && typeof o === "object" && !Array.isArray(o);
  check(db?.version === 3 && obj(db.settings) && valid(db.last));
  function list(arr, fn) {
    check(Array.isArray(arr));
    arr.forEach(fn);
  }
  function named(o) {
    check(str(o.id) && o.id.length > 0 && str(o.title));
  }
  function task(t) {
    named(t);
    check(
      valid(t.date) &&
        str(t.category) &&
        str(t.priority) &&
        (!t.deadline || valid(t.deadline)) &&
        (str(t.minutes) || Number.isFinite(t.minutes)) &&
        Number.isFinite(+t.minutes) &&
        +t.minutes >= 0,
    );
    list(t.subs, (s) => check(str(s.title)));
  }
  list(db.categories, (c) => check(str(c)));
  list(db.tasks, task);
  list(db.habits, named);
  list(db.routines, (r) => {
    task(r);
    check(
      Array.isArray(r.days) &&
        r.days.every((n) => Number.isInteger(n) && n >= 0 && n <= 6) &&
        +r.interval >= 1 &&
        str(r.repeat),
    );
  });
  list(db.sessions, (s) =>
    check(
      str(s.id) &&
        valid(s.date) &&
        Number.isFinite(s.seconds) &&
        s.seconds >= 0,
    ),
  );
  list(db.subjects, (s) => {
    named(s);
    check(!s.exam || valid(s.exam));
    list(s.modules, (m) => {
      named(m);
      list(m.topics, named);
    });
  });
  list(db.goals, (g) => {
    named(g);
    check(
      valid(g.start) &&
        valid(g.end) &&
        Number.isFinite(+g.current) &&
        Number.isFinite(+g.target) &&
        +g.target > 0 &&
        Array.isArray(g.links),
    );
    if (g.habitLinks !== undefined)
      list(g.habitLinks, (l) =>
        check(str(l.habitId) && valid(l.from) && (!l.until || valid(l.until))),
      );
    list(g.milestones, (m) => check(str(m.title)));
  });
  for (const name of ["records", "plans", "reflections"]) {
    check(obj(db[name]));
    for (const [date, v] of Object.entries(db[name])) {
      check(valid(date) && obj(v));
      if (name === "records")
        list(v.rows, (h) => {
          named(h);
          check(["Pending", "Completed", "Missed"].includes(h.state));
        });
      else
        for (const [k, x] of Object.entries(v)) {
          if (k === "blocks")
            list(x, (b) => check(str(b.title) && str(b.from) && str(b.to)));
          else if (k === "priorities") list(x, (y) => check(str(y)));
          else check(str(x) || Number.isFinite(x));
        }
    }
  }
  if (db.settings.useCase === undefined) db.settings.useCase = "study";
  for (const [k, v] of Object.entries(fresh().settings))
    check(
      OPTIONAL_TARGETS.includes(k)
        ? str(db.settings[k]) || Number.isFinite(db.settings[k])
        : typeof v === "number"
          ? Number.isFinite(+db.settings[k])
          : str(db.settings[k]),
    );
  if (db.timer)
    check(
      Number.isFinite(db.timer.elapsed) &&
        Number.isFinite(db.timer.limit) &&
        (db.timer.start === null || Number.isFinite(db.timer.start)),
    );
  for (const table of [
    db.tasks,
    db.sessions,
    db.habits,
    db.routines,
    db.goals,
    db.subjects,
    ...Object.values(db.records).map((r) => r.rows),
  ]) {
    check(new Set(table.map((x) => x.id)).size === table.length);
  }
  check(
    db.settings.threshold > 0 &&
      db.settings.threshold <= 100 &&
      ["Light", "Dark", "System"].includes(db.settings.theme),
  );
  check(db.last >= "1900-01-01");
  clock(db.settings.zone);
  return db;
}
export function readLegacy() {
  const previous = localStorage.getItem("ddc-v3");
  const db = previous === null ? fresh() : validate(JSON.parse(previous));
  if (previous === null) migrate(db);
  advance(db, clock(db.settings.zone).today);
  return db;
}
export function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], {
      type: name.endsWith("json") ? "application/json" : "text/csv",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function backup(db) {
  download(
    "ddc-" + clock(db.settings.zone).today + ".json",
    JSON.stringify(db, null, 2),
  );
}
