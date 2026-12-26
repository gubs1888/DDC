import { useEffect, useState, useRef, lazy, Suspense } from "react";
import {
  NavLink,
  Routes,
  Route,
  Link,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  CalendarCheck,
  CalendarArrowRight,
  CalendarRange,
  CalendarDays,
  ChartNoAxesColumn,
  BookOpen,
  Target,
  Settings as Gear,
  NotebookPen,
  ShieldCheck,
  PanelLeft,
  Moon,
  Sun,
  Timer,
  Plus,
  Ellipsis,
} from "lucide-react";
import { useTheme } from "./hooks/useTheme";
import { Context, Button, Modal } from "./components/ui";
import { TaskDialog } from "./components/Tasks";
import { Today, Planner, Habits, Reflection } from "./pages/Day";
import { Study, Goals, timerText } from "./pages/Study";
import { Calendar } from "./pages/History";
import Settings from "./pages/Settings";
import { advance, clock, elapsed, finish, shift } from "./services/model";
import { save, watchAccount, accountName } from "./services/accounts";
const Analytics = lazy(() => import("./pages/Analytics"));
const pages = [
  ["Today", CalendarCheck, Today],
  ["Tomorrow", CalendarArrowRight, Planner],
  ["Upcoming", CalendarRange, () => <Planner upcoming />],
  ["Habits", ShieldCheck, Habits],
  ["Study", BookOpen, Study],
  ["Calendar", CalendarDays, Calendar],
  ["Analytics", ChartNoAxesColumn, Analytics],
  ["Goals", Target, Goals],
  ["Reflection", NotebookPen, Reflection],
  ["Settings", Gear, Settings],
];
const path = (name) => (name === "Today" ? "/" : "/" + name.toLowerCase());
function Watch({ timer }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (timer?.start) {
      const i = setInterval(() => tick(Date.now()), 500);
      return () => clearInterval(i);
    }
  }, [timer]);
  return timer ? timerText(timer) : "Focus timer";
}
export default function App({ initial, exit }) {
  const [saving, setSaving] = useState(false);
  const [db, setDB] = useState(initial),
    ref = useRef(db),
    [time, setTime] = useState(clock(db.settings.zone).time),
    [edit, editTask] = useState(null),
    [mini, collapse] = useState(false),
    [more, menu] = useState(false),
    [error, warn] = useState("");
  const { pathname } = useLocation(),
    today = db.last,
    s = db.settings,
    name = pages.find(([n]) => path(n) === pathname)?.[0] || "Today";
  function commit(b) {
    ref.current = b;
    setDB(b);
    setSaving(true);
    save(b).then(
      () => {
        if (ref.current === b) {
          warn("");
          setSaving(false);
        }
      },
      (e) => {
        if (ref.current === b) {
          setSaving(false);
          warn(
            "Changes not saved. " +
              e.message +
              " Export a backup from Settings before reloading.",
          );
        }
      },
    );
  }
  function replace(b) {
    advance(b, clock(b.settings.zone).today);
    commit(b);
  }
  function update(fn) {
    const b = structuredClone(ref.current);
    fn(b);
    if (b.settings.zone !== ref.current.settings.zone) replace(b);
    else commit(b);
  }
  const dark = useTheme(s.theme);
  useEffect(() => {
    function check() {
      const b = ref.current,
        { today, time } = clock(b.settings.zone),
        t = b.timer;
      setTime(time);
      if (today !== b.last) {
        update((x) => advance(x, today));
        editTask(null);
      }
      if (t?.limit && elapsed(t) >= t.limit) update((x) => finish(x));
      if (
        b.settings.notify &&
        time === b.settings.reminder &&
        b.reminded !== today &&
        window.Notification?.permission === "granted"
      ) {
        update((x) => (x.reminded = today));
        navigator.serviceWorker
          ?.getRegistration()
          .then((reg) =>
            reg
              ? reg.showNotification("DDC · Check in on your day")
              : new Notification("DDC · Check in on your day"),
          )
          .catch(() => warn("Notifications unavailable."));
      }
    }
    const stop = watchAccount(
      (next) => {
        ref.current = next;
        setDB(next);
        editTask(null);
      },
      exit,
      warn,
    );
    check();
    const i = setInterval(check, 1000);

    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(i);
      stop();
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    menu(false);
  }, [pathname]);
  const add = () =>
    editTask({
      date:
        name === "Tomorrow" || name === "Upcoming"
          ? shift(today, 1)
          : name === "Calendar"
            ? new URLSearchParams(location.search).get("date") || today
            : today,
    });
  const nav = ([n, Icon], label) => (
    <NavLink key={n} title={n} to={path(n)} onClick={() => menu(false)}>
      <Icon />
      <span>{typeof label === "string" ? label : n}</span>
    </NavLink>
  );
  return (
    <Context.Provider
      value={{ db, today, time, editTask, update, replace, exit }}
    >
      <div className={mini ? "shell mini" : "shell"}>
        <aside>
          <Link to="/" className="brand">
            <img src="/icon.svg" alt="" />
            <span>DDC</span>
          </Link>
          <nav>
            <span className="nav-group">Plan</span>
            {pages.slice(0, 3).map(nav)}
            <span className="nav-group">Track</span>
            {nav(pages[3])}
            {(s.useCase || "study") === "study" && nav(pages[4])}
            {nav(pages[7])}
            <span className="nav-group">Review</span>
            {nav(pages[5])}
            {nav(pages[6])}
            {nav(pages[8])}
          </nav>
          <nav className="mt-auto">{nav(pages[9])}</nav>
          <Link className="profile row" to="/settings">
            <b>{(s.name || accountName()).slice(0, 1).toUpperCase()}</b>
            <div>
              <h3>{s.name || accountName()}</h3>
              <small>@{accountName()}</small>
            </div>
          </Link>
        </aside>
        <main>
          <header>
            <Button
              className="desktop"
              title="Toggle sidebar"
              icon={PanelLeft}
              onClick={() => collapse(!mini)}
            />
            <img src="/icon.svg" className="mobile" alt="DDC" />
            <strong>{name}</strong>
            <Link className="focus ml-auto" to="/study">
              <Timer />
              <Watch timer={db.timer} />
            </Link>
            <Button
              title="Toggle theme"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              icon={dark ? Sun : Moon}
              onClick={() =>
                update((b) => (b.settings.theme = dark ? "Light" : "Dark"))
              }
            />
          </header>
          <article aria-busy={saving}>
            {error && (
              <div role="alert" className="row danger">
                {error}
                <Button className="outline" onClick={() => commit(ref.current)}>
                  Retry
                </Button>
              </div>
            )}
            <Suspense fallback={<p>Loading…</p>}>
              <Routes>
                {pages.map(([n, , Component]) => (
                  <Route key={n} path={path(n)} element={<Component />} />
                ))}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </article>
        </main>
        <nav aria-label="Main" className="bottom mobile">
          {nav(pages[0])}
          {nav(pages[2], "Plan")}
          {nav(["Study", Timer], "Focus")}
          <Button
            className="primary"
            aria-label="Add task"
            icon={Plus}
            onClick={add}
          />
          {nav(pages[6], "Progress")}
          <Button icon={Ellipsis} onClick={() => menu(true)}>
            More
          </Button>
        </nav>
        {more && (
          <Modal title="More" close={() => menu(false)}>
            <nav>
              {pages.filter((_, i) => ![0, 2, 4, 6].includes(i)).map(nav)}
            </nav>
          </Modal>
        )}
        {edit && <TaskDialog edit={edit} close={() => editTask(null)} />}
      </div>
    </Context.Provider>
  );
}
