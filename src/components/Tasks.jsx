import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Flag,
  Plus,
  Repeat2,
  Trash2,
  ArrowRight,
  Archive,
} from "lucide-react";
import { Button, Field, Modal, Quick, Tick, useApp } from "./ui";
import {
  id,
  shift,
  instance,
  materialize,
  tasksOn,
  occurs,
  valid,
} from "../services/model";
const priorities = ["High", "Medium", "Low"];
export const blankTask = (db, date) => ({
  id: id(),
  date,
  title: "",
  priority: "Medium",
  minutes: "",
  deadline: "",
  category: db.settings.category,
  subs: [],
  repeat: "Once",
  days: [],
  interval: 2,
  enabled: true,
});
export function TaskDialog({ edit, close }) {
  const { db, today, update } = useApp();
  const [t, set] = useState(() => ({ ...blankTask(db, today), ...edit }));
  const field = (k) => ({
    value: t[k],
    onChange: (v) => set({ ...t, [k]: v }),
  });
  const routine = db.routines.some((r) => r.id === t.id),
    existing = db.tasks.some((r) => r.id === t.id),
    virtual = t.routine && !existing;
  function submit(e) {
    e.preventDefault();
    if (!valid(t.date) || (t.deadline && !valid(t.deadline)))
      return alert("Choose a valid date.");
    if (!t.title.trim() || (t.repeat === "Specific days" && !t.days.length))
      return alert("Enter a title and select any required days.");
    update((b) => {
      if (!b.categories.includes(t.category)) b.categories.push(t.category);
      if (t.repeat === "Once") {
        if (existing) b.tasks[b.tasks.findIndex((x) => x.id === t.id)] = t;
        else b.tasks.push(t);
      } else {
        if (routine) b.routines[b.routines.findIndex((x) => x.id === t.id)] = t;
        else b.routines.push({ ...t, id: existing ? id() : t.id });
        const r = routine ? t : b.routines.at(-1);
        if (existing) {
          // Preserve links to the original task when converting it to a series.
          const original = b.tasks.find((x) => x.id === t.id);
          Object.assign(original, t, { repeat: "Once" });
          if (occurs(r, t.date)) {
            const occurrence = instance(r, t.date);
            original.id = occurrence.id;
            original.routine = r.id;
            for (const goal of b.goals)
              goal.links = goal.links.map((link) =>
                link === t.id ? original.id : link,
              );
            for (const session of b.sessions)
              if (session.link === t.id) session.link = original.id;
            if (b.timer?.link === t.id) b.timer.link = original.id;
          }
        }
        materialize(b, today);
        if (!routine && !existing && t.date < today && occurs(r, t.date))
          b.tasks.push(instance(r, t.date));
      }
    });
    close();
  }
  return (
    <Modal
      title={
        routine
          ? "Edit routine"
          : existing || virtual
            ? "Edit task"
            : "Add task"
      }
      close={close}
    >
      <form onSubmit={submit} className="stack">
        <Field
          label="Task name"
          {...field("title")}
          autoFocus
          required
          maxLength={240}
        />
        <div className="grid2">
          <Field
            label={t.repeat === "Once" ? "Scheduled date" : "Starts"}
            type="date"
            required
            {...field("date")}
          />
          <Field label="Deadline" type="date" {...field("deadline")} />
          <Field label="Priority" options={priorities} {...field("priority")} />
          <Field
            label="Estimate (min)"
            type="number"
            min="0"
            max="1440"
            {...field("minutes")}
          />
          <Field
            label="Category"
            options={[...new Set([...db.categories, t.category])]}
            {...field("category")}
          />
          <Button
            className="outline self-end"
            icon={Plus}
            onClick={() => {
              const c = prompt("Category name")?.trim();
              if (c) field("category").onChange(c);
            }}
          >
            New category
          </Button>
        </div>
        {!t.routine && !t.done && (
          <Field
            label="Repeat"
            options={[
              ...(routine ? [] : ["Once"]),
              "Daily",
              "Weekdays",
              "Weekends",
              "Specific days",
              "Every N days",
            ]}
            {...field("repeat")}
          />
        )}
        {t.repeat === "Every N days" && (
          <Field
            label="Interval in days"
            required
            type="number"
            min="1"
            {...field("interval")}
          />
        )}
        {t.repeat === "Specific days" && (
          <div className="row wrap">
            {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((d, i) => (
              <Button
                key={d}
                className={t.days.includes(i) ? "primary" : "outline"}
                onClick={() =>
                  field("days").onChange(
                    t.days.includes(i)
                      ? t.days.filter((n) => n !== i)
                      : [...t.days, i],
                  )
                }
              >
                {d}
              </Button>
            ))}
          </div>
        )}
        {t.routine && <p>Changes apply to this occurrence only.</p>}
        {routine && (
          <p>Changes apply to future dates. Existing occurrences are kept.</p>
        )}
        <h3>Subtasks</h3>
        {t.subs.map((s, i) => (
          <div className="row" key={i}>
            <input
              required
              value={s.title}
              onChange={(e) =>
                field("subs").onChange(
                  t.subs.map((a, j) =>
                    i === j ? { ...a, title: e.target.value } : a,
                  ),
                )
              }
            />
            <Button
              icon={Trash2}
              aria-label="Remove subtask"
              onClick={() =>
                field("subs").onChange(t.subs.filter((_, j) => j !== i))
              }
            />
          </div>
        ))}
        <Button
          icon={Plus}
          className="outline"
          onClick={() => field("subs").onChange([...t.subs, { title: "" }])}
        >
          Add subtask
        </Button>
        <div className="row wrap">
          {(existing || virtual) && (
            <Button
              className="danger"
              icon={Trash2}
              onClick={() => {
                if (confirm("Delete task?")) {
                  update((b) => {
                    if (t.routine) {
                      if (virtual) b.tasks.push({ ...t, deleted: true });
                      else b.tasks.find((x) => x.id === t.id).deleted = true;
                    } else b.tasks = b.tasks.filter((x) => x.id !== t.id);
                    for (const g of b.goals)
                      g.links = g.links.filter((x) => x !== t.id);
                  });
                  close();
                }
              }}
            >
              Delete
            </Button>
          )}
          {existing && !t.done && (
            <Button
              onClick={() => {
                update(
                  (b) =>
                    (b.tasks.find((x) => x.id === t.id).missed = !t.missed),
                );
                close();
              }}
            >
              {t.missed ? "Reopen" : "Mark missed"}
            </Button>
          )}
          <button className="primary ml-auto">
            Save {t.repeat === "Once" ? "task" : "routine"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function Routines() {
  const { db, update, editTask, today } = useApp();
  return (
    <section>
      <div className="row">
        <h2 className="mr-auto">Routines</h2>
        <Button
          icon={Plus}
          onClick={() => editTask({ date: today, repeat: "Daily" })}
        >
          New routine
        </Button>
      </div>
      <p>Each routine adds a recurring task with optional subtasks.</p>
      {db.routines.map((r, i) => (
        <div key={r.id} className="item row wrap">
          <Button className="mr-auto" onClick={() => editTask(r)}>
            {r.title} · {r.repeat}
          </Button>
          {r.archived ? (
            "Archived"
          ) : (
            <>
              <Button
                onClick={() =>
                  update((b) => {
                    b.routines[i].enabled = !r.enabled;
                    materialize(b, today);
                  })
                }
              >
                {r.enabled ? "Disable" : "Enable"}
              </Button>
              <Button
                title="Archive routine"
                icon={Archive}
                onClick={() => update((b) => (b.routines[i].archived = true))}
              />
            </>
          )}
        </div>
      ))}
    </section>
  );
}
export function projected(db, date) {
  return [
    ...tasksOn(db, date),
    ...db.routines
      .filter(
        (r) =>
          occurs(r, date) && !db.tasks.some((t) => t.id === r.id + "@" + date),
      )
      .map((r) => instance(r, date)),
  ];
}
export function Tasks({ date }) {
  const { db, update, editTask, today } = useApp();
  const [filter, setFilter] = useState("All"),
    [show, toggle] = useState(true);
  const all = date > today ? projected(db, date) : tasksOn(db, date);
  const overdue = (t) => !t.done && !t.missed && (t.deadline || t.date) < today;
  const list =
    filter === "Overdue"
      ? db.tasks.filter((t) => !t.deleted && overdue(t))
      : all.filter(
          (t) =>
            filter === "All" ||
            (filter === "Pending" && !t.done && !t.missed) ||
            (filter === "Completed" && t.done) ||
            (filter === "High priority" && t.priority === "High"),
        );
  const pending = list.filter((t) => !t.done),
    completed = list.filter((t) => t.done);
  function change(t, fn) {
    update((b) => {
      let x = b.tasks.find((a) => a.id === t.id);
      if (!x) {
        x = structuredClone(t);
        b.tasks.push(x);
      }
      fn(x, b);
    });
  }
  function render(t, i) {
    const move = (n) =>
      change(t, (x, b) => {
        materialize(b, date);
        const j = b.tasks.indexOf(x),
          k = b.tasks.findIndex((y) => y.id === pending[i + n].id);
        if (k >= 0) [b.tasks[j], b.tasks[k]] = [b.tasks[k], b.tasks[j]];
      });
    return (
      <div className="item" key={t.id}>
        <div className="row">
          <Tick
            done={t.done}
            label={t.title}
            onClick={() =>
              change(t, (x) => {
                x.done = !x.done;
                x.missed = false;
              })
            }
          />
          <button className="task flex-1" onClick={() => editTask(t)}>
            <span className={t.done ? "line-through opacity-60" : ""}>
              {t.title}
            </span>
            <small>
              <Flag size={13} className={t.priority} aria-label={t.priority} />
              {t.category}
              {t.minutes > 0 ? " · " + t.minutes + "m" : ""}
              {t.routine && <Repeat2 size={14} />}
              {t.missed && " · Missed"}
              {(t.deadline || overdue(t)) && (
                <span className={overdue(t) ? "danger" : ""}>
                  Due {t.deadline || t.date}
                </span>
              )}
            </small>
          </button>
          {!t.done && (
            <div className="row actions">
              {i > 0 && (
                <Button
                  icon={ArrowUp}
                  title="Move up"
                  onClick={() => move(-1)}
                />
              )}
              {i < pending.length - 1 && (
                <Button
                  icon={ArrowDown}
                  title="Move down"
                  onClick={() => move(1)}
                />
              )}
              {date <= today && (
                <Button
                  icon={ArrowRight}
                  title={t.date < today ? "Carry to today" : "Move to tomorrow"}
                  onClick={() =>
                    change(t, (x) => {
                      x.date = t.date < today ? today : shift(today, 1);
                      x.missed = false;
                    })
                  }
                />
              )}
            </div>
          )}
        </div>
        {t.subs.map((s, j) => (
          <div className="row ml-7 mt-2" key={j}>
            <Tick
              label={s.title}
              done={s.done}
              onClick={() => change(t, (x) => (x.subs[j].done = !s.done))}
            />
            {s.title}
          </div>
        ))}
      </div>
    );
  }
  return (
    <section className="tasks">
      <div className="row mb-4">
        <h2 className="mr-auto">
          {date === today ? "Today’s tasks" : "Tasks"}{" "}
          <span className="count">{all.length}</span>
        </h2>
        <Button
          title="Add task with details"
          icon={Plus}
          onClick={() => editTask({ date })}
        />
      </div>
      <Quick
        placeholder="Add a task…"
        add={(title) => {
          update((b) => b.tasks.push({ ...blankTask(b, date), title }));
          setFilter("All");
        }}
      >
        <Button
          icon={CalendarDays}
          title="Schedule a task"
          onClick={(e) =>
            editTask({
              date,
              title: e.currentTarget.form.elements.namedItem("item").value,
            })
          }
        />
      </Quick>
      <div className="filters">
        {["All", "Pending", "Completed", "Overdue", "High priority"].map(
          (f) => (
            <Button
              key={f}
              className={filter === f ? "active" : ""}
              onClick={() => setFilter(f)}
            >
              {f}
              {f === "Overdue" && db.tasks.some((t) => !t.deleted && overdue(t))
                ? " •"
                : ""}
            </Button>
          ),
        )}
      </div>
      {pending.map(render)}
      {!list.length && (
        <div className="empty">
          <h3>{filter === "All" ? "No tasks yet" : "No matching tasks"}</h3>
          <p>
            {filter === "All"
              ? "Try “Review lecture notes” in the field above."
              : "Try another filter."}
          </p>
          <Button
            className="outline mt-3"
            onClick={() =>
              filter === "All" ? editTask({ date }) : setFilter("All")
            }
          >
            {filter === "All" ? "Plan a task" : "Show all tasks"}
          </Button>
        </div>
      )}
      {!!completed.length && (
        <>
          <Button
            className="mt-4"
            icon={show ? ChevronDown : ChevronRight}
            onClick={() => toggle(!show)}
          >
            Completed ({completed.length})
          </Button>
          {show && completed.map(render)}
        </>
      )}
    </section>
  );
}
