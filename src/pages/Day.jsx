import { Timeline } from "../components/Timeline";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Link, useNavigate } from "react-router-dom";
import {
  Archive,
  Pause,
  Play,
  Pencil,
  Plus,
  X,
  Timer,
  ChevronRight,
} from "lucide-react";
import { Button, Field, Heading, Quick, Tick, useApp } from "../components/ui";
import { Tasks, Routines, projected } from "../components/Tasks";
import Privacy from "../components/Privacy";
import { backup } from "../services/storage";
import {
  id,
  rows,
  score,
  shift,
  streak,
  consistency,
  diff,
  tasksOn,
  hours,
} from "../services/model";
import { passwordless } from "../services/accounts";
import { blankTask } from "../components/Tasks";
import { useCases, applyUseCase } from "../config/useCases";

export { useCases, applyUseCase };
export function Discipline({ date, manage }) {
  const { db, update, today } = useApp(),
    r = rows(db, date),
    s = score(db, date),
    paused = db.habits.filter((h) => !h.archived && h.paused);
  function mark(i, state) {
    update((b) => {
      const record = (b.records[date] ??= { rows: rows(b, date) });
      record.rest = false;
      record.rows[i].state = r[i].state === state ? "Pending" : state;
      record.tracked = record.rows.some((h) => h.state !== "Pending");
    });
  }
  function toggleRest() {
    update((b) => {
      const record = (b.records[date] ??= { rows: rows(b, date) });
      record.rest = !record.rest;
    });
  }
  function togglePause(h) {
    update((b) => {
      const target = b.habits.find((x) => x.id === h.id);
      if (!target) return;
      target.paused = !target.paused;
      const a = b.records[today];
      if (!a) return;
      if (target.paused) {
        a.rows = a.rows.filter((x) => x.id !== h.id);
      } else if (!a.rows.some((x) => x.id === h.id)) {
        a.rows.push({ id: h.id, title: h.title, state: "Pending" });
      }
      a.tracked = a.rows.some((x) => x.state !== "Pending");
    });
  }
  function change(h, archive) {
    const title = archive ? h.title : prompt("Habit name", h.title)?.trim();
    if (title && (!archive || confirm("Archive this habit from today onward?")))
      update((b) => {
        Object.assign(
          b.habits.find((x) => x.id === h.id),
          { title, archived: archive },
        );
        const a = b.records[today];
        a.rows = a.rows.filter((x) => !archive || x.id !== h.id);
        if (!archive) {
          const row = a.rows.find((x) => x.id === h.id);
          if (row) row.title = title;
        }
        a.tracked = a.rows.some((x) => x.state !== "Pending");
      });
  }
  return (
    <section>
      <div className="row mb-3">
        <h2 className="mr-auto">Daily discipline</h2>
        <Button
          className={s.rest ? "badge active" : "outline mini-btn"}
          onClick={toggleRest}
          title="Planned rest days don't break your streak"
        >
          {s.rest ? "Rest day on" : "Rest day"}
        </Button>
        <strong className="badge">
          {s.rest ? "Rest" : `${s.done} / ${s.total}`}
        </strong>
      </div>
      <details className="score-help">
        <summary>How scoring works</summary>
        <p>
          Completed: <strong>{s.done}</strong> · Pending:{" "}
          <strong>{r.filter((x) => x.state === "Pending").length}</strong> ·
          Missed:{" "}
          <strong>{r.filter((x) => x.state === "Missed").length}</strong>. Each
          completed habit earns 1 point out of {s.total || 0} active habits.
          Tasks are scored separately. Reach {db.settings.threshold}% for a
          streak day; rest days protect your streak.
        </p>
      </details>
      {s.rest && (
        <p className="rest-note mb-2">
          Planned rest day — your streak stays safe today.
        </p>
      )}
      {s.recorded && (
        <small className="mb-2">
          {s.label} · {r.filter((x) => x.state === "Pending").length} pending
        </small>
      )}
      {!r.length && (
        <div className="empty-inline mb-3">
          <p>
            {manage
              ? "Add a habit below to start tracking daily check-ins."
              : "No habits added yet."}
          </p>
          {!manage && (
            <div className="row wrap mt-2">
              <Link className="outline mini-btn" to="/habits">
                Add habits
              </Link>
            </div>
          )}
        </div>
      )}
      {r.map((h, i) => (
        <div
          className={"row habit " + (h.state === "Missed" ? "missed" : "")}
          key={h.id}
        >
          <span className="habit-index">
            {String(i + 1).padStart(2, "0")}
          </span>
          <button
            className="flex-1 text-left"
            onClick={() => mark(i, "Completed")}
          >
            {h.title}
            {h.state === "Missed" && <small>Missed</small>}
          </button>
          {manage && (
            <>
              <Button
                title="Pause habit"
                icon={Pause}
                onClick={() => togglePause(h)}
              />
              <Button
                title="Rename"
                icon={Pencil}
                onClick={() => change(h, false)}
              />
              <Button
                title="Archive"
                icon={Archive}
                onClick={() => change(h, true)}
              />
            </>
          )}
          <Button
            className="miss"
            title={h.state === "Missed" ? "Undo missed" : "Mark missed"}
            icon={X}
            onClick={() => mark(i, "Missed")}
          />
          <Tick
            done={h.state === "Completed"}
            label={h.title}
            onClick={() => mark(i, "Completed")}
          />
        </div>
      ))}
      {manage && paused.length > 0 && (
        <div className="mt-4 paused-list">
          <small className="mb-2">Paused habits</small>
          {paused.map((h) => (
            <div className="row habit" key={h.id}>
              <span className="flex-1 subtle">{h.title}</span>
              <Button
                className="outline mini-btn"
                icon={Play}
                onClick={() => togglePause(h)}
              >
                Resume
              </Button>
            </div>
          ))}
        </div>
      )}
      {manage ? (
        <div className="mt-4">
          <Quick
            placeholder="New habit"
            add={(title) =>
              update((b) => {
                const h = { title, id: id() };
                b.habits.push(h);
                b.records[today].rows.push({ ...h, state: "Pending" });
              })
            }
          />
          <p className="mt-2.5 text-xs">
            Check a habit for one point or choose × to mark it missed. Pending
            habits stay open until midnight.
          </p>
        </div>
      ) : (
        date === today && (
          <Link className="manage" to="/habits">
            Manage habits <ChevronRight />
          </Link>
        )
      )}
    </section>
  );
}
export function Habits() {
  const { today } = useApp();
  return (
    <>
      <Heading title="Habits" />
      <div className="split">
        <Discipline date={today} manage />
        <Routines />
      </div>
    </>
  );
}
function Summary() {
  const { db, today } = useApp(),
    s = score(db, today),
    tasks = tasksOn(db, today),
    count = tasks.filter((t) => t.done).length,
    pct = Math.round((100 * count) / (tasks.length || 1)),
    st = streak(db, today),
    n = st.current,
    c7 = consistency(db, today, 7),
    isFresh =
      !tasks.length &&
      !Object.values(db.records).some((rec) => rec.tracked || rec.rest);
  return (
    <section className="stats">
      <div>
        {tasks.length > 0 ? (
          <div className="progress-ring" style={{ "--p": pct + "%" }}>
            <b>{pct}%</b>
          </div>
        ) : null}
        <div>
          <p>Task progress</p>
          {tasks.length > 0 ? (
            <>
              <strong>
                {count} of {tasks.length} done
              </strong>
              <small>{tasks.length - count} remaining</small>
            </>
          ) : (
            <small>Add a task to track progress</small>
          )}
        </div>
      </div>
      <div>
        <div className="grow">
          <p>Discipline score</p>
          {s.rest ? (
            <>
              <strong>Rest day</strong>
              <small>Streak protected</small>
            </>
          ) : s.total && !isFresh ? (
            <>
              <strong>
                {s.done} <span>/ {s.total}</span>
              </strong>
              <div className="segments">
                {rows(db, today).map((h, i) => (
                  <i key={i} className={h.state} />
                ))}
              </div>
            </>
          ) : s.total ? (
            <small>Check off a habit to score today</small>
          ) : (
            <Link to="/habits" className="accent text-xs">
              Add habits
            </Link>
          )}
        </div>
      </div>
      <div>
        {n > 0 && <span className="streak-num">{n}</span>}
        <div>
          <p>Streak & consistency</p>
          {n > 0 || c7.hit > 0 ? (
            <>
              <strong>
                {n} day{n === 1 ? "" : "s"}
              </strong>
              <small>
                {c7.hit} of last {c7.total} days
                {st.longest > n ? ` · Best ${st.longest}` : ""}
              </small>
            </>
          ) : (
            <small>Hit {db.settings.threshold}% once to start</small>
          )}
        </div>
      </div>
    </section>
  );
}

function WelcomeCard() {
  const { db, today, update } = useApp();
  if (!db.settings.showWelcome) return null;
  const activeUse = db.settings.useCase || "study";
  return (
    <section className="welcome-card mb-4" aria-label="Quick start">
      <div className="row wrap mb-3">
        <div className="grow">
          <small className="welcome-eyebrow">Quick start</small>
          <h2>What’s one thing you want to do today?</h2>
        </div>
        <Button
          className="outline mini-btn"
          onClick={() => update((b) => (b.settings.showWelcome = false))}
        >
          Skip
        </Button>
      </div>
      <Quick
        placeholder="e.g. Finish chapter 3 notes"
        add={(title) =>
          update((b) => {
            b.tasks.push({ ...blankTask(b, today), title });
            b.settings.showWelcome = false;
          })
        }
      />
      <div className="row wrap mt-3">
        <small className="mr-1">What will you use this for?</small>
        {useCases.map(([id, label]) => (
          <Button
            key={id}
            className={activeUse === id ? "choice active" : "choice"}
            onClick={() => update((b) => applyUseCase(b, id))}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="row wrap mt-3 welcome-foot">
        <small>
          {passwordless()
            ? "Saved locally in this browser (unencrypted until you add a password in Settings)."
            : "Saved and encrypted locally in this browser."}
        </small>
        <Privacy />
      </div>
    </section>
  );
}

function ComebackBanner() {
  const { db, today, update } = useApp();
  const overdue = db.tasks.filter(
    (t) => !t.deleted && !t.done && !t.missed && t.date < today,
  );
  if (!overdue.length || db.settings.comebackDismissed === today) return null;
  return (
    <section
      className="row wrap comeback-banner mb-4"
      role="status"
      aria-label="Unfinished tasks"
    >
      <div className="grow">
        <strong>
          Welcome back — {overdue.length} unfinished task
          {overdue.length === 1 ? "" : "s"} from earlier
        </strong>
        <p>Clear your backlog in one tap or keep them for review.</p>
      </div>
      <div className="row wrap">
        <Button
          className="primary mini-btn"
          onClick={() =>
            update((b) => {
              for (const t of b.tasks)
                if (!t.deleted && !t.done && !t.missed && t.date < today)
                  t.date = today;
            })
          }
        >
          Move all to today
        </Button>
        <Button
          className="outline mini-btn"
          onClick={() =>
            update((b) => {
              for (const t of b.tasks)
                if (!t.deleted && !t.done && !t.missed && t.date < today)
                  t.missed = true;
            })
          }
        >
          Drop all
        </Button>
        <Button
          className="mini-btn"
          onClick={() => update((b) => (b.settings.comebackDismissed = today))}
        >
          Keep
        </Button>
      </div>
    </section>
  );
}

function BackupReminder() {
  const { db, today, update } = useApp();
  const count =
    db.tasks.filter((t) => !t.deleted).length +
    db.sessions.length +
    Object.values(db.records).filter((r) => r.tracked).length;
  const last = db.settings.lastBackup;
  const stale = !last || diff(today, last) >= 7;
  if (
    count < 5 ||
    !stale ||
    (db.settings.backupDismissed && diff(today, db.settings.backupDismissed) < 7)
  )
    return null;
  return (
    <section
      className="row wrap backup-banner mb-4"
      role="status"
      aria-label="Backup reminder"
    >
      <div className="grow">
        <strong>Protect your records</strong>
        <p>
          {last
            ? `Last backup was ${diff(today, last)} days ago (${last}).`
            : "You have data worth keeping. Export a backup copy."}
        </p>
      </div>
      <div className="row">
        <Button
          className="outline mini-btn"
          onClick={() => {
            backup(db);
            update((b) => (b.settings.lastBackup = today));
          }}
        >
          Export backup
        </Button>
        <Button
          className="mini-btn"
          onClick={() => update((b) => (b.settings.backupDismissed = today))}
        >
          Later
        </Button>
      </div>
    </section>
  );
}
export function Priorities({ date }) {
  const { db, update } = useApp();
  return (
    <section>
      <div className="row mb-3">
        <h2>Top 3 priorities</h2>
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="row priority">
          <b>{i + 1}</b>
          <input
            aria-label={"Priority " + (i + 1)}
            placeholder="Add a priority…"
            value={db.plans[date]?.priorities?.[i] || ""}
            onChange={(e) =>
              update((b) => {
                const plan = (b.plans[date] ??= {});
                (plan.priorities ??= ["", "", ""])[i] = e.target.value;
              })
            }
          />
        </div>
      ))}
    </section>
  );
}
function NextAction() {
  const { db, today, update } = useApp();
  const navigate = useNavigate();
  const rank = ["High", "Medium", "Low"];
  const tasks = tasksOn(db, today);
  const next = tasks
    .filter((t) => !t.done && !t.missed)
    .sort((a, b) => rank.indexOf(a.priority) - rank.indexOf(b.priority))[0];
  const running = db.timer;
  const task = running
    ? db.tasks.find((t) => !t.deleted && t.id === running.link)
    : next;
  const minutes = Number(task?.minutes) || db.settings.duration;
  const studied = hours(db, today);
  if (!running && !task) return null;
  return (
    <section className="row wrap next-action">
      <div className="grow">
        <small>{running ? "Current session" : "Next action"}</small>
        <h2>{task?.title || "Focus session"}</h2>
        {task && (
          <p>
            {task.category} · {task.priority} priority{" "}
            {task.minutes > 0 ? " · " + task.minutes + " min estimated" : ""}
          </p>
        )}
        {studied > 0 && <p>{Math.round(studied * 60)} minutes studied today</p>}
      </div>
      <Button
        icon={Timer}
        className="primary"
        onClick={() => {
          if (!running)
            update(
              (b) =>
                (b.timer = {
                  start: Date.now(),
                  elapsed: 0,
                  limit: 60000 * minutes,
                  link: task.id,
                }),
            );
          navigate("/study");
        }}
      >
        {running ? "View timer" : "Start focus · " + minutes + " min"}
      </Button>
    </section>
  );
}
export function Today() {
  const { db, today, time, editTask } = useApp(),
    h = +time.slice(0, 2);
  const show = (k) => db.settings["show_" + k] !== false;
  const sidebar = show("discipline") || show("reflection");
  return (
    <>
      <Heading
        title={
          "Good " +
          (h < 12 ? "morning" : h < 17 ? "afternoon" : "evening") +
          ", " +
          (db.settings.name || "there")
        }
        subtitle={format(parseISO(today), "EEEE, MMMM d, yyyy")}
      >
        <Button
          icon={Plus}
          className="primary"
          onClick={() => editTask({ date: today })}
        >
          Add task
        </Button>
      </Heading>
      <WelcomeCard />
      <ComebackBanner />
      <BackupReminder />
      <NextAction />
      {show("summary") && <Summary />}
      <div className={sidebar ? "dashboard" : "stack"}>
        <div className="stack">
          <Tasks date={today} />
          {show("priorities") && <Priorities date={today} />}
          {show("plan") && <Plan date={today} />}
        </div>
        {sidebar && (
          <div className="stack">
            {show("discipline") && <Discipline date={today} />}
            {show("reflection") && (
              <Link className="reflection row" to="/reflection">
                <div className="grow">
                  <h3>Evening reflection</h3>
                  <p>Check in on your day</p>
                </div>
                <ChevronRight />
              </Link>
            )}
          </div>
        )}
      </div>
    </>
  );
}
export const targets = [
  ["wake", "Wake-up", "time"],
  ["bed", "Bedtime", "time"],
  ["study", "Study (h)"],
  ["screen", "Screen limit (h)"],
  ["exercise", "Exercise (min)"],
];
export function Plan({ date }) {
  const { db, update, today } = useApp(),
    p = db.plans[date] || {},
    blocks = p.blocks || [];
  const set = (k, v) => update((b) => ((b.plans[date] ??= {})[k] = v));
  const mins = (t) => 60 * Number(t.slice(0, 2)) + Number(t.slice(3));
  const work = projected(db, date).reduce((a, t) => a + Number(t.minutes), 0),
    blocked = blocks.reduce((a, t) => a + mins(t.to) - mins(t.from), 0);
  return (
    <section>
      <details open={date !== today || !!blocks.length}>
        <summary>Daily plan & time blocks</summary>
        <div className="grid2 my-4">
          {[...targets, ["available", "Available hours"]].map(
            ([k, label, type = "number"]) => (
              <Field
                key={k}
                label={label}
                type={type}
                min="0"
                step="any"
                value={p[k] ?? db.settings[k]}
                onChange={(v) =>
                  set(
                    k,
                    type === "number" && v !== ""
                      ? Math.max(0, Math.min(k === "exercise" ? 1440 : 24, +v))
                      : v,
                  )
                }
              />
            ),
          )}
          <div className="span-full">
            <Field
              label="Study targets"
              type="text"
              placeholder="Chapters, problems, or topics…"
              value={p.target ?? db.settings.target}
              onChange={(v) => set("target", v)}
            />
          </div>
        </div>
        <p className="plan-meta">
          {work} min estimated · {blocked} min blocked
        </p>
        {p.available !== "" && Math.max(work, blocked) > 60 * p.available && (
          <p className="danger">Workload exceeds available hours.</p>
        )}
        <Timeline
          key={date}
          blocks={blocks}
          wake={p.wake || db.settings.wake}
          bed={p.bed || db.settings.bed}
          change={(v) => set("blocks", v)}
        />
      </details>
    </section>
  );
}
export function Planner({ upcoming }) {
  const { today, db, editTask } = useApp(),
    tom = shift(today, 1),
    [selected, set] = useState(""),
    date = upcoming && selected >= tom ? selected : tom;
  return (
    <>
      <Heading
        title={upcoming ? "Upcoming" : "Tomorrow"}
        subtitle={
          !upcoming ? format(parseISO(date), "EEEE, MMMM d, yyyy") : undefined
        }
      >
        <Button
          icon={Plus}
          className="primary"
          onClick={() => editTask({ date })}
        >
          Add task
        </Button>
      </Heading>
      {upcoming && (
        <section className="row wrap mb-4">
          <Field
            type="date"
            label="Plan for"
            min={tom}
            value={date}
            onChange={set}
          />
          {[
            ...new Set([
              ...db.tasks.filter((t) => !t.deleted).map((t) => t.date),
              ...Object.keys(db.plans),
              ...Array.from({ length: 14 }, (_, i) => shift(tom, i)),
            ]),
          ]
            .filter((d) => d >= tom && projected(db, d).length)
            .sort()
            .map((d) => (
              <Button key={d} className="outline" onClick={() => set(d)}>
                {format(parseISO(d), "MMM d")} · {projected(db, d).length}
              </Button>
            ))}
        </section>
      )}
      <div className="split">
        <div className="stack">
          <Tasks key={date} date={date} />
          <Priorities date={date} />
        </div>
        <Plan date={date} />
      </div>
    </>
  );
}
export function Reflection({ day }) {
  const { db, today, update, editTask } = useApp(),
    date = day || today,
    p = db.reflections[date] || {},
    s = score(db, date),
    miss = rows(db, date)
      .filter((h) => h.state === "Missed")
      .map((h) => h.title),
    tasks = tasksOn(db, date);
  const study = hours(db, date),
    manual = db.sessions.find((x) => x.id === "reflection" + date);
  return (
    <>
      {!day && <Heading title="Reflection" />}
      <div className={day ? "stack" : "split"}>
        <section className="stack">
          <h2>Evening check-in</h2>
          <p>
            {study.toFixed(2)} h focused · {tasks.filter((t) => t.done).length}/
            {tasks.length} tasks completed
          </p>
          {[
            "Mood",
            "Biggest achievement",
            "Biggest distraction",
            "What can I improve tomorrow?",
          ].map((label) => (
            <Field
              key={label}
              label={label}
              options={
                label === "Mood"
                  ? [
                      "",
                      "1 · Very low",
                      "2 · Low",
                      "3 · Okay",
                      "4 · Good",
                      "5 · Great",
                    ]
                  : undefined
              }
              value={p[label]}
              onChange={(v) =>
                update((b) => ((b.reflections[date] ??= {})[label] = v))
              }
            />
          ))}
          <details>
            <summary>More details</summary>
            <div className="stack mt-3">
              {" "}
              <div className="grid2">
                <Field
                  label="Additional study (h)"
                  type="number"
                  min="0"
                  max="24"
                  step="any"
                  value={manual?.seconds / 3600 || ""}
                  onChange={(v) =>
                    update((b) => {
                      b.sessions = b.sessions.filter(
                        (x) => x.id !== "reflection" + date,
                      );
                      if (+v > 0 && +v <= 24)
                        b.sessions.push({
                          id: "reflection" + date,
                          date,
                          seconds: v * 3600,
                          link: "",
                        });
                    })
                  }
                />
                {[
                  "Actual wake-up",
                  "Actual bedtime",
                  "Screen time (h)",
                  "Exercise (min)",
                ].map((label, i) => (
                  <Field
                    key={label}
                    type={i < 2 ? "time" : "number"}
                    min="0"
                    step="any"
                    label={label}
                    value={p[label]}
                    onChange={(v) =>
                      update(
                        (b) =>
                          ((b.reflections[date] ??= {})[label] =
                            i > 1 && i < 4 && v !== ""
                              ? Math.max(0, Math.min(i === 2 ? 24 : 1440, +v))
                              : v),
                      )
                    }
                  />
                ))}
              </div>
              {["Reason for unfinished tasks", "What went wrong today?"].map(
                (label) => (
                  <Field
                    key={label}
                    label={label}
                    value={p[label]}
                    onChange={(v) =>
                      update((b) => ((b.reflections[date] ??= {})[label] = v))
                    }
                  />
                ),
              )}
            </div>
          </details>
          {tasks.some((t) => !t.done && !t.missed) && <h3>Unfinished tasks</h3>}
          {tasks
            .filter((t) => !t.done && !t.missed)
            .map((t) => (
              <div key={t.id} className="row wrap item">
                <span className="grow">{t.title}</span>
                <Button
                  className="outline"
                  onClick={() =>
                    update(
                      (b) =>
                        (b.tasks.find((x) => x.id === t.id).date = shift(
                          date,
                          1,
                        )),
                    )
                  }
                >
                  {date === today ? "Move to tomorrow" : "Move to next day"}
                </Button>
                <Button onClick={() => editTask(t)}>Reschedule</Button>
                <Button
                  onClick={() =>
                    update(
                      (b) => (b.tasks.find((x) => x.id === t.id).missed = true),
                    )
                  }
                >
                  Mark missed
                </Button>
              </div>
            ))}
        </section>
        <div className="stack">
          <section>
            <h2>Daily summary</h2>
            <p>
              {s.recorded
                ? s.done + " of " + s.total + " habits completed · " + s.label
                : "No habits recorded yet."}{" "}
              {miss.length
                ? "Missed habits include " +
                  miss.slice(0, 2).join(" and ") +
                  ". "
                : ""}
              {miss.includes("Control screen time") ||
              +p["Screen time (h)"] >
                +(db.plans[date]?.screen ?? db.settings.screen)
                ? "Put your phone away until your first focus session is complete."
                : tasks.some((t) => !t.done)
                  ? "Choose one unfinished task and give it the first 25 minutes tomorrow."
                  : study < +(db.plans[date]?.study ?? db.settings.study)
                    ? "Reserve a study block before your first break tomorrow."
                    : "Keep your rhythm by setting tomorrow’s priorities now."}
            </p>
          </section>
          <Priorities date={shift(date, 1)} />
        </div>
      </div>
    </>
  );
}
