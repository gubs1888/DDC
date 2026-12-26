import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./style.css";
import Introduction from "./pages/Introduction";
import App from "./App";
import { hasAccounts } from "./services/workspaces";
import { hasLegacy } from "./services/storage";
import { fresh } from "./services/model";
import {
  resume,
  signOut,
  flush,
  hasUnsaved,
  createAccount,
} from "./services/accounts";
import Personalize from "./components/Personalize";
import Account from "./pages/Account";
import { useState } from "react";
import { initializeTheme } from "./hooks/useTheme";
initializeTheme();
const root = createRoot(document.getElementById("root"));
function Root({ initial, existing }) {
  const [db, set] = useState(initial);
  async function exit() {
    try {
      await flush();
    } catch {
      alert(
        "Changes have not saved. Retry or export a backup before signing out.",
      );
      return;
    }
    signOut();
    location.replace("/");
  }
  function open(data) {
    history.replaceState(null, "", "/");
    set(data);
  }
  if (db?.setupPending)
    return <Personalize account={db} open={open} exit={exit} />;
  return db ? (
    <BrowserRouter>
      <App initial={db} exit={exit} />
    </BrowserRouter>
  ) : (
    <Account open={open} existing={existing} />
  );
}
async function start() {
  try {
    if (/^\/about\/?$/.test(location.pathname)) {
      root.render(
        <Introduction signedIn={!!sessionStorage.getItem("ddc:session:1")} />,
      );
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.has("reset")) signOut();
    let initial = await resume();
    const existing = !initial && (await hasAccounts());
    const authRequested =
      params.has("reset") || params.has("signup") || params.has("login");
    if (!initial && !existing && !hasLegacy() && !authRequested) {
      const workspace = fresh();
      try {
        workspace.settings.zone =
          Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
      } catch {
        // Keep fallback zone
      }
      workspace.habits = [];
      workspace.categories = ["Other"];
      workspace.settings.category = "Other";
      workspace.settings.showWelcome = true;
      initial = await createAccount("local", null, workspace);
    }
    void sessionStorage.length;
    root.render(<Root initial={initial} existing={existing} />);
  } catch (err) {
    root.render(
      <section>
        <h2>Could not open DDC</h2>
        <p>{err.message}</p>
        <p>
          Check site storage permissions and available space. Your records have
          not been cleared.
        </p>
        <button onClick={() => location.reload()}>Try again</button>
      </section>,
    );
  }
}
start();
window.addEventListener("beforeunload", (event) => {
  if (hasUnsaved()) {
    event.preventDefault();
    event.returnValue = true;
  }
});
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  let active = sw.controller;
  sw.addEventListener("controllerchange", () => {
    if (active) location.reload();
    active = sw.controller;
  });
  sw.register("/sw.js")
    .then((reg) => {
      function promptUpdate(worker) {
        if (worker && sw.controller && confirm("DDC update ready. Reload now?"))
          worker.postMessage("activate");
      }
      promptUpdate(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const next = reg.installing;
        next?.addEventListener("statechange", () => {
          if (next.state === "installed") promptUpdate(next);
        });
      });
    })
    .catch(() => console.warn("DDC offline cache unavailable"));
}
