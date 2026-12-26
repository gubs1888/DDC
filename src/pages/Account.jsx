import Privacy from "../components/Privacy";
import { useState } from "react";
import { useTheme, tabTheme } from "../hooks/useTheme";
import { ArrowRight, Trash2, LockKeyhole, X, Sun, Moon } from "lucide-react";
import { Button, Field } from "../components/ui";
import { login, createAccount, normalize } from "../services/accounts";
import {
  eraseLegacy,
  hasLegacy,
  readLegacy,
  backup,
  validate,
} from "../services/storage";
import { exists } from "../services/workspaces";
import Registration from "../components/Registration";

function SignIn({ open }) {
  const [mode, setMode] = useState(tabTheme);
  const dark = useTheme(mode);
  const [name, setName] = useState(""),
    [password, pass] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  async function submit(event) {
    event.preventDefault();
    wait(true);
    try {
      open(await login(name, password));
    } catch (err) {
      warn(err.message);
      wait(false);
    }
  }
  return (
    <form className="stack mt-5" onSubmit={submit}>
      <div className="row">
        <h1>Welcome back</h1>
        <Button
          className="ml-auto"
          title="Toggle theme"
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          icon={dark ? Sun : Moon}
          onClick={() => setMode(dark ? "Light" : "Dark")}
        />
      </div>
      <p className="row">
        <LockKeyhole />
        Local account • Saved only in this browser
      </p>
      <Field
        label="Username"
        autoComplete="username"
        autoCapitalize="none"
        required
        value={name}
        onChange={setName}
      />
      <Field
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={pass}
      />
      <p className="text-xs">
        Leave the password blank for a passwordless account.
      </p>
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        Sign in <ArrowRight />
      </button>
    </form>
  );
}
export default function Account({ open, existing }) {
  const [legacy, old] = useState(hasLegacy),
    [signup, mode] = useState(
      () =>
        !existing ||
        new URLSearchParams(location.search).has("signup") ||
        new URLSearchParams(location.search).has("reset"),
    );
  const [notice, inform] = useState(""),
    [error, warn] = useState("");
  return (
    <div
      className="account"
      onInput={() => inform("")}
      onChange={() => inform("")}
    >
      <div className="account-box">
        <div className="brand">
          <img src="/icon.svg" alt="" />
          DDC
        </div>
        <p className="text-center mb-4">
          Plan your study day, focus on one task and track the habits you keep.
        </p>
        {legacy && (
          <section className="stack mb-4">
            <h2>Previous DDC data on this browser</h2>
            <p>
              Old tasks, history and settings stay separate from new accounts.
              Delete them permanently or export them first.
            </p>
            <div className="row wrap">
              <Button
                className="danger"
                icon={Trash2}
                onClick={() => {
                  if (
                    confirm(
                      "Permanently delete all pre-account DDC records and preferences in this browser? This cannot be undone.",
                    )
                  ) {
                    eraseLegacy();
                    old(false);

                    mode(true);
                    inform("Previous DDC data deleted. You can start fresh.");
                    history.replaceState(null, "", "/");
                  }
                }}
              >
                Delete old data
              </Button>
              <Button
                onClick={() => {
                  try {
                    backup(readLegacy());
                  } catch {
                    warn("Unable to read old data.");
                  }
                }}
              >
                Export old data
              </Button>
            </div>
          </section>
        )}

        {error && (
          <p className="danger" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <div className="row reset-banner mb-4" role="status">
            {notice}
            <Button
              className="ml-auto"
              icon={X}
              aria-label="Dismiss notice"
              onClick={() => inform("")}
            />
          </div>
        )}
        <section>
          <div className="account-tabs">
            <Button aria-pressed={!signup} onClick={() => mode(false)}>
              Sign in
            </Button>
            <Button aria-pressed={signup} onClick={() => mode(true)}>
              Create account
            </Button>
          </div>
          {signup ? (
            <Registration open={open} />
          ) : (
            <SignIn open={open} />
          )}
        </section>
        <div className="mt-3 text-center row wrap justify-center">
          <label className="import-button subtle text-xs">
            Restore from backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const data = validate(JSON.parse(await file.text()));
                  const base = normalize(
                    data.settings?.name?.replace(/[^a-zA-Z0-9._-]/g, "") ||
                      "restored",
                  );
                  let user = base.length >= 3 ? base.slice(0, 24) : "restored";
                  let n = 1;
                  while (await exists(user)) user = `${base.slice(0, 20)}-${n++}`;
                  open(await createAccount(user, null, data));
                } catch {
                  warn("Invalid backup file. Could not restore.");
                }
              }}
            />
          </label>
          <a href="/about" target="_blank" rel="noopener">
            How DDC works
          </a>
          <Privacy />
        </div>
      </div>
    </div>
  );
}
