"use client";

import { dayDate, dayNumber } from "@/lib/days";
import { playedScore } from "@/lib/storage";
import { useIsClient } from "@/lib/use-client";

export function Archive() {
  const isClient = useIsClient();
  if (!isClient) return null;
  const today = dayNumber();
  const days = Array.from({ length: today }, (_, i) => today - i).map((day) => ({ day, score: playedScore(day) }));
  return (
    <div className="archive">
      {days.map(({ day, score }, i) => (
        <a key={day} href={i === 0 ? "/" : `/?day=${day}`} className={`archive-day ${score !== null ? "played" : ""}`}>
          <span className="archive-num">#{day}</span>
          <span className="muted small">{i === 0 ? "Today" : dayDate(day)}</span>
          <span className="archive-score">{score === null ? "Play →" : `${score}/5`}</span>
        </a>
      ))}
    </div>
  );
}
