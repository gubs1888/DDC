import { useState } from "react";
import { useTheme } from "../hooks/useTheme";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Field } from "./ui";
import { fresh } from "../services/model";
import {
  createAccount,
  normalize,
  usernameError,
  passwordError,
  taken,
} from "../services/accounts";
export function detectZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  } catch {
    return "Asia/Kolkata";
  }
}
function ValidatedInput({ label, name, error, ...props }) {
  return (
    <div className="validated">
      <Field
        label={label}
        name={name}
        required
        {...props}
        aria-invalid={!!error}
        aria-describedby={error ? name + "-error" : undefined}
      />
      {error && (
        <small className="danger" id={name + "-error"} aria-live="polite">
          {error}
        </small>
      )}
    </div>
  );
}
export default function Registration({ open }) {
  const [identity, change] = useState({
    username: "",
    name: "",
    password: "",
    confirm: "",
  });
  const [unlocked, setUnlocked] = useState(false);
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [touched, touch] = useState({}),
    [duplicate, mark] = useState("");
  const { username, name, password, confirm } = identity;
  useTheme("System");
  const errors = {
    username:
      usernameError(username) ||
      (duplicate === normalize(username) ? taken : ""),
    password: unlocked ? "" : passwordError(password),
    confirm: unlocked
      ? ""
      : !confirm
        ? "Confirm your password."
        : confirm !== password
          ? "Passwords do not match."
          : "",
  };
  function field(k) {
    return {
      name: k,
      value: identity[k],
      onChange: (v) => {
        change({ ...identity, [k]: v });
        touch((prev) => ({ ...prev, [k]: true }));
        warn("");
        if (k === "username") mark("");
      },
      onBlur: () => touch((prev) => ({ ...prev, [k]: true })),
    };
  }
  function focus(k) {
    document.querySelector('[name="' + k + '"]')?.focus();
  }
  async function submit() {
    if (busy) return;
    const invalid = Object.keys(errors).find((k) => errors[k]);
    if (invalid) {
      touch({ username: true, password: true, confirm: true });
      focus(invalid);
      return;
    }
    wait(true);
    warn("");
    try {
      const db = fresh();
      db.settings.name = name.trim() || username.trim();
      db.settings.zone = detectZone();
      db.setupPending = true;
      open(await createAccount(username, unlocked ? null : password, db));
    } catch (e) {
      if (e.message === taken) {
        mark(normalize(username));
        focus("username");
      } else warn(e.message);
      wait(false);
    }
  }
  return (
    <>
      <h1>Create your account</h1>
      <div className="local-info">
        <p className="row">
          <LockKeyhole />
          Local account • Saved only in this browser
        </p>
        <p>
          There's no password recovery or cloud sync. Keep your password safe
          and export backups before clearing browser data.
        </p>
      </div>
      <form
        className="stack mt-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <ValidatedInput
          label="Username"
          placeholder="Choose a username"
          autoCapitalize="none"
          autoComplete="username"

          {...field("username")}
          error={touched.username && errors.username}
        />
        <Field
          label="Display name"
          placeholder="What should we call you?"
          {...field("name")}

          maxLength={60}
        />
        {!unlocked && (
          <>
            <ValidatedInput
              label="Password"
              placeholder="At least 10 characters"
              type="password"
              minLength={10}
              maxLength={256}
              autoComplete="new-password"

              {...field("password")}
              error={touched.password && errors.password}
            />
            <ValidatedInput
              label="Confirm password"
              placeholder="Enter your password again"
              type="password"
              maxLength={256}
              autoComplete="new-password"
              {...field("confirm")}
              error={touched.confirm && errors.confirm}
            />
          </>
        )}
        <div>
          <label className="row lock-option">
            <input
              type="checkbox"
              checked={unlocked}
              onChange={(e) => {
                setUnlocked(e.target.checked);
                change({ ...identity, password: "", confirm: "" });
                touch({ username: touched.username });
              }}
            />
            Continue without password
          </label>
          <p className="text-xs mt-1">
            {unlocked
              ? "No encryption or lock. Anyone using this browser can open or delete your workspace with your username."
              : "Your password encrypts your saved workspace on this device."}
          </p>
        </div>
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Creating…" : "Create my account"}
          <ArrowRight />
        </button>
        <p className="text-xs">
          Choose your theme, timezone and daily habits after signup.
        </p>
      </form>
    </>
  );
}
