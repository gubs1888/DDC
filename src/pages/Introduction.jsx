import { ArrowRight } from "lucide-react";
import Privacy from "../components/Privacy";
const steps = [
  ["01", "Plan", "Choose a priority and reserve time between classes."],
  [
    "02",
    "Focus",
    "Start a timer from your next task. Finished sessions record your study time.",
  ],
  ["03", "Track", "Check off habits and tasks. Each has its own score."],
  [
    "04",
    "Reflect",
    "Record a win and decide what to carry into tomorrow.",
  ],
];
export default function Introduction({ signedIn }) {
  return (
    <main className="intro">
      <div className="row">
        <a href="/" className="brand mr-auto">
          <img src="/icon.svg" alt="" />
          DDC
        </a>
        <Privacy />
      </div>
      <div className="hero">
        <div>
          <span className="hero-eyebrow">Daily Discipline Check-in</span>
          <h1>Build a study day you can finish.</h1>
          <p>
            Turn a goal into your next task, set aside time to study and see
            what you accomplished before bed.
          </p>
          <a className="primary my-5" href={signedIn ? "/" : "/?signup=1"}>
            {signedIn ? "Open Today" : "Create a local account"}
            <ArrowRight />
          </a>
          <small>Free · Works offline after setup · No cloud sync</small>
        </div>
        <figure>
          <a href="/example.jpg" target="_blank" rel="noreferrer">
            <img
              src="/example.jpg"
              alt="Example Today dashboard with a binary search study task and focus timer. Open full image."
            />
          </a>
          <figcaption>Example workspace with fictional tasks</figcaption>
        </figure>
      </div>
      <div className="steps">
        {steps.map(([num, label, copy]) => (
          <div key={label}>
            <span className="step-num">{num}</span>
            <h2>{label}</h2>
            <p>{copy}</p>
          </div>
        ))}
      </div>
      <section className="stack">
        <h2>Before you start</h2>
        <details>
          <summary>Where are my records saved?</summary>
          <p>
            In this browser on this device. Export JSON from Settings before
            clearing site data. Import that file to move your records to another
            device.
          </p>
        </details>
        <details>
          <summary>Do I need a password?</summary>
          <p>
            A password encrypts your workspace. There is no password reset.
            Without a password, anyone with access to this browser can open your
            records.
          </p>
        </details>
        <details>
          <summary>Can I use DDC without a connection?</summary>
          <p>
            Visit once online and let the app finish installing its offline
            files. You can then open your saved workspace offline.
          </p>
        </details>
      </section>
    </main>
  );
}
