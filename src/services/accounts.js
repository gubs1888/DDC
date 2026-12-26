import { advance, clock } from "./model.js";
import { validate } from "./storage.js";
import { derive, newSalt, seal, unlock } from "./crypto.js";
import { exists, migrateAccount, read, write } from "./workspaces.js";
const session = "ddc:session:1";
let active = null;
export const accountName = () => active?.user;
export const passwordless = () => active?.key === null;
export const normalize = (value) => value.trim().toLowerCase();
export const usernameError = (value) =>
  /^[a-zA-Z0-9._-]{3,32}$/.test(value)
    ? ""
    : "Use 3–32 letters, numbers, dots, underscores or hyphens.";
export const passwordError = (value) =>
  value.length >= 10 ? "" : "Use at least 10 characters.";
export const taken = "This username is already taken on this browser.";
const channel =
  typeof window !== "undefined" && window.BroadcastChannel
    ? new BroadcastChannel("ddc-workspaces")
    : null;
function activate(credentials, revision, db) {
  const { user, key } = credentials;
  sessionStorage.setItem(session, JSON.stringify({ user, key }));
  active = { ...credentials, revision, tail: Promise.resolve(), dirty: false };
  return db;
}
async function open(user, key, record) {
  const credentials = { user, key, salt: record.salt };
  let plain;
  try {
    plain = await unlock(credentials, record);
  } catch {
    throw Error("Could not unlock your account. Check your password.");
  }
  const db = validate(plain);
  let revision = record.original
    ? await migrateAccount(user, record)
    : record.revision;
  const today = clock(db.settings.zone).today;
  if (today !== db.last) {
    advance(db, today);
    revision = await write(user, revision, await seal(credentials, db));
  }
  return activate(credentials, revision, db);
}
export async function createAccount(name, password, db) {
  // Only an explicit null opts into unencrypted storage.
  const error =
    usernameError(name) || (password !== null && passwordError(password));
  if (error) throw Error(error);
  const user = normalize(name);
  if (await exists(user)) throw Error(taken);
  const salt = password === null ? null : newSalt();
  const key = salt ? await derive(password, salt) : null;
  const credentials = { user, key, salt };
  advance(db, clock(db.settings.zone).today);
  const revision = await write(
    user,
    undefined,
    await seal(credentials, validate(db)),
  );
  return activate(credentials, revision, db);
}
export async function login(name, password) {
  const user = normalize(name),
    record = await read(user);
  if (!record) throw Error("No account with that username in this browser.");
  const key =
    record.mode === "open" ? null : await derive(password, record.salt);
  return open(user, key, record);
}
export async function resume() {
  const value = sessionStorage.getItem(session);
  if (!value) return null;
  const { user, key } = JSON.parse(value);
  const record = await read(user);
  if (!record) {
    signOut();
    return null;
  }
  try {
    return await open(user, key, record);
  } catch (error) {
    signOut();
    throw error;
  }
}
export function signOut() {
  active = null;
  sessionStorage.removeItem(session);
}
export const hasUnsaved = () => !!active?.dirty;
export async function flush() {
  let tail;
  do {
    tail = active?.tail;
    await tail;
  } while (active?.tail !== tail);
}
export function save(db) {
  const a = active;
  if (!a) return Promise.reject(Error("Please sign in again."));
  a.dirty = true;
  // Serialize writes. While a write is in flight, keep only the newest
  // full snapshot. A later edit or explicit retry can recover a failed write.
  a.latest = db;
  const pending = a.tail
    .catch(() => {})
    .then(async () => {
      if (a !== active || db !== a.latest) return;
      const payload = await seal(a, db);
      a.revision = await write(a.user, a.revision, payload);
      if (a.latest === db) a.dirty = false;
      channel?.postMessage({ user: a.user });
    });
  a.tail = pending;
  return pending;
}
export function watchAccount(onChange, onDelete, onError) {
  async function sync({ data }) {
    const a = active;
    if (!a || data.user !== a.user) return;
    if (data.deleted) {
      signOut();
      onDelete();
      return;
    }
    if (a.dirty) return;
    const before = a.revision;
    try {
      const record = await read(a.user);
      if (!record || record.revision === a.revision) return;
      const db = validate(await unlock(a, record));
      if (a !== active || a.dirty || a.revision !== before) return;
      a.revision = record.revision;
      onChange(db);
    } catch (e) {
      onError(e.message);
    }
  }
  channel?.addEventListener("message", sync);
  return () => channel?.removeEventListener("message", sync);
}
export async function protectAccount(name, password, db) {
  const a = active;
  if (!a || a.key !== null)
    throw Error("Only an unprotected local workspace can be upgraded.");
  const error = usernameError(name) || passwordError(password);
  if (error) throw Error(error);
  const user = normalize(name);
  if (user !== a.user && (await exists(user))) throw Error(taken);
  await flush();
  const salt = newSalt();
  const key = await derive(password, salt);
  const credentials = { user, key, salt };
  const payload = await seal(credentials, validate(db));
  const revision = await write(
    user,
    user === a.user ? a.revision : undefined,
    payload,
  );
  if (user !== a.user) {
    await write(a.user, a.revision, null);
    channel?.postMessage({ user: a.user, deleted: true });
  }
  return activate(credentials, revision, db);
}
export async function deleteAccount(confirmation) {
  const a = active;
  if (!a) throw Error("Please sign in again.");
  if (a.key === null) {
    if (confirmation !== a.user) throw Error("Enter your username to confirm.");
  } else if ((await derive(confirmation, a.salt)) !== a.key)
    throw Error("Incorrect password.");
  await flush();
  if (active !== a) throw Error("Account changed. Please retry.");
  await write(a.user, a.revision, null);
  signOut();
  channel?.postMessage({ user: a.user, deleted: true });
}
