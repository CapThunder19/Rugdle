"use client";

const PIECES = ["🚀", "🟩", "✨", "🎯", "🟩", "🚀"];

/** Deterministic pseudo-random in [0, 1) so rendering stays pure. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const BITS = Array.from({ length: 36 }, (_, i) => ({
  left: rand(i, 1) * 100,
  delay: rand(i, 2) * 0.6,
  duration: 1.8 + rand(i, 3) * 1.4,
  emoji: PIECES[i % PIECES.length],
  drift: (rand(i, 4) - 0.5) * 120,
}));

/** Lightweight CSS confetti for a perfect score. Hidden when the user prefers reduced motion. */
export function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {BITS.map((b, i) => (
        <span
          key={i}
          style={
            {
              left: `${b.left}%`,
              animationDelay: `${b.delay}s`,
              animationDuration: `${b.duration}s`,
              "--drift": `${b.drift}px`,
            } as React.CSSProperties
          }
        >
          {b.emoji}
        </span>
      ))}
    </div>
  );
}
