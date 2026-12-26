import { useState, useEffect } from "react";
import { useTheme } from "../hooks/useTheme";
import { Button, Field } from "./ui";
import WorkspaceSetup from "./WorkspaceSetup";
import { blankTask } from "./Tasks";
import { advance, clock, fresh, id } from "../services/model";
import { save, accountName } from "../services/accounts";
import { hasLegacy, readLegacy } from "../services/storage";

export default function Personalize({ account, open, exit }) {
  const [legacy] = useState(hasLegacy);
  const [restore, keep] = useState(false);
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [base] = useState(fresh);
  const [goal, setGoal] = useState(""),
    [first, setFirst] = useState("");
  const [settings, set] = useState(account.settings),
    [habits, choose] = useState([]),
    [categories, select] = useState([]);
  const field = (k) => ({
    value: settings[k],
    onChange: (v) => set({ ...settings, [k]: v }),
  });
  const { zone, theme } = settings;
  useTheme(theme);
  useEffect(() => window.scrollTo(0, 0), []);
  async function finish(intent) {
    if (busy) return;
    wait(true);
    try {
      const db = intent === "legacy" ? readLegacy() : fresh();
      db.settings.name = account.settings.name;
      if (intent === "skip") {
        db.settings = { ...account.settings };
        db.habits = [];
        db.categories = ["Other"];
        db.settings.category = "Other";
      }
      if (intent === "custom") {
        db.habits = habits.map(
          (title) =>
            base.habits.find((h) => h.title === title) || { title, id: id() },
        );
        db.categories = categories.length ? categories : ["Other"];
        db.settings = { ...settings, category: db.categories[0] };
        const date = clock(zone).today;
        const task = first.trim()
          ? { ...blankTask(db, date), title: first.trim(), priority: "High" }
          : null;
        if (task) db.tasks.push(task);
        if (goal.trim()) {
          db.plans[date] = { priorities: [goal.trim(), "", ""] };
          db.goals.push({
            id: id(),
            title: goal.trim(),
            start: date,
            end: date,
            period: "Daily",
            category: db.settings.category,
            target: 1,
            current: 0,
            milestones: [],
            links: task ? [task.id] : [],
          });
        }
      }

      advance(db, clock(db.settings.zone).today);
      await save(db);
      open(db);
    } catch (e) {
      warn(e.message);
      wait(false);
    }
  }
  return (
    <div className="account">
      <div className="account-box">
        <div className="brand">
          <img src="/icon.svg" alt="" />
          DDC
        </div>
        <section>
          <div className="row wrap mb-3">
            <strong className="accent grow">
              Signed in as @{accountName()}
            </strong>
            <Button disabled={busy} onClick={exit}>
              Sign out
            </Button>
          </div>
          <h1>Set up your workspace</h1>
          <p>
            Your account is saved. Personalize it now or start with the
            defaults.
          </p>
          <Button
            className="accent mt-2"
            disabled={busy}
            onClick={() => finish("skip")}
          >
            Skip for now
          </Button>
          <form
            className="stack mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              finish(restore ? "legacy" : "custom");
            }}
            onInvalid={(e) => {
              const parent = e.target.closest("details");
              if (parent) parent.open = true;
            }}
          >
            {legacy && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={restore}
                  onChange={(e) => keep(e.target.checked)}
                />
                Copy previous DDC data and use its setup
              </label>
            )}
            {restore && (
              <p className="text-xs">
                The original unencrypted copy remains until you choose Delete
                old data.
              </p>
            )}

            {!restore && (
              <>
                {" "}
                <div className="grid2">
                  <Field
                    label="Theme"
                    options={["System", "Light", "Dark"]}
                    {...field("theme")}
                  />
                  <Field
                    label="Timezone"
                    options={[
                      ...new Set([
                        zone,
                        "Asia/Kolkata",
                        "UTC",
                        ...(Intl.supportedValuesOf?.("timeZone") ?? []),
                      ]),
                    ]}
                    {...field("zone")}
                  />
                </div>
                <WorkspaceSetup
                  {...{ goal, setGoal, first, setFirst }}
                  {...{
                    base,
                    habits,
                    choose,
                    categories,
                    select,
                    settings,
                    set,
                  }}
                />
              </>
            )}
            {error && (
              <p role="alert" className="danger">
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Saving…"
                : restore
                  ? "Import and open Today"
                  : "Save and open Today"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
