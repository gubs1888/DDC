// Protected workspaces use the password to derive the AES-GCM key, not
// merely to unlock a UI. The authenticated ciphertext verifies the key.
// Only the tab session retains the derived key. No password is persisted.
export const legacyPrefix = "ddc:account:1:";
const encode = (s) => new TextEncoder().encode(s);
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const base64 = (array) => btoa(String.fromCharCode(...array));
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
export const newSalt = () => base64(random(16));
export async function derive(password, salt) {
  const secret = await crypto.subtle.importKey(
    "raw",
    encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: bytes(salt), iterations: 600000, hash: "SHA-256" },
    secret,
    256,
  );
  return base64(new Uint8Array(bits));
}
const aes = (key) =>
  crypto.subtle.importKey("raw", bytes(key), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
// Keep the original authenticated username binding for existing accounts.
const parameters = (user, iv) => ({
  name: "AES-GCM",
  iv,
  additionalData: encode(legacyPrefix + user),
});
export async function seal({ user, key, salt }, db) {
  if (!key) {
    if (salt) throw Error("Missing encryption key.");
    return { mode: "open", workspace: db };
  }
  const nonce = random(12);
  const data = await crypto.subtle.encrypt(
    parameters(user, nonce),
    await aes(key),
    encode(JSON.stringify(db)),
  );
  return { mode: "encrypted", salt, nonce, data };
}
export async function unlock({ user, key }, record) {
  if (record.mode === "open" && !key) return record.workspace;
  if (!key) throw Error("Password required.");
  // Older localStorage envelopes used base64 for both fields.
  const { nonce, data } = record;
  const plain = await crypto.subtle.decrypt(
    parameters(user, typeof nonce === "string" ? bytes(nonce) : nonce),
    await aes(key),
    typeof data === "string" ? bytes(data) : data,
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
