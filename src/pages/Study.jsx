import { blankTask } from "../components/Tasks";
import GoalHabits from "../components/GoalHabits";
import { useState, useEffect } from "react";
import { Trash2, Play, Sun, Trophy } from "lucide-react";
import {
  useApp,
  Field,
  Quick,
  Modal,
  Button,
  Heading,
  Tick,
  remove,
} from "../components/ui";
import { elapsed, finish, hours, id } from "../services/model";
export function timerText(t) {
  const seconds = Math.max(
    0,
    t.limit
      ? Math.ceil((t.limit - elapsed(t)) / 1000)
      : Math.floor(elapsed(t) / 1000),
  );
  return [Math.floor(seconds / 60), seconds % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
function Timer() {
  const [, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(i);
  }, []);
  const { db, today, update } = useApp(),
    t = db.timer;
  const [mode, setMode] = useState("Custom"),
    [duration, setDuration] = useState(db.settings.duration),
    [link, setLink] = useState(""),
    [date, setDate] = useState(today),
    [minutes, setMinutes] = useState("");
  const [choosing, setChoosing] = useState(false);
  const tasks = db.tasks.filter((x) => !x.deleted).sort((a, b) =>
    Number(b.date === today) - Number(a.date === today) || b.date.localeCompare(a.date)
  );
  const labels = new Map(
    tasks.map((x) => [x.id, x.title + " · " + x.date]),
  );
  const selected = labels.get(t ? t.link : link);
  function choose(value, task) {
    setLink(value);
    if (task || t) update((b) => {
      if (task) b.tasks.push(task);
      if (b.timer) b.timer.link = value;
    });
    setChoosing(false);
  }
  const limit =
    mode === "Stopwatch"
      ? 0
      : (mode === "Custom" ? duration : parseInt(mode)) * 60000;
  return (
    <section className="stack">
      <h2>Focus timer</h2>
      <div className="focus-sky">
        <svg viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#9085dc" opacity=".46" d="M0 72Q40 56 118 98T270 90T360 61V120H0Z" />
          <path fill="#37ac96" opacity=".65" d="M0 83Q60 72 138 104T300 95L360 77V120H0Z" />
          <path fill="#207264" d="M0 95Q130 134 235 110T360 100V120H0Z" />
        </svg>
        <div className="timer">{timerText(t || { limit, elapsed: 0 })}</div>
        <strong>{!t ? "One step at a time" : t.start == null ? "Paused" :
          t.limit && elapsed(t) >= t.limit / 2 ? "Over halfway there" : "In focus"}</strong>
      </div>
      {!t && (
        <div className="grid2">
          <Field
            label="Mode"
            options={[
              "25 min · Pomodoro",
              "50 min · Focus",
              "90 min · Deep work",
              "Custom",
              "Stopwatch",
            ]}
            value={mode}
            onChange={setMode}
          />
          {mode === "Custom" && (
            <Field
              type="number"
              label="Minutes"
              value={duration}
              onChange={setDuration}
            />
          )}
        </div>
      )}
      <div className="row wrap">
        <Button className="outline" onClick={() => setChoosing(true)}>
          {selected ? "Change selection" : "Select task"}
        </Button>
        {selected && <>
          <span className="grow">{selected}</span>
          <Button onClick={() => choose("")}>Clear</Button>
        </>}
      </div>
      {choosing && (
        <Modal title="Select task" close={() => setChoosing(false)}>
          <div className="stack">
            <Quick hidePlaceholder label="New task for today" add={(title) => {
              const task = { ...blankTask(db, today), title };
              choose(task.id, task);
            }} />
            {tasks.map((task) => (
              <Button key={task.id} className="outline" onClick={() => choose(task.id)}>
                {labels.get(task.id)}
              </Button>
            ))}
          </div>
        </Modal>
      )}
      <div className="row wrap">
        {!t ? (
          <Button
            className="primary"
            icon={Play}
            disabled={
              mode !== "Stopwatch" && (limit < 60000 || limit > 86400000)
            }
            onClick={() =>
              update(
                (b) =>
                  (b.timer = { start: Date.now(), limit, elapsed: 0, link }),
              )
            }
          >
            Start
          </Button>
        ) : (
          <>
            <Button
              className="primary"
              onClick={() =>
                update((b) => {
                  b.timer.elapsed = elapsed(t);
                  b.timer.start = t.start ? null : Date.now();
                })
              }
            >
              {t.start ? "Pause" : "Resume"}
            </Button>
            <Button onClick={() => update((b) => finish(b))}>
              End session
            </Button>
            <Button
              onClick={() => {
                if (confirm("Discard this session?"))
                  update((b) => (b.timer = null));
              }}
            >
              Reset
            </Button>
          </>
        )}
      </div>
      <h3>Manual entry</h3>
      <div className="grid2">
        <Field
          type="date"
          max={today}
          label="Date"
          value={date}
          onChange={setDate}
        />
        <Field
          type="number"
          label="Minutes"
          value={minutes}
          onChange={setMinutes}
        />
      </div>
      <Button
        className="outline"
        disabled={!date || date > today || +minutes < 1 / 60 || +minutes > 1440}
        onClick={() => {
          update((b) =>
            b.sessions.push({
              id: id(),
              date,
              seconds: Math.round(minutes * 60),
              link: t ? t.link : link,
            }),
          );
          setMinutes("");
        }}
      >
        Log focus time
      </Button>
      {db.sessions
        .filter((s) => s.date === date)
        .map((s) => (
          <div key={s.id} className="row">
            {[labels.get(s.link),
              (s.seconds / 60).toFixed(1) + " min"].filter(Boolean).join(" · ")}
            <Button
              className="ml-auto"
              title="Delete session"
              icon={Trash2}
              onClick={() =>
                remove(
                  update,
                  (b) => (b.sessions = b.sessions.filter((x) => x.id !== s.id)),
                )
              }
            />
          </div>
        ))}
    </section>
  );
}
export function Study() {
  const { db, today, update } = useApp();
  const focused = hours(db, today);
  const target = db.plans[today]?.study ?? db.settings.study;
  const reached = target > 0 && focused >= target;
  const Icon = reached ? Trophy : Sun;
  return (
    <>
      <Heading title="Deep Focus" />
      <div className="split study-layout">
        <div className="stack">
          <section className="stack">
            <div className="focus-today">
              <h2 className="row"><Icon size={20} />{focused.toFixed(2)} h focused today</h2>
              {target > 0 && <progress aria-label="Daily focus progress" value={Math.min(focused, target)} max={target} />}
              <p>{reached ? "Daily target reached. Well done!" :
                !focused ? "Start small. Even five minutes count." :
                target > 0 ? Math.ceil((target - focused) * 60) + " min to your daily target" :
                "You made time to focus today."}</p>
            </div>
            <Field
              type="number"
              label="Daily target (hours)"
              value={target}
              min="0"
              onChange={(v) =>
                update(
                  (b) =>
                    ((b.plans[today] ??= {}).study =
                      v === "" ? "" : Math.max(0, Math.min(24, +v))),
                )
              }
            />
          </section>
        </div>
        <Timer />
      </div>
    </>
  );
}
export function Goals() {
  const { db, today, update } = useApp();
  return (
    <>
      <Heading title="Goals" />
      <p className="mb-4">
        Choose a goal, then add the habits that will help you reach it. Check in
        here or on Today.
      </p>{" "}
      <section className="mb-4">
        <Quick
          label="Add a goal"
          add={(title) =>
            update((b) =>
              b.goals.push({
                id: id(),
                title,
                start: today,
                end: today,
                category: b.settings.category,
                period: "Daily",
                target: 1,
                current: 0,
                milestones: [],
                links: [],
              }),
            )
          }
        />
      </section>
      <div className="split">
        {db.goals.map((g, i) => {
          const set = (k, v) => update((b) => (b.goals[i][k] = v)),
            pct = Math.min(100, Math.round((g.current / g.target) * 100));
          return (
            <section className="stack" key={g.id}>
              <div className="row">
                <h2>{g.title}</h2>
                <Button
                  title="Delete goal"
                  className="ml-auto"
                  icon={Trash2}
                  onClick={() => remove(update, (b) => b.goals.splice(i, 1))}
                />
              </div>
              <GoalHabits goal={g} />
              <details>
                <summary>Goal details · {pct}% of target</summary>
                <div className="stack mt-3">
                  <p>
                    Track your outcome separately from daily check-ins. Reaching
                    the target date doesn't stop your habits.
                  </p>
                  <progress aria-label="Goal progress" value={pct} max="100" />
                  <Field
                    label="Goal name"
                    value={g.title}
                    onChange={(v) => set("title", v)}
                  />
                  <Field
                    label="Description"
                    value={g.description}
                    onChange={(v) => set("description", v)}
                  />
                  <div className="grid2">
                    {[
                      [
                        "period",
                        "Period",
                        ["Daily", "Weekly", "Monthly", "Long-term"],
                      ],
                      ["category", "Category", db.categories],
                      ["start", "Start", null, "date"],
                      ["end", "Target date", null, "date"],
                      ["target", "Target value", null, "number"],
                      ["current", "Progress", null, "number"],
                    ].map(([k, label, options, type]) => (
                      <Field
                        key={k}
                        label={label}
                        type={type}
                        options={options}
                        value={g[k]}
                        onChange={(v) => {
                          if (
                            type === "date" &&
                            (!v || (k === "end" && v < g.start))
                          )
                            return;
                          if (k === "start" && v > g.end) set("end", v);
                          set(
                            k,
                            type === "number"
                              ? Math.max(k === "target" ? 0.01 : 0, +v)
                              : v,
                          );
                        }}
                      />
                    ))}
                  </div>
                </div>
              </details>
              {g.milestones.map((m, j) => (
                <div key={j} className="row">
                  <Tick
                    label={m.title}
                    done={m.done}
                    onClick={() =>
                      update((b) => (b.goals[i].milestones[j].done = !m.done))
                    }
                  />
                  {m.title}
                </div>
              ))}
              <Quick
                label="Add milestone"
                add={(title) => set("milestones", [...g.milestones, { title }])}
              />
              <details>
                <summary>Linked tasks ({g.links.length})</summary>
                {!db.tasks.length && <p>Add a task to link it here.</p>}
                {db.tasks
                  .filter((t) => !t.deleted)
                  .map((t) => (
                    <div className="row item" key={t.id}>
                      <Tick
                        label={t.title}
                        done={g.links.includes(t.id)}
                        onClick={() =>
                          set(
                            "links",
                            g.links.includes(t.id)
                              ? g.links.filter((x) => x !== t.id)
                              : [...g.links, t.id],
                          )
                        }
                      />
                      {t.title} {t.done ? "✓" : ""}
                    </div>
                  ))}
              </details>
            </section>
          );
        })}
      </div>
    </>
  );
}
