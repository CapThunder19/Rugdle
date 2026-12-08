/** Browser-side persistence: per-day progress and lifetime stats (localStorage). */
import type { Outcome } from "./features";
import type { RevealToken } from "./views";

export type Reveal = {
  day: number;
  tokens: RevealToken[];
  correct: boolean[];
  score: number;
  lazyScore: number;
  commitment: string;
};
export type Saved = { guesses: (Outcome | null)[]; reveal: Reveal | null; lockSignature?: string | null };
export type Stats = {
  played: number;
  totalScore: number;
  streak: number;
  maxStreak: number;
  best: number;
  lastDay: number;
  distribution: number[]; // index = score 0..5
};

const dayKey = (day: number) => `rugdle:v1:day:${day}`;
const STATS_KEY = "rugdle:v1:stats";
const HELP_KEY = "rugdle:v1:seen-help";

export const EMPTY_STATS: Stats = {
  played: 0,
  totalScore: 0,
  streak: 0,
  maxStreak: 0,
  best: 0,
  lastDay: 0,
  distribution: [0, 0, 0, 0, 0, 0],
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadSaved(day: number): Saved {
  return read<Saved>(dayKey(day), { guesses: [null, null, null, null, null], reveal: null });
}

export function saveDay(day: number, s: Saved) {
  localStorage.setItem(dayKey(day), JSON.stringify(s));
}

export function loadStats(): Stats {
  const s = read<Stats>(STATS_KEY, EMPTY_STATS);
  if (!Array.isArray(s.distribution) || s.distribution.length !== 6) s.distribution = [...EMPTY_STATS.distribution];
  return s;
}

/** Only today's puzzle counts toward streaks; archive days are practice. */
export function recordStats(day: number, score: number, isToday: boolean): Stats {
  const s = loadStats();
  if (!isToday || s.lastDay >= day) return s;
  s.played += 1;
  s.totalScore += score;
  s.streak = s.lastDay === day - 1 ? s.streak + 1 : 1;
  s.maxStreak = Math.max(s.maxStreak, s.streak);
  s.best = Math.max(s.best, score);
  s.distribution[score] += 1;
  s.lastDay = day;
  localStorage.setItem(STATS_KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("rugdle:stats"));
  return s;
}

/** Score for a past day if it was played on this device, else null. */
export function playedScore(day: number): number | null {
  const s = loadSaved(day);
  return s.reveal ? s.reveal.score : null;
}

export function hasSeenHelp() {
  try {
    return localStorage.getItem(HELP_KEY) === "1";
  } catch {
    return true;
  }
}
export function markHelpSeen() {
  localStorage.setItem(HELP_KEY, "1");
}

export function openModal(name: "help" | "stats") {
  window.dispatchEvent(new CustomEvent("rugdle:open", { detail: name }));
}
