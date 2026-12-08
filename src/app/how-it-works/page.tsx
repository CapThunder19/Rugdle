import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How it works · Rugdle",
  description: "The exact rules, where the data comes from, and how Rugdle proves the answers were fixed in advance.",
};

export default function HowItWorks() {
  return (
    <article className="prose">
      <section className="hero">
        <h1>How it works</h1>
        <p className="muted">Exact rules, real data, answers fixed in advance.</p>
      </section>

      <section className="card">
        <h2>The rules</h2>
        <p>
          Every token is frozen at <b>48 hours after launch</b> (we call this T0). Everything you see while guessing
          comes from before T0. The outcome is measured on hourly closing prices over the <b>7 days after T0</b>:
        </p>
        <table>
          <tbody>
            <tr><td>🚀 Rocket</td><td>The price reached <b>2x or more</b> of the T0 price at any point.</td></tr>
            <tr><td>🪦 Rug</td><td>Never reached 2x, fell <b>90% or more</b> below the T0 price, and ended the 7 days still at least <b>85% below</b> it.</td></tr>
            <tr><td>😐 Neither</td><td>Everything else.</td></tr>
          </tbody>
        </table>
        <p className="muted small">
          A token that pumped to 2x and then crashed counts as a Rocket: a trader watching it could have taken the 2x.
          Each day mixes all three outcomes (each appears 1 to 3 times), so always guessing Rug can&apos;t win, and
          your score is shown next to what that lazy strategy would have scored.
        </p>
      </section>

      <section className="card">
        <h2>Where the tokens come from</h2>
        <p>
          Real Solana launches that are 9 to 30 days old, pulled from the CoinGecko API. Most screeners only list tokens
          that are still trading, which hides every failure. Rugdle samples launches by <b>holder count</b> instead of
          current volume, because holder counts don&apos;t drop when a token dies. That keeps the dead tokens in, so the
          base rates are honest.
        </p>
        <p>
          When a token graduates from its launchpad, trading moves to a new pool. Rugdle stitches both pools&apos; price
          history together so graduations don&apos;t look like crashes.
        </p>
      </section>

      <section className="card">
        <h2>Twins</h2>
        <p>
          For any token, Rugdle computes the same 48-hour profile used in the game: market cap, price trend, distance
          from its early peak, volatility, volume and its trend, trading activity, holders and holder growth, and
          whether it graduated. It then finds the past launches within a fixed similarity radius and reports what
          happened to them, next to the rate across all launches.
        </p>
        <p>
          If fewer than 30 past tokens are close enough, Rugdle says <b>&quot;not enough history&quot;</b> instead of
          showing a number based on a tiny sample.
        </p>
      </section>

      <section className="card">
        <h2>Provably fixed answers</h2>
        <ol>
          <li>Before each day starts, Rugdle posts a SHA-256 hash of that day&apos;s token ids, answers and a secret salt to Solana as a memo.</li>
          <li>Players can lock their own guesses on Solana before revealing, signed by their wallet.</li>
          <li>After the day ends, the salt is published. Anyone can recompute the hash and check it matches the memo posted before the day began.</li>
        </ol>
        <p className="muted small">
          Check any day at <code>/api/commitment?day=N</code>.
        </p>
      </section>

      <section className="card">
        <h2>Data</h2>
        <p>
          All market, pool and holder data is provided by{" "}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko</a>: onchain megafilter,
          pool OHLCV, token info and holder history. Rugdle is a learning tool, not financial advice. Past outcomes
          don&apos;t guarantee future ones.
        </p>
      </section>
    </article>
  );
}
