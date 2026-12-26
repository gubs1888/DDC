import { id, rows, shift } from "./model.js";

// A link is active from its first day through the day before unlinking.
// Daily completion lives exclusively in the shared habit record.
export function linked(goal, habitId, date) {
  return (
    goal.habitLinks?.some(
      (l) =>
        l.habitId === habitId && l.from <= date && (!l.until || date < l.until),
    ) ?? false
  );
}
export function toggleLink(goal, habitId, date) {
  const links = (goal.habitLinks ??= []);
  const current = links.find((l) => l.habitId === habitId && !l.until);
  if (!current) links.push({ habitId, from: date });
  else if (current.from >= date) links.splice(links.indexOf(current), 1);
  else current.until = date;
}
export function addSupportingHabit(db, goal, title, date) {
  const name = title.trim();
  if (!name) return;
  let habit = db.habits.find(
    (h) => !h.archived && h.title.toLowerCase() === name.toLowerCase(),
  );
  if (!habit) {
    habit = { id: id(), title: name };
    db.habits.push(habit);
    db.records[date].rows.push({ ...habit, state: "Pending" });
  }
  if (!linked(goal, habit.id, date)) toggleLink(goal, habit.id, date);
}
export function markHabit(db, date, habitId, state) {
  const record = (db.records[date] ??= { rows: rows(db, date) });
  const row = record.rows.find((h) => h.id === habitId);
  if (!row) return;
  record.rest = false;
  row.state = row.state === state ? "Pending" : state;
  record.tracked = record.rows.some((h) => h.state !== "Pending");
}
export function habitWeek(db, goal, habitId, today) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = shift(today, i - 6);
    const record = db.records[date];
    const row = record?.rows.find((h) => h.id === habitId);
    const state =
      !row || !linked(goal, habitId, date)
        ? "Inactive"
        : record.rest
          ? "Rest"
          : !record.tracked && date < today
            ? "Unrecorded"
            : row.state;
    return { date, state };
  });
}
