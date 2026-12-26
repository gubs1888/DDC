import Privacy from "../components/Privacy";
import { useState } from "react";
import {
  accountName,
  deleteAccount,
  passwordless,
  protectAccount,
} from "../services/accounts";
import { Modal, DashboardOptions } from "../components/ui";
import { Link, useNavigate } from "react-router-dom";
import { Field, Button, useApp, Heading } from "../components/ui";
import { targets } from "./Day";
import { useCases, applyUseCase } from "../config/useCases";
import { fresh, OPTIONAL_TARGETS } from "../services/model";
import { validate, backup } from "../services/storage";
export default function Settings() {
  const { db, today, update, replace, exit } = useApp(),
    navigate = useNavigate(),
    s = db.settings;
  const [deleting, toggle] = useState(false),
    [protecting, setProtecting] = useState(false),
    [newUser, setNewUser] = useState(accountName()),
    [newPass, setNewPass] = useState(""),
    [protectMsg, setProtectMsg] = useState(""),
    [statusMsg, setStatusMsg] = useState(""),
    [password, pass] = useState(""),
    [message, warn] = useState("");
  function field(k, label, options, type = "text", min = 0, max = 1440) {
    return (
      <Field
        key={k}
        label={label}
        options={options}
        type={type}
        min={min}
        max={max}
        step="any"
        value={s[k]}
        onChange={(v) =>
          update(
            (b) =>
              (b.settings[k] =
                type === "number"
                  ? v === "" && OPTIONAL_TARGETS.includes(k)
                    ? ""
                    : Math.max(min, Math.min(max, +v))
                  : v),
          )
        }
      />
    );
  }
  async function restore(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = validate(JSON.parse(await file.text()));
      if (data.setupPending) throw Error("Incomplete workspace");
      if (
        confirm(
          "Replace current records with this backup? A copy of the current data will download first.",
        )
      ) {
        backup(db);
        replace(data);
      }
    } catch {
      alert("Invalid backup. Your current records were kept.");
    }
  }
  async function remind() {
    if (
      !s.notify &&
      (!("Notification" in window) ||
        (await Notification.requestPermission()) !== "granted")
    )
      return alert("Notifications are unavailable or blocked.");
    update((b) => (b.settings.notify = !s.notify));
  }
  return (
    <>
      <Heading title="Settings">
        <span>@{accountName()}</span>
        <Button className="outline" onClick={exit}>
          Sign out
        </Button>
      </Heading>
      {statusMsg && (
        <div className="row reset-banner mb-4" role="status">
          {statusMsg}
        </div>
      )}
      <section className="stack mb-5">
        <div className="row wrap">
          <h2 className="mr-auto">Backups & storage</h2>
          <small className="font-mono">
            {s.lastBackup
              ? `Last backup: ${s.lastBackup}`
              : "Not backed up yet"}
          </small>
        </div>
        <p>
          {passwordless()
            ? "This workspace is unencrypted. Anyone using this browser can open it."
            : "Your password encrypts this workspace on this browser."}{" "}
          There’s no cloud sync. Export regular backups, especially before
          clearing site data. JSON backups are unencrypted.
        </p>
        <div className="row wrap">
          <Button
            className="primary"
            onClick={() => {
              backup({ ...db, settings: { ...s, lastBackup: today } });
              update((b) => (b.settings.lastBackup = today));
            }}
          >
            Export JSON backup
          </Button>
          <label className="outline import-button">
            Import JSON backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={restore}
            />
          </label>
        </div>
      </section>
      {protecting && (
        <Modal
          title="Protect this workspace"
          close={() => {
            setProtecting(false);
            setNewPass("");
            setProtectMsg("");
          }}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await protectAccount(newUser, newPass, db);
                setProtecting(false);
                setNewPass("");
                setProtectMsg("");
                setStatusMsg("Workspace is now encrypted with your password.");
              } catch (err) {
                setProtectMsg(err.message);
              }
            }}
          >
            <p>
              Keep all your existing tasks, habits, and history, and lock them
              with a username and password. There is no password reset.
            </p>
            <Field
              label="Username"
              required
              autoCapitalize="none"
              value={newUser}
              onChange={setNewUser}
            />
            <Field
              label="New password (min 10 characters)"
              type="password"
              required
              autoComplete="new-password"
              value={newPass}
              onChange={setNewPass}
            />
            {protectMsg && (
              <p className="danger" role="alert">
                {protectMsg}
              </p>
            )}
            <button className="primary">Encrypt workspace</button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal
          title="Delete account"
          close={() => {
            toggle(false);
            pass("");
            warn("");
          }}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await deleteAccount(password);
                exit();
              } catch (err) {
                warn(err.message);
              }
            }}
          >
            <p>
              Permanently delete @{accountName()} and all its records on this
              browser. Other accounts, previous unlinked data and downloaded
              backups are unaffected. This cannot be undone.
            </p>
            <Field
              label={
                passwordless()
                  ? "Type your username to confirm"
                  : "Confirm your password"
              }
              autoComplete={passwordless() ? "off" : "current-password"}
              type={passwordless() ? "text" : "password"}
              required
              value={password}
              onChange={pass}
            />
            {message && (
              <p className="danger" role="alert">
                {message}
              </p>
            )}
            <button className="danger outline">
              Permanently delete account
            </button>
          </form>
        </Modal>
      )}
      <div className="split">
        <section className="stack">
          <h2>Preferences</h2>
          {field("name", "Display name")}
          <div className="field">
            What will you use this for?
            <div className="row wrap mt-1">
              {useCases.map(([id, label]) => (
                <Button
                  key={id}
                  className={
                    (s.useCase || "study") === id ? "choice active" : "choice"
                  }
                  onClick={() => update((b) => applyUseCase(b, id))}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
          {field("theme", "Theme", ["System", "Light", "Dark"])}
          {field("zone", "Timezone", [
            ...new Set([
              "Asia/Kolkata",
              "UTC",
              s.zone,
              ...(Intl.supportedValuesOf?.("timeZone") ?? []),
            ]),
          ])}
          {field("week", "Start week on", ["Monday", "Sunday"])}
          {field("category", "Default category", db.categories)}
          {field("duration", "Default timer (min)", null, "number", 1)}
          {field("threshold", "Streak threshold (%)", null, "number", 1, 100)}
          <DashboardOptions
            settings={s}
            change={(k, v) => update((b) => (b.settings[k] = v))}
          />
          <details>
            <summary>Task categories</summary>
            {db.categories.map((c) => (
              <div className="row item" key={c}>
                {c}
                <Button
                  className="ml-auto danger"
                  disabled={db.categories.length === 1}
                  onClick={() =>
                    update((b) => {
                      b.categories = b.categories.filter((x) => x !== c);
                      if (b.settings.category === c)
                        b.settings.category = b.categories[0];
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              className="accent"
              onClick={() => {
                const c = prompt("Category name")?.trim();
                if (c && !db.categories.includes(c))
                  update((b) => b.categories.push(c));
              }}
            >
              Add category
            </Button>
          </details>
          <Link className="accent" to="/habits">
            Manage habits →
          </Link>
          <Button
            className="outline"
            onClick={() => {
              update((b) => (b.settings.showWelcome = true));
              navigate("/");
            }}
          >
            Show quick guide on Today
          </Button>
        </section>
        <div className="stack">
          <section className="stack">
            <h2>Daily targets</h2>
            <div className="grid2">
              {targets.map(([k, label, type]) => (
                <div key={k} className={k === "exercise" ? "span-full" : ""}>
                  {field(
                    k,
                    label,
                    null,
                    type || "number",
                    0,
                    k === "exercise" ? 1440 : 24,
                  )}
                </div>
              ))}
            </div>
            {field("reminder", "Daily reminder", null, "time")}
            <Button className="outline" onClick={remind}>
              {s.notify ? "Disable" : "Enable"} reminders
            </Button>
            <p>
              Reminders work on supported browsers while the app is open.
              Background delivery is not guaranteed.
            </p>
          </section>
          <section className="stack account-actions">
            <h2>Account & privacy</h2>
            <Privacy />
            {passwordless() && (
              <Button
                className="outline"
                onClick={() => {
                  setNewUser(accountName());
                  setProtecting(true);
                }}
              >
                Protect with password
              </Button>
            )}
            <Button
              className="outline danger"
              onClick={() => {
                if (
                  confirm(
                    "Clear all DDC records and preferences? This downloads a backup first.",
                  )
                ) {
                  backup(db);
                  const blank = fresh();
                  blank.settings.name = s.name || accountName();
                  blank.habits = [];
                  blank.categories = ["Other"];
                  blank.settings.category = "Other";
                  replace(blank);
                }
              }}
            >
              Clear account records
            </Button>
            <Button className="outline danger" onClick={() => toggle(true)}>
              Delete account
            </Button>
            <Link className="subtle text-xs" to="/?reset=1" reloadDocument>
              Sign out to manage previous DDC data
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
