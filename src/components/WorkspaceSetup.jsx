import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button, Field, DashboardOptions } from "./ui";
import { targets } from "../pages/Day";
function Choices({ label, choices, selected, set }) {
  const [extra, change] = useState("");
  function add() {
    const title = extra.trim();
    if (title && !selected.includes(title)) set([...selected, title]);
    change("");
  }
  return (
    <div>
      <div className="row wrap my-3">
        {[...new Set([...choices, ...selected])].map((x) => (
          <Button
            key={x}
            className="choice"
            aria-pressed={selected.includes(x)}
            onClick={() =>
              set(
                selected.includes(x)
                  ? selected.filter((y) => x !== y)
                  : [...selected, x],
              )
            }
          >
            {selected.includes(x) ? <Check /> : <Plus />}
            {x}
          </Button>
        ))}
      </div>
      <div className="row">
        <label className="field grow">
          {label === "Categories" ? "Custom category" : "Custom habit"}
          <input
            placeholder={
              label === "Categories"
                ? "e.g. Hobbies"
                : "e.g. Read for 15 minutes"
            }
            aria-label={
              label === "Categories" ? "Custom category" : "Custom habit"
            }
            maxLength={100}
            value={extra}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
        </label>
        <Button className="outline self-end" onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}
export default function WorkspaceSetup({
  base,
  first,
  setFirst,
  goal,
  setGoal,

  habits,
  choose,
  categories,
  select,
  settings,
  set,
}) {
  const field = (k) => ({
    value: settings[k],
    onChange: (v) => set({ ...settings, [k]: v }),
  });
  return (
    <>
      <Field
        label="Goal for today"
        placeholder="What would make today feel productive?"
        value={goal}
        onChange={setGoal}

        maxLength={120}
      />
      <details className="setup" open>
        <summary>Choose habits ({habits.length})</summary>
        <p>If you enter a goal, these habits will be linked to it.</p>
        <Button
          className="accent my-2"
          onClick={() =>
            choose([
              ...new Set([...base.habits.map((x) => x.title), ...habits]),
            ])
          }
        >
          Select all seven
        </Button>
        <Choices
          label="Habits"
          choices={base.habits.map((x) => x.title)}
          selected={habits}
          set={choose}
        />
      </details>

      <Field
        label="First task for today"
        placeholder="e.g. Plan meals for the week"
        value={first}
        onChange={setFirst}

        maxLength={200}
      />
      <Field
        label="Focus target (hours)"
        placeholder="Optional"
        type="number"
        min="0"
        max="24"
        step="any"

        {...field("study")}
      />
      <details className="setup">
        <summary>Choose categories ({categories.length})</summary>
        <p>Your first pick becomes the default. Leave empty to use Other.</p>
        <Choices
          label="Categories"
          choices={base.categories}
          selected={categories}
          set={select}
        />
      </details>
      <DashboardOptions
        settings={settings}
        change={(k, v) => set({ ...settings, [k]: v })}
      />
      <details className="setup">
        <summary>Daily targets & preferences</summary>
        <div className="grid2 mt-3">
          {targets
            .filter(([k]) => k !== "study")
            .map(([k, label, type]) => (
              <Field
                key={k}
                label={label}
                type={type || "number"}
                min={type ? undefined : 0}
                max={type ? undefined : k === "exercise" ? 1440 : 24}
                step={type ? undefined : "any"}
                {...field(k)}
              />
            ))}
          <Field
            label="Week starts"
            options={["Monday", "Sunday"]}
            {...field("week")}
          />
          <Field
            label="Streak threshold (%)"
            required
            type="number"
            min={1}
            max={100}
            {...field("threshold")}
          />
          <Field
            label="Focus minutes"
            type="number"
            required
            min={1}
            max={1440}
            {...field("duration")}
          />
        </div>
      </details>
    </>
  );
}
