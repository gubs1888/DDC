import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "./ui";
import { TimeField, normalizeTime, isTime } from "./TimeField";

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
          required
        />
        <TimeField
          label="To"
          name="to"
          placeholder="10:00"
          defaultValue={initial?.to}
          align="right"
          required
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
