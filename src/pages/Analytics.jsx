import { Link } from "react-router-dom";
import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import { useApp, Heading, Button, Field } from "../components/ui";
import { Heatmap } from "./History";
import { report, pct, mean } from "../services/analytics";
import { shift, score, streak, valid, diff } from "../services/model";
import { download } from "../services/storage";
function Chart({ title, data, field, line, pie }) {
  const ChartType = line ? LineChart : BarChart;
  return (
    <section>
      <h3 className="mb-4">{title}</h3>
      {!data.some((x) => x[field] != null) ? (
        <p>
          No records in this range.{" "}
          {field === "hours" ? (
            <Link className="accent" to="/study">
              Log study time
            </Link>
          ) : field === "completion" ? (
            <Link className="accent" to="/">
              Open tasks
            </Link>
          ) : (
            <Link className="accent" to="/habits">
              Check in on habits
            </Link>
          )}
        </p>
      ) : (
        <div className="chart-frame">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            {pie ? (
              <PieChart>
                <Pie
                  data={data.map((x, i) => ({
                    ...x,
                    fill: [
                      "#1f5940",
                      "#6f8f79",
                      "#b88a3b",
                      "#566e85",
                      "#a95a4f",
                    ][i % 5],
                  }))}
                  dataKey={field}
                  nameKey="name"
                  innerRadius="50%"
                  outerRadius="80%"
                />
                <Tooltip />
                <Legend />
              </PieChart>
            ) : (
              <ChartType data={data}>
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v) => (v.length === 10 ? v.slice(5) : v)}
                  minTickGap={14}
                />
                <YAxis
                  width={38}
                  tick={{ fontSize: 11 }}
                  domain={[0, field === "hours" ? "auto" : 100]}
                />
                <Tooltip
                  contentStyle={{
                    color: "#1a1917",
                    borderRadius: 6,
                    border: "1px solid #e3e0d7",
                    fontSize: 12,
                  }}
                />
                {line ? (
                  <Line dataKey={field} stroke="#1f5940" strokeWidth={2} />
                ) : (
                  <Bar dataKey={field} fill="#1f5940" radius={[3, 3, 0, 0]} />
                )}
              </ChartType>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
export default function Analytics() {
  const { db, today } = useApp(),
    [range, set] = useState("Last 7 days"),
    [a, from] = useState(shift(today, -6)),
    [b, to] = useState(today);
  const start =
      range === "Custom"
        ? a
        : range === "This month"
          ? today.slice(0, 7) + "-01"
          : range === "This year"
            ? today.slice(0, 4) + "-01-01"
            : shift(today, 1 - parseInt(range.split(" ")[1])),
    end = range === "Custom" ? b : today;
  const ok =
    valid(start) &&
    valid(end) &&
    start <= end &&
    end <= today &&
    diff(end, start) < 36600;
  const r = ok && report(db, start, end, today),
    s = score(db, today),
    st = streak(db, today);
  function csv() {
    download(
      "analytics.csv",
      [
        "Date,Discipline %,Completed tasks,Tasks,Study hours",
        ...r.daily.map((x) =>
          [x.name, x.discipline, x.done, x.total, x.hours].join(","),
        ),
      ].join("\n"),
    );
  }
  return (
    <>
      <Heading title="Analytics">
        <Button className="outline" disabled={!ok} onClick={csv}>
          Export CSV
        </Button>
      </Heading>
      <div className="row wrap mb-5">
        <Field
          label="Date range"
          options={[
            "Last 7 days",
            "Last 30 days",
            "Last 90 days",
            "This month",
            "This year",
            "Custom",
          ]}
          value={range}
          onChange={set}
        />
        {range === "Custom" && (
          <>
            <Field label="From" type="date" value={a} onChange={from} />
            <Field label="Through" type="date" value={b} onChange={to} />
          </>
        )}
      </div>
      {!ok ? (
        <p>Choose a valid range through today.</p>
      ) : (
        <div className="stack">
          <section className="metrics">
            {Object.entries({
              Today: s.recorded ? s.done + "/" + s.total : "—",
              "Weekly average": pct(
                mean(
                  r.weekly.map((x) => mean(x.scores)).filter((n) => n != null),
                ),
              ),
              "Monthly average": pct(mean(r.monthly.map((m) => m.consistency))),
              Consistency: pct(r.average),
              "Current streak": st.current,
              "Longest (all time)": st.longest,
              "Perfect days": r.perfect,
              "Study hours": r.hours.toFixed(2),
              "Tasks done": r.total,
              "Most missed": r.missed || "—",
              "Most productive": r.productive || "—",
            }).map(([k, v]) => (
              <div key={k}>
                <p>{k}</p>
                <strong>{v}</strong>
              </div>
            ))}
          </section>
          <p>
            Consistency averages recorded days. Streaks use{" "}
            {db.settings.threshold}%. Productivity ranks weekdays by study time,
            then completed tasks.
          </p>
          <div className="split">
            <Chart
              title="Daily discipline (%)"
              data={r.daily}
              field="discipline"
              line
            />
            <Chart
              title="Weekly task completion (%)"
              data={r.weekly}
              field="completion"
            />
            <Chart
              title="Monthly consistency (%)"
              data={r.monthly}
              field="consistency"
            />
            <Chart title="Study hours" data={r.daily} field="hours" line />
            <div className="stack">
              <Chart title="Habit completion (%)" data={r.rates} field="rate" />
              {r.rates.map((h, i) => (
                <div key={i} className="row">
                  {h.name}
                  <b className="ml-auto">{h.rate}%</b>
                </div>
              ))}
            </div>
            <Chart
              title="Study by subject (hours)"
              data={r.distribution}
              field="hours"
              pie
            />
          </div>
          <Heatmap />
        </div>
      )}
    </>
  );
}
