export function usd(v: number | null): string {
  if (v === null) return "–";
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}k`;
  return `$${Math.round(v)}`;
}

export function signedPct(v: number | null): string {
  if (v === null) return "–";
  return `${v > 0 ? "+" : ""}${v}%`;
}

export function multiple(v: number): string {
  if (v >= 10) return `${Math.round(v)}x`;
  if (v >= 1) return `${v.toFixed(1)}x`;
  return `${Math.round((v - 1) * 100)}%`;
}

export function compact(n: number | null): string {
  if (n === null) return "–";
  return n.toLocaleString("en-US");
}
