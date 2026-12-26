import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { Button, Quick, Tick, useApp } from "./ui";
import {
  linked,
  markHabit,
  habitWeek,
  toggleLink,
  addSupportingHabit,
} from "../services/goalHabits";

const symbols = {
  Completed: "✓",
  Missed: "×",
  Pending: "○",
  Rest: "R",
  Inactive: "–",
  Unrecorded: "?",
};
export default function GoalHabits({ goal }) {
  const { db, today, update } = useApp();
  const record = db.records[today];
  const current = record.rows.filter((h) => linked(goal, h.id, today));
  const done = current.filter((h) => h.state === "Completed").length;
  const change = (fn) =>
    update((b) =>
      fn(
        b,
        b.goals.find((g) => g.id === goal.id),
      ),
    );
  const toggle = (h) => change((b, g) => toggleLink(g, h.id, today));
  const unlinked = db.habits.filter(
    (h) => !h.archived && !linked(goal, h.id, today),
  );
  const paused = db.habits.filter(
    (h) => h.paused && !h.archived && linked(goal, h.id, today),
  );
  return (
    <div className="goal-habits stack">
      <div className="row wrap">
        <h3 className="grow">Daily habits</h3>
        <strong className="badge">
          {record.rest ? "Rest day" : current.length && done === current.length
            ? "✓ All " + done + " done today"
            : done + " / " + current.length + " today"}
        </strong>
      </div>
      {!current.length && !paused.length && (
        <p>What small action could you repeat each day to reach this goal?</p>
      )}
      {current.map((h) => {
        const mark = (state) => update((b) => markHabit(b, today, h.id, state));
        return (
          <div key={h.id}>
            <div className="row">
              <Tick
                label={h.title}
                done={h.state === "Completed"}
                onClick={() => mark("Completed")}
              />
              <div className="grow">
                {h.title}
                <small>{record.rest ? "Rest day" : h.state}</small>
              </div>
              <Button
                icon={X}
                title={h.state === "Missed" ? "Undo missed" : "Mark missed"}
                onClick={() => mark("Missed")}
              />
              <Button onClick={() => toggle(h)}>Unlink</Button>
            </div>
            <div className="habit-week">
              {habitWeek(db, goal, h.id, today).map(({ date, state }) => (
                <Link
                  key={date}
                  to={"/calendar?date=" + date}
                  aria-label={h.title + ", " + date + ", " + state}
                  title={date + " · " + state}
                  className={"day-" + state}
                >
                  <small>{Number(date.slice(-2))}</small>
                  {symbols[state]}
                </Link>
              ))}
            </div>
          </div>
        );
      })}
      {current.length > 0 && (
        <small>
          Last 7 days · ✓ done · × missed · ○ pending · R rest · ? no entry · –
          inactive. Unlinking keeps the habit in Habits.
        </small>
      )}
      {paused.map((h) => (
        <div key={h.id} className="row">
          <span className="grow">{h.title} · Paused</span>
          <Link className="accent" to="/habits">
            Manage
          </Link>
          <Button onClick={() => toggle(h)}>Unlink</Button>
        </div>
      ))}
      <Quick
        label="Add a daily habit"
        add={(title) =>
          change((b, g) => addSupportingHabit(b, g, title, today))
        }
      />
      {!!unlinked.length && (
        <details>
          <summary>Link existing habits</summary>
          <p>Check in once to update every goal that uses the habit.</p>
          {unlinked.map((h) => (
            <div key={h.id} className="row item">
              <span className="grow">
                {h.title}
                {h.paused ? " · Paused" : ""}
              </span>
              <Button
                className="outline"
                aria-label={"Link " + h.title}
                onClick={() => toggle(h)}
              >
                Link
              </Button>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
