import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Plus,
  Repeat2,
  Trash2,
} from "lucide-react";
import { Button, Field, Modal, Quick, Tick, useApp } from "./ui";
import { id, tasksOn } from "../services/model";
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
  const existing = db.tasks.some((item) => item.id === t.id);
  function submit(e) {
    e.preventDefault();
    if (!t.title.trim()) return alert("Enter a task name.");
    update((b) => {
      if (!b.categories.includes(t.category)) b.categories.push(t.category);
      if (existing) b.tasks[b.tasks.findIndex((x) => x.id === t.id)] = t;
      else b.tasks.push(t);
    });
    close();
  }
  return (
    <Modal title={existing ? "Edit task" : "Add task"} close={close}>
      <form onSubmit={submit} className="stack">
        <Field
          label="Task name"
          placeholder="What needs doing?"
          {...field("title")}
          autoFocus
          required
          maxLength={240}
        />
        <div className="grid2">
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
        <h3>Subtasks</h3>
        {t.subs.map((s, i) => (
          <div className="row" key={i}>
            <input
              required
              aria-label={"Subtask " + (i + 1)}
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
          {existing && (
            <Button
              className="danger"
              icon={Trash2}
              onClick={() => {
                if (confirm("Delete task?")) {
                  update((b) => {
                    b.tasks = b.tasks.filter((x) => x.id !== t.id);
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
            Save task
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function Tasks({ date }) {
  const { db, update, editTask, today } = useApp();
  const [filter, setFilter] = useState("All"),
    [show, toggle] = useState(true);
  const all = tasksOn(db, date);
  const list = all.filter((t) => filter === "All" ||
    (filter === "Pending" && !t.done && !t.missed) ||
    (filter === "Completed" && t.done));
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
              {t.category}
              {t.minutes > 0 ? " · " + t.minutes + "m" : ""}
              {t.routine && <Repeat2 size={14} />}
              {t.missed && " · Missed"}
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
        label="Add a task"
        add={(title) => {
          update((b) => b.tasks.push({ ...blankTask(b, date), title }));
          setFilter("All");
        }}
      />
      <div className="filters">
        {["All", "Pending", "Completed"].map(
          (f) => (
            <Button
              key={f}
              className={filter === f ? "active" : ""}
              onClick={() => setFilter(f)}
            >
              {f}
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
              ? "Add a task to get started."
              : "Try another filter."}
          </p>
          <Button
            className="outline mt-3"
            onClick={() =>
              filter === "All" ? editTask({ date }) : setFilter("All")
            }
          >
            {filter === "All" ? "Add a task" : "Show all tasks"}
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
