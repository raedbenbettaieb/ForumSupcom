import React from "react";
import { clock } from "./format";

const Bars = ({ title, data, order }) => {
  const keys = order ? order.filter((k) => data[k]).concat(Object.keys(data).filter((k) => !order.includes(k))) : Object.keys(data).sort((a, b) => data[b].total - data[a].total);
  const max = Math.max(1, ...keys.map((k) => data[k].total));
  if (!keys.length) return null;
  return (
    <section className="ci-card ci-section">
      <h3>{title}</h3>
      <div className="ci-bars">
        {keys.map((k) => (
          <div key={k} className="ci-bar">
            <span>{k}</span>
            <span className="ci-track" aria-hidden="true">
              <span className="ci-fill" style={{ width: `${(data[k].total / max) * 100}%` }} />
              <span className="ci-fill is-in" style={{ width: `${(data[k].checkedIn / max) * 100}%` }} />
            </span>
            <b>{data[k].checkedIn} / {data[k].total}</b>
          </div>
        ))}
      </div>
    </section>
  );
};

// Figures from this device's copy (kept in step with the server every 30 s when online).
export default function Stats({ store, syncState }) {
  const s = store.stats();
  const arrivals = Object.fromEntries(s.arrivals.map((a) => [clock(a.slot), { total: a.count, checkedIn: a.count }]));
  const pct = s.registered ? Math.round((s.checkedIn / s.registered) * 100) : 0;
  return (
    <main className="ci-main">
      <p className="ci-note">{syncState?.online ? `Live · synced ${clock(syncState.lastSync)}` : `Offline figures · this device's copy from ${clock(syncState?.lastSync) || "—"}`}</p>
      <div className="ci-big">
        <div><b>{s.registered}</b><span>Registered</span></div>
        <div><b>{s.checkedIn}</b><span>Checked in · {pct}%</span></div>
      </div>
      <Bars title="By status" data={s.byStatus} />
      <Bars title="By session" data={s.bySession} />
      <Bars title="Students by year" data={s.byLevel} order={["1st year", "2nd year", "3rd year", "Master", "PhD"]} />
      <Bars title="Arrivals per half hour" data={arrivals} order={Object.keys(arrivals)} />
    </main>
  );
}
