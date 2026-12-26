import { format, parseISO, startOfWeek } from "date-fns";
import { score, key, shift, rows, tasksOn, hours } from "./model.js";
export const mean = (a) =>
  a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
export const pct = (n) => (n == null ? "—" : n + "%");
export function report(db, start, end, today) {
  const daily = [],
    weeks = {},
    months = {},
    habits = Object.create(null),
    weekdays = {},
    subjects = Object.create(null);
  for (let d = start; d <= end; d = shift(d, 1)) {
    const s = score(db, d),
      tasks = tasksOn(db, d),
      done = tasks.filter((t) => t.done).length,
      h = hours(db, d);
    const date = parseISO(d),
      week = key(
        startOfWeek(date, {
          weekStartsOn: db.settings.week === "Monday" ? 1 : 0,
        }),
      ),
      month = d.slice(0, 7);
    daily.push({
      name: d,
      discipline: s.recorded ? s.percent : null,
      done,
      total: tasks.length,
      hours: +h.toFixed(3),
    });
    const w = (weeks[week] ??= { name: week, done: 0, total: 0, scores: [] });
    w.done += done;
    w.total += tasks.length;
    if (s.recorded) {
      w.scores.push(s.percent);
      (months[month] ??= []).push(s.percent);
      for (const r of rows(db, d)) {
        const item = (habits[r.id] ??= { name: r.title, done: 0, missed: 0 });
        item.name = r.title;
        if (r.state === "Completed") item.done++;
        else if (r.state === "Missed" || d < today) item.missed++;
      }
    }
    if (h || tasks.length) {
      const day = format(date, "EEEE");
      const x = (weekdays[day] ??= { day, h: 0, done: 0 });
      x.h += h;
      x.done += done;
    }
  }
  for (const s of db.sessions)
    if (s.date >= start && s.date <= end) {
      const name = db.subjects.find((x) => x.id === s.link)?.title || "Other";
      subjects[name] =
        (Object.hasOwn(subjects, name) ? subjects[name] : 0) + s.seconds;
    }
  const scores = daily.map((d) => d.discipline).filter((v) => v != null),
    rates = Object.values(habits)
      .filter((x) => x.missed + x.done)
      .map((x) => ({
        ...x,
        rate: Math.round((100 * x.done) / (x.done + x.missed)),
      }));
  return {
    daily,
    rates,
    weekly: Object.values(weeks).map((w) => ({
      ...w,
      completion: w.total ? Math.round((100 * w.done) / w.total) : null,
    })),
    monthly: Object.entries(months).map(([name, v]) => ({
      name,
      consistency: mean(v),
    })),
    distribution: Object.entries(subjects).map(([name, n]) => ({
      name,
      hours: +(n / 3600).toFixed(3),
    })),
    perfect: scores.filter((n) => n === 100).length,
    average: mean(scores),
    productive: Object.values(weekdays)
      .filter((x) => x.h || x.done)
      .sort((a, b) => b.h - a.h || b.done - a.done)[0]?.day,
    missed: rates.filter((x) => x.missed).sort((a, b) => b.missed - a.missed)[0]
      ?.name,
    total: daily.reduce((n, d) => n + d.done, 0),
    hours:
      db.sessions
        .filter((s) => s.date >= start && s.date <= end)
        .reduce((n, s) => n + s.seconds, 0) / 3600,
  };
}
