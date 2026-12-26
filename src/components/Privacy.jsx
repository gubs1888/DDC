import { useState } from "react";
import { Button, Modal } from "./ui";

export default function Privacy() {
  const [visible, set] = useState(false);
  return (
    <>
      <Button className="accent" onClick={() => set(true)}>
        Privacy & terms
      </Button>
      {visible && (
        <Modal title="Privacy & terms" close={() => set(false)}>
          <div className="stack">
            <h3>What stays on your device</h3>
            <p>
              DDC stores account names and workspaces in this browser’s
              IndexedDB. Your tasks, reflections, study records and progress
              charts stay on this device. DDC sends no product analytics or
              advertising events. Vercel hosts the app and may log web requests,
              including your IP address and requested URL.
            </p>
            <h3>Access and retention</h3>
            <p>
              Password-protected workspaces are encrypted. Your open tab keeps
              an unlock key for reloads. Sign out in every tab on shared
              devices. Anyone with browser access can open a passwordless
              workspace. Notifications require your permission.
            </p>
            <p>
              Records have no automatic expiry. Browser cleanup or storage
              eviction can erase them. Settings lets you export, import and
              delete an account. Deletion leaves separate accounts, old unlinked
              data and downloaded backups intact. Manage old data from the
              sign-in screen.
            </p>
            <h3>Terms of use</h3>
            <p>
              Use DDC for personal planning and only enter information you have
              permission to store. Keep your password and unencrypted JSON
              exports private. There is no cloud sync or password reset. Make
              regular backups and use a separate reminder for essential
              deadlines.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
