import { useLayoutEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  format,
  parseISO,
  startOfWeek,
  startOfMonth,
  addMonths,
} from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Button, Heading, useApp } from "../components/ui";
import { Tasks } from "../components/Tasks";
import { Discipline, Reflection, Plan, Priorities } from "./Day";
import { shift, key, valid, score } from "../services/model";
function dayLabel(db, d) {
  const result = score(db, d);
  return (
    d +
    ", " +
    (result.recorded
      ? result.done + " of " + result.total + " habits completed"
      : "no recorded habits")
  );
}
export function color(db, d) {
  const s = score(db, d);
  return !s.recorded
    ? "none"
    : s.percent >= 85
      ? "green"
      : s.percent >= 70
        ? "lime"
        : s.percent >= 50
          ? "amber"
          : "red";
}
export function Heatmap() {
  const heat = useRef();
  useLayoutEffect(() => {
    heat.current.scrollLeft = heat.current.scrollWidth;
  }, []);
  const { db, today } = useApp();
  return (
    <section>
      <h2>Last 365 days</h2>
      <p>Use the arrow keys to explore dates. Press Enter to open a day.</p>
      <div ref={heat} className="heat">
        {Array.from({ length: 365 }, (_, i) => {
          const d = shift(today, i - 364);
          return (
            <Link
              key={d}
              to={"/calendar?date=" + d}
              title={dayLabel(db, d)}
              tabIndex={d === today ? 0 : -1}
              onKeyDown={(event) => {
                const delta = {
                  ArrowLeft: -7,
                  ArrowRight: 7,
                  ArrowDown: 1,
                  ArrowUp: -1,
                }[event.key];
                if (!delta) return;
                event.preventDefault();
                const cell = event.currentTarget;
                const next = cell.parentElement.children[i + delta];
                if (next) {
                  cell.tabIndex = -1;
                  next.tabIndex = 0;
                  next.focus();
                }
              }}
              aria-label={dayLabel(db, d)}
              className={color(db, d)}
            />
          );
        })}
      </div>
      <div className="row wrap legend">
        {["none", "red", "amber", "lime", "green"].map((c, i) => (
          <span key={c}>
            <i className={c} />
            {["No data", "<50%", "50–69%", "70–84%", "85–100%"][i]}
          </span>
        ))}
      </div>
    </section>
  );
}
export function Calendar() {
  const { db, today } = useApp(),
    [query, set] = useSearchParams(),
    date = valid(query.get("date")) ? query.get("date") : today,
    month = startOfMonth(parseISO(date)),
    first = key(
      startOfWeek(month, {
        weekStartsOn: db.settings.week === "Monday" ? 1 : 0,
      }),
    );
  const select = (d) => set({ date: d }),
    go = (n) => select(key(addMonths(month, n)));
  return (
    <>
      <Heading title="Calendar" />
      <div className="split mb-5">
        <div className="stack">
          <section>
            <div className="row">
              <Button
                title="Previous year"
                icon={ChevronsLeft}
                onClick={() => go(-12)}
              />
              <Button
                title="Previous month"
                icon={ChevronLeft}
                onClick={() => go(-1)}
              />
              <h3 className="mx-auto">{format(month, "MMMM yyyy")}</h3>
              <Button
                title="Next month"
                icon={ChevronRight}
                onClick={() => go(1)}
              />
              <Button
                title="Next year"
                icon={ChevronsRight}
                onClick={() => go(12)}
              />
            </div>
            <div className="calendar">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i}>{format(parseISO(shift(first, i)), "EEE")}</span>
              ))}
              {Array.from({ length: 42 }, (_, i) => {
                const d = shift(first, i);
                return (
                  <button
                    aria-pressed={date === d}
                    aria-label={dayLabel(db, d)}
                    key={d}
                    className={
                      (date === d ? "chosen " : "") +
                      (d.slice(0, 7) !== date.slice(0, 7) ? "opacity-40" : "")
                    }
                    onClick={() => select(d)}
                  >
                    {+d.slice(-2)}
                    <i className={color(db, d)} />
                  </button>
                );
              })}
            </div>
            <Button className="accent" onClick={() => select(today)}>
              Today
            </Button>
          </section>
          <Tasks date={date} key={date} />
        </div>
        <div className="stack">
          <h2>{format(parseISO(date), "EEEE, MMM d, yyyy")}</h2>
          {date <= today ? (
            <>
              <Discipline date={date} />
              <Reflection day={date} />
            </>
          ) : (
            <>
              <Priorities date={date} />
              <Plan date={date} />
            </>
          )}
        </div>
      </div>
      <Heatmap />
    </>
  );
}
