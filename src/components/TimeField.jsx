import { useState, useRef, useEffect, useId } from "react";
import { Clock } from "lucide-react";

export const normalizeTime = (value) => {
  const s = String(value || "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return s;
  const h = Number(m[1]),
    min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return s;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
};

export const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) =>
  String(i * 5).padStart(2, "0"),
);

export function TimeField({
  label,
  name,
  value,
  defaultValue,
  onChange,
  placeholder = "00:00",
  align,
  required,
}) {
  const inputId = useId();
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue || "");
  const current = controlled ? value ?? "" : inner;
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const norm = isTime(normalizeTime(current)) ? normalizeTime(current) : "";
  const [curH, curM] = norm ? norm.split(":") : ["09", "00"];

  const commit = (next) => {
    if (!controlled) setInner(next);
    onChange?.(next);
  };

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
          value={current}
          onChange={(e) => commit(e.target.value)}
          onBlur={() => {
            const cleaned = normalizeTime(current);
            if (cleaned !== current) commit(cleaned);
          }}
          maxLength={5}
          autoComplete="off"
          required={required}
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
                    onClick={() => commit(`${h}:${curM}`)}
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
                      commit(`${curH}:${m}`);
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
