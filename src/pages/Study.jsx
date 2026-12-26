import { useState, useEffect } from "react";
import { Trash2, Play } from "lucide-react";
import {
  useApp,
  Field,
  Quick,
  Button,
  Heading,
  Tick,
  remove,
} from "../components/ui";
import { diff, elapsed, finish, hours, id } from "../services/model";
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
  const options = [
    { value: "", label: "Unassigned" },
    ...db.subjects.map((s) => ({ value: s.id, label: s.title })),
    ...db.tasks
      .filter((x) => !x.deleted)
      .map((x) => ({ value: x.id, label: x.title + " · " + x.date })),
  ];
  const limit =
    mode === "Stopwatch"
      ? 0
      : (mode === "Custom" ? duration : parseInt(mode)) * 60000;
  return (
    <section className="stack">
      <h2>Focus timer</h2>
      <div className="timer">{timerText(t || { limit, elapsed: 0 })}</div>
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
      <Field
        label="Subject or task"
        value={t ? t.link : link}
        onChange={(v) => {
          setLink(v);
          if (t) update((b) => (b.timer.link = v));
        }}
        options={options}
      />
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
        Log study time
      </Button>
      {db.sessions
        .filter((s) => s.date === date)
        .map((s) => (
          <div key={s.id} className="row">
            {options.find((x) => x.value === s.link)?.label || "Unassigned"} ·{" "}
            {(s.seconds / 60).toFixed(1)} min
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
  return (
    <>
      <Heading title="Study" />
      <div className="split study-layout">
        <div className="stack">
          <section className="stack">
            <h2>{hours(db, today).toFixed(2)} h studied today</h2>
            <Field
              type="number"
              label="Daily target (hours)"
              value={db.plans[today]?.study ?? db.settings.study}
              min="0"
              onChange={(v) =>
                update(
                  (b) =>
                    ((b.plans[today] ??= {}).study =
                      v === "" ? "" : Math.max(0, Math.min(24, +v))),
                )
              }
            />

            {!db.subjects.length && (
              <div className="empty-inline">
                <p>
                  Organize your syllabus by subject, module, and topic — track
                  revision, PYQs, and exam countdowns in one place.
                </p>
                <Button
                  className="outline mini-btn mt-2"
                  onClick={() =>
                    update((b) =>
                      b.subjects.push({
                        id: id(),
                        title: "Sample Subject",
                        modules: [],
                      }),
                    )
                  }
                >
                  Try with a sample subject
                </Button>
              </div>
            )}
            <Quick
              placeholder="Add subject"
              add={(title) =>
                update((b) => b.subjects.push({ id: id(), title, modules: [] }))
              }
            />
          </section>
          {db.subjects.map((s, i) => {
            const topics = s.modules.flatMap((m) => m.topics),
              done = topics.filter((t) => t.done).length;
            const change = (fn) => update((b) => fn(b.subjects[i]));
            return (
              <section key={s.id} className="stack">
                <h2>{s.title}</h2>
                <p>
                  {done}/{topics.length} topics ·{" "}
                  {topics.length ? Math.round((done / topics.length) * 100) : 0}
                  %
                </p>
                <progress value={done} max={topics.length || 1} />
                <Field
                  label="Exam date"
                  type="date"
                  value={s.exam}
                  onChange={(v) => change((x) => (x.exam = v))}
                />
                {s.exam && (
                  <p>
                    {diff(s.exam, today) === 0
                      ? "Exam today"
                      : diff(s.exam, today) > 0
                        ? diff(s.exam, today) + " days left"
                        : "Exam passed"}
                  </p>
                )}
                {s.modules.map((m, j) => (
                  <div key={m.id}>
                    <h3 className="mb-2">{m.title}</h3>
                    {m.topics.map((t, k) => (
                      <div key={t.id} className="item">
                        <h3>{t.title}</h3>
                        <div className="row wrap mt-2">
                          {["done", "revised", "PYQs"].map((f) => (
                            <label className="row" key={f}>
                              <Tick
                                label={f}
                                done={t[f]}
                                onClick={() =>
                                  change(
                                    (x) => (x.modules[j].topics[k][f] = !t[f]),
                                  )
                                }
                              />
                              {f}
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                    <Quick
                      placeholder="Add topic"
                      add={(title) =>
                        change((x) =>
                          x.modules[j].topics.push({ id: id(), title }),
                        )
                      }
                    />
                  </div>
                ))}
                <Quick
                  placeholder="Add module"
                  add={(title) =>
                    change((x) =>
                      x.modules.push({ id: id(), title, topics: [] }),
                    )
                  }
                />
              </section>
            );
          })}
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
      {!db.goals.length && (
        <section className="mb-4 empty-inline">
          <p>
            Set measurable targets — like finishing 20 practice problems or
            reading 4 chapters — with milestones and linked tasks.
          </p>
          <Button
            className="outline mini-btn mt-2"
            onClick={() =>
              update((b) =>
                b.goals.push({
                  id: id(),
                  title: "Complete first weekly target",
                  start: today,
                  end: today,
                  category: b.settings.category,
                  period: "Weekly",
                  target: 5,
                  current: 0,
                  milestones: [],
                  links: [],
                }),
              )
            }
          >
            Add a sample goal
          </Button>
        </section>
      )}
      <section className="mb-4">
        <Quick
          placeholder="Add a goal"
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
                <h2>
                  {g.title} · {pct}%
                </h2>
                <Button
                  title="Delete goal"
                  className="ml-auto"
                  icon={Trash2}
                  onClick={() => remove(update, (b) => b.goals.splice(i, 1))}
                />
              </div>
              <progress value={pct} max="100" />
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
                placeholder="Add milestone"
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
