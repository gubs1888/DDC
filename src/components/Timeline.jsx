import { useState, useRef, useEffect, useId } from "react";
import { Pencil, Trash2, Clock } from "lucide-react";
import { Button } from "./ui";

const normalizeTime = (value) => {
  const s = String(value || "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return s;
  const h = Number(m[1]),
    min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return s;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
};

const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) =>
  String(i * 5).padStart(2, "0"),
);

function TimeField({ label, name, defaultValue, placeholder, align }) {
  const inputId = useId();
  const [val, setVal] = useState(defaultValue || "");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const norm = isTime(normalizeTime(val)) ? normalizeTime(val) : "";
  const [curH, curM] = norm ? norm.split(":") : ["09", "00"];

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target))
        setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="field" ref={wrapRef}>
      <label htmlFor={inputId}>{label}</label>
      <div className="time-wrap">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          name={name}
          className="time-input"
          placeholder={placeholder}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={() => setVal(normalizeTime(val))}
          maxLength={5}
          autoComplete="off"
          required
        />
        <button
          type="button"
          className="time-btn"
          aria-label={`Choose ${label.toLowerCase()} time`}
          aria-expanded={open}
          onClick={() => setOpen((x) => !x)}
        >
          <Clock />
        </button>
        {open && (
          <div
            className={align === "right" ? "time-pop right" : "time-pop"}
            role="dialog"
            aria-label={`${label} picker`}
          >
            <div className="time-col">
              <span className="time-col-head">Hr</span>
              <div className="time-list">
                {HOURS.map((h) => (
                  <button
                    type="button"
                    key={h}
                    className={curH === h ? "selected" : ""}
                    onClick={() => setVal(`${h}:${curM}`)}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>
            <div className="time-col">
              <span className="time-col-head">Min</span>
              <div className="time-list">
                {MINUTES.map((m) => (
                  <button
                    type="button"
                    key={m}
                    className={curM === m ? "selected" : ""}
                    onClick={() => {
                      setVal(`${curH}:${m}`);
                      setOpen(false);
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BlockForm({ initial, save, cancel }) {
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);
  return (
    <form
      key={formKey}
      className="stack block-form"
      onSubmit={(event) => {
        event.preventDefault();
        const block = Object.fromEntries(new FormData(event.target));
        block.title = block.title.trim();
        block.from = normalizeTime(block.from);
        block.to = normalizeTime(block.to);
        if (!isTime(block.from) || !isTime(block.to)) {
          setError("Use 24-hour time (HH:MM), e.g. 09:00.");
          return;
        }
        const issue = save(block);
        setError(issue);
        if (!issue) {
          event.target.reset();
          setFormKey((k) => k + 1);
        }
      }}
    >
      <label className="field">
        Activity
        <input
          name="title"
          aria-label="Activity"
          placeholder="Activity"
          defaultValue={initial?.title}
          maxLength={160}
          required
        />
      </label>
      <div className="grid2">
        <TimeField
          label="From"
          name="from"
          placeholder="09:00"
          defaultValue={initial?.from}
        />
        <TimeField
          label="To"
          name="to"
          placeholder="10:00"
          defaultValue={initial?.to}
          align="right"
        />
      </div>
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button className="outline">
          {initial ? "Save block" : "Add block"}
        </button>
        {initial && <Button onClick={cancel}>Cancel</Button>}
      </div>
    </form>
  );
}

export function Timeline({ blocks, wake, bed, change }) {
  const [editing, setEditing] = useState(null);
  const mins = (t) => +t.slice(0, 2) * 60 + Number(t.slice(3));
  function save(x, index) {
    const other = blocks.filter((_, i) => i !== index);
    if (!x.title) return "Name the activity.";
    if (x.from >= x.to)
      return "End time must follow start time on the same date.";
    const conflict = other.find((y) => x.from < y.to && x.to > y.from);
    if (conflict)
      return (
        "Overlaps " +
        conflict.title +
        " (" +
        conflict.from +
        "–" +
        conflict.to +
        ")."
      );
    change([...other, x].sort((a, b) => a.from.localeCompare(b.from)));
    setEditing(null);
    return "";
  }
  const gap = (start, end) =>
    start && end && start < end ? (
      <small>
        {start} – {end} · Free
      </small>
    ) : null;
  return (
    <>
      <div className="timeline">
        {(wake || bed) && (
          <small>
            {[wake && `Wake ${wake}`, bed && `Sleep ${bed}`]
              .filter(Boolean)
              .join(" · ")}
          </small>
        )}
        {!blocks.length && (
          <p>Give your first study session a start and end time.</p>
        )}
        {blocks.map((b, i) => (
          <div key={b.from}>
            {gap(blocks[i - 1]?.to ?? wake, b.from)}
            <div
              className="row slot"
              style={{
                minHeight: Math.min(160, 48 + (mins(b.to) - mins(b.from)) / 2),
              }}
            >
              <div className="grow">
                <strong>{b.title}</strong>
                <small>
                  {b.from} – {b.to} · {mins(b.to) - mins(b.from)} min
                </small>
              </div>
              <Button
                title="Edit block"
                icon={Pencil}
                onClick={() => setEditing(i)}
              />
              <Button
                title="Remove block"
                icon={Trash2}
                onClick={() => {
                  setEditing(null);
                  change(blocks.filter((_, j) => j !== i));
                }}
              />
            </div>
            {editing === i && (
              <BlockForm
                initial={b}
                save={(x) => save(x, i)}
                cancel={() => setEditing(null)}
              />
            )}
          </div>
        ))}
        {blocks.length > 0 && gap(blocks.at(-1).to, bed)}
      </div>
      {editing === null && <BlockForm save={(x) => save(x, -1)} />}
    </>
  );
}
