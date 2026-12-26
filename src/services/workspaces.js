import { openDB } from "idb";
import { legacyPrefix } from "./crypto.js";

let connection;
function database() {
  return (connection ??= openDB("ddc", 1, {
    upgrade(db) {
      db.createObjectStore("workspaces");
    },
    blocking(_, __, event) {
      event.target.close();
      connection = null;
    },
    terminated() {
      connection = null;
    },
  }).catch((error) => {
    connection = null;
    throw error;
  }));
}
export async function hasAccounts() {
  return (
    (await (await database()).count("workspaces")) > 0 ||
    Object.keys(localStorage).some((k) => k.startsWith(legacyPrefix))
  );
}
export async function exists(user) {
  return (
    localStorage.getItem(legacyPrefix + user) !== null ||
    (await (await database()).getKey("workspaces", user)) !== undefined
  );
}
export async function read(user) {
  const record = await (await database()).get("workspaces", user);
  if (record) return record;
  const original = localStorage.getItem(legacyPrefix + user);
  return original ? { ...JSON.parse(original), original } : null;
}
// A single snapshot makes account data and history an atomic unit. Check the
// revision within the same transaction to prevent stale tabs replacing edits.
export async function write(user, expected, payload) {
  const db = await database();
  const tx = db.transaction("workspaces", "readwrite");
  const revision = crypto.randomUUID();
  try {
    const prior = await tx.store.get(user);
    if (prior?.revision !== expected)
      throw Error(
        expected
          ? "Another tab changed this account. Reload before editing."
          : "This username is already taken on this browser.",
      );
    if (payload) await tx.store.put({ ...payload, revision }, user);
    else await tx.store.delete(user);
    await tx.done;
    return revision;
  } catch (error) {
    await tx.done.catch(() => {});
    throw error;
  }
}
export async function migrateAccount(user, record) {
  // Called only after a successful unlock and schema validation.
  const name = legacyPrefix + user;
  if (localStorage.getItem(name) !== record.original)
    throw Error("Account changed. Please retry.");
  const payload = {
    mode: "encrypted",
    salt: record.salt,
    nonce: record.nonce,
    data: record.data,
  };
  const revision = await write(user, undefined, payload);
  if (localStorage.getItem(name) === record.original)
    localStorage.removeItem(name);
  return revision;
}
