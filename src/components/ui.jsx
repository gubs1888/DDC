import React, { createContext, useContext, useEffect, useRef } from "react";
import { Check, X, Plus } from "lucide-react";
import { TimeField } from "./TimeField";
export const Context = createContext(null),
  useApp = () => useContext(Context);
export function Button({ icon: Icon, children, ...props }) {
  return (
    <button type="button" {...props}>
      {Icon && <Icon />}
      {children}
    </button>
  );
}
export function Tick({ done, onClick, label }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!done}
      aria-label={label}
      className={"tick " + (done ? "checked" : "")}
      onClick={onClick}
    >
      {done && <Check />}
    </button>
  );
}
export function Field({
  label,
  value,
  onChange,
  options,
  type = "text",
  ...props
}) {
  if (type === "time" && !options) {
    return (
      <TimeField
        label={label}
        value={value ?? ""}
        onChange={onChange}

        align={label === "Bedtime" ? "right" : undefined}
        required={props.required}
      />
    );
  }
  const attr = {
    value: value ?? "",
    onChange: (e) => onChange(e.target.value),
    ...props,
  };
  return (
    <label className="field">
      {label}
      {options ? (
        <select {...attr}>
          {options.map((o) => (
            <option key={o.value ?? o} value={o.value ?? o}>
              {o.label ?? o}
            </option>
          ))}
        </select>
      ) : (
        <input type={type} {...attr} />
      )}
    </label>
  );
}
export function Quick({ label, add, children, hidePlaceholder = false }) {
  const inputId = React.useId();
  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <form
        className="quick"
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.target.elements.namedItem("item");
          if (input.value.trim()) {
            add(input.value.trim());
            input.value = "";
          }
        }}
      >
        <Plus />
        <input
          name="item"
          placeholder={
            hidePlaceholder ? undefined : label === "Add a task" || label === "First task"
              ? "What needs doing?"
              : label === "New habit"
                ? "e.g. Take a walk"
                : label === "Add a goal"
                  ? "e.g. Read a book this month"
                  : "Enter a name"
          }
          id={inputId}

          required
          maxLength={240}
        />
        {children}
        <button aria-label="Submit" className="enter">
          ↵
        </button>
      </form>
    </div>
  );
}
export function Modal({ title, children, close }) {
  const ref = useRef();
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <div className="row mb-4">
        <h2>{title}</h2>
        <Button
          className="ml-auto"
          icon={X}
          aria-label="Close"
          onClick={close}
        />
      </div>
      {children}
    </dialog>
  );
}
export function Heading({ title, subtitle, children }) {
  const { PageIcon } = useApp();
  return (
    <div className="row wrap mb-5 page-head">
      <div className="page-title mr-auto">
        <h1><PageIcon aria-hidden="true" />{title}</h1>
        {subtitle && <span className="page-sub">{subtitle}</span>}
      </div>
      {children}
    </div>
  );
}
export function remove(update, fn) {
  if (confirm("Delete this item?")) update(fn);
}

export function DashboardOptions({ settings, change }) {
  const labels = {
    summary: "Progress overview",
    discipline: "Daily discipline",
    reflection: "Evening reflection",
  };
  return (
    <details className="setup">
      <summary>Customize Today</summary>
      <p>Tasks always stay visible. Choose which other sections appear.</p>
      {Object.entries(labels).map(([k, title]) => (
        <label className="row mt-3" key={k}>
          <input
            type="checkbox"
            className="w-4 h-4 accent-[var(--accent)]"
            checked={settings["show_" + k] !== false}
            onChange={(e) => change("show_" + k, e.target.checked)}
          />
          {title}
        </label>
      ))}
    </details>
  );
}
