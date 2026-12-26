import {
  addDays,
  format,
  parseISO,
  differenceInCalendarDays,
  isValid,
} from "date-fns";
export const key = (d) => format(d, "yyyy-MM-dd"),
  shift = (d, n) => key(addDays(parseISO(d), n)),
  diff = (a, b) => differenceInCalendarDays(parseISO(a), parseISO(b));
export const valid = (d) =>
  typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && isValid(parseISO(d));
export function clock(zone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    today: parts.year + "-" + parts.month + "-" + parts.day,
    time: parts.hour + ":" + parts.minute,
  };
}
export const id = () => crypto.randomUUID();
export const OPTIONAL_TARGETS = ["wake", "study", "screen", "exercise"];
export const habits = [
  "Wake up on time",
  "Complete study targets",
  "Control screen time",
  "Exercise or walk for 30 min",
  "Avoid procrastination",
  "Plan tomorrow",
  "Sleep on time",
];
export function fresh() {
  return {
    version: 3,
    settings: {
      name: "",
      theme: "System",
      zone: "Asia/Kolkata",
      week: "Monday",
      threshold: 80,
      category: "Personal",
      duration: 25,
      wake: "",
      bed: "23:00",
      study: "",
      screen: "",
      exercise: "",
      reminder: "20:00",
      useCase: "study",
    },
    categories: [
      "Academics",
      "DSA",
      "Development",
      "AI/ML",
      "Health",
      "Personal",
      "College",
      "Other",
    ],
    tasks: [],
    habits: habits.map((title, i) => ({ title, id: "h" + i })),
    records: {},
    reflections: {},
    sessions: [],
    subjects: [],
    goals: [],
    routines: [],
    plans: {},
    timer: null,
  };
}
export function rows(db, date) {
  return (
    db.records[date]?.rows ??
    db.habits
      .filter((h) => !h.archived && !h.paused)
      .map(({ id, title }) => ({ id, title, state: "Pending" }))
  );
}
export function score(db, date) {
  const r = rows(db, date),
    done = r.filter((h) => h.state === "Completed").length,
    total = r.length,
    rest = !!db.records[date]?.rest;
  const recorded = !rest && !!db.records[date]?.tracked && total > 0;
  const percent = total ? (100 * done) / total : 0;
  return {
    done,
    total,
    rest,
    recorded,
    percent,
    label: rest
      ? "Rest day"
      : !total
        ? "No active habits"
        : percent === 100
          ? "Excellent"
          : percent >= 600 / 7
            ? "Very Good"
            : percent >= 500 / 7
              ? "Good"
              : percent >= 400 / 7
                ? "Needs Improvement"
                : "Requires Attention",
  };
}
export function streak(db, today, start = "0000", end = today) {
  let current = 0,
    longest = 0,
    last;
  for (const d of Object.keys(db.records).sort()) {
    if (d < start || d > end || d > today) continue;
    const s = score(db, d);
    if (s.rest) {
      if (last && shift(last, 1) === d) last = d;
      continue;
    }
    if (!s.recorded || s.percent < db.settings.threshold) continue;
    current = last && shift(last, 1) === d ? current + 1 : 1;
    longest = Math.max(longest, current);
    last = d;
  }
  return {
    current: last === today || last === shift(today, -1) ? current : 0,
    longest,
  };
}
export function consistency(db, today, days = 7) {
  let hit = 0,
    restDays = 0;
  for (let i = 0; i < days; i++) {
    const d = shift(today, -i);
    const s = score(db, d);
    if (s.rest) {
      restDays++;
      continue;
    }
    if (s.recorded && s.percent >= db.settings.threshold) hit++;
  }
  return { hit, total: Math.max(0, days - restDays), restDays };
}
export function occurs(r, d) {
  if (!r.enabled || r.archived || d < r.date) return false;
  const weekday = parseISO(d).getDay();
  switch (r.repeat) {
    case "Daily":
      return true;
    case "Weekdays":
      return weekday > 0 && weekday < 6;
    case "Weekends":
      return weekday === 0 || weekday === 6;
    case "Specific days":
      return r.days.includes(weekday);
    case "Every N days":
      return diff(d, r.date) % r.interval === 0;
    default:
      return false;
  }
}
export function instance(r, d) {
  const { title, category, priority, minutes, subs, deadline, date } = r;
  return {
    title,
    category,
    priority,
    minutes,
    subs: subs.map((s) => ({ ...s, done: false })),
    deadline: deadline ? shift(deadline, diff(d, date)) : "",
    id: r.id + "@" + d,
    routine: r.id,
    date: d,
  };
}
export function materialize(db, d) {
  for (const r of db.routines) {
    if (occurs(r, d) && !db.tasks.some((t) => t.id === r.id + "@" + d))
      db.tasks.push(instance(r, d));
  }
}
export function advance(db, today) {
  let d = db.last && db.last < today ? db.last : today;
  for (; d <= today; d = shift(d, 1)) {
    db.records[d] ??= { rows: rows(db, d), tracked: false };
    if (d < today && !db.records[d].rest)
      for (const h of db.records[d].rows)
        if (h.state === "Pending") h.state = "Missed";
    materialize(db, d);
  }
  db.last = today;
}
export const tasksOn = (db, d) =>
  db.tasks.filter((t) => !t.deleted && t.date === d);
export const hours = (db, d) =>
  db.sessions.filter((s) => s.date === d).reduce((n, s) => n + s.seconds, 0) /
  3600;
export const elapsed = (t, now = Date.now()) =>
  t.elapsed + (t.start == null ? 0 : Math.max(0, now - t.start));
export function finish(db, now = Date.now()) {
  const t = db.timer,
    ms = Math.min(elapsed(t, now), t.limit || Infinity);
  if (ms >= 1000)
    db.sessions.push({
      id: id(),
      date: clock(
        db.settings.zone,
        new Date(
          t.start == null ? now : Math.min(now, t.start + ms - t.elapsed),
        ),
      ).today,
      seconds: Math.floor(ms / 1000),
      link: t.link,
    });
  db.timer = null;
}
