import React, { useEffect, useState } from "react";
import { formatEventDate, timeUntil } from "./eventDate";

const pad = (n) => String(n).padStart(2, "0");

// Days / hours / minutes / seconds to the event, or the date status when it isn't set.
const Countdown = ({ date }) => {
  const [left, setLeft] = useState(() => timeUntil(date));

  useEffect(() => {
    if (!date) return undefined;
    const timer = setInterval(() => setLeft(timeUntil(date)), 1000);
    return () => clearInterval(timer);
  }, [date]);

  if (!left) return <p className="countdown-note">{formatEventDate(date)}</p>;
  if (left.done) return <p className="countdown-note">{formatEventDate(date)} · Happening now</p>;

  const units = [["Days", left.days], ["Hours", left.hours], ["Min", left.minutes], ["Sec", left.seconds]];
  return (
    <div className="countdown" role="timer" aria-label={`${left.days} days, ${left.hours} hours and ${left.minutes} minutes to go`}>
      {units.map(([label, value]) => (
        <span key={label} className="countdown-unit">
          <strong>{label === "Days" ? value : pad(value)}</strong>
          <small>{label}</small>
        </span>
      ))}
    </div>
  );
};

export default Countdown;
