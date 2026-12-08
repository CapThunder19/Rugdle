<div align="center">

# 🪦🚀 Rugdle

**Learn from thousands of dead tokens, so you don't become one.**

A daily game built on real Solana token history, plus a **Twins** check that shows what actually happened to past tokens that looked like the one you're about to buy.

Built for **Long Tail: a CoinGecko API Hackathon on Solana** · Consumer Apps track

</div>

<p align="center">
  <img src="docs/screenshots/play.png" width="49%" alt="A token frozen 48 hours after launch" />
  <img src="docs/screenshots/reveal.png" width="49%" alt="The reveal: what actually happened" />
</p>

---

## The problem

Thousands of tokens launch on Solana every day. Most collapse, a few explode, and new users can't tell which is which. History would be the best teacher, but dead tokens drop off screeners, so nobody learns from them. Risk scanners hand out risk scores, but nobody can check what the scores are based on.

## What Rugdle does

### 1. The daily game
- Every day: **5 real Solana tokens** that launched in the past few weeks, names hidden.
- You see each one **48 hours after launch**: price chart, volume, market cap, holders, holder growth and mint/freeze authority.
- Call it: **🚀 Rocket**, **🪦 Rug** or **😐 Neither**.
- The chart then plays forward through the next 7 days, and Rugdle points out **the tell**: the 48h signal that best fit what really happened.
- Share your grid: `Rugdle #12 4/5 🟩🟩🟥🟩🟩`. You're also scored against a lazy "always Rug" guesser, so you know whether you beat a strategy that takes no skill.

### Built like a daily game
- **How to play** on first visit, **keyboard play** (`1` `2` `3` to call, `←` `→` to switch tokens, `Enter` to reveal)
- **Dramatic reveal**: tokens flip open one by one, verdict stamps (RUGGED / MOONED), live score, confetti on a perfect 5/5
- **Stats**: streaks, max streak, score distribution, countdown to the next Rugdle
- **"Why it matters"** tips on every fact, so players learn what each signal means
- **Archive** of past days for practice (doesn't affect streaks) and a **Verify** page that recomputes the answer hash in your browser

### 2. Twins
Paste any young Solana token. Rugdle computes its 48-hour profile from live CoinGecko data, finds the historical launches that looked most like it, and reports what happened to them next to the base rate across all launches:

> *Of 412 past tokens that looked like this one at 48 hours, 81% fell 90% or more within 7 days.*

Other tools give you a made-up score. Rugdle shows **what actually happened**, with the sample size, and answers *"not enough history"* when fewer than 30 past tokens are close enough.

### 3. Provably fair, playable in your feed
- **Answers are fixed in advance**: each day's answer hash is posted on Solana before the day starts, and the salt is published after it ends.
- **Lock your guesses** on Solana with your wallet before you reveal.
- **Blink**: every token can be played straight from an X post.

## Rules

Measured on hourly closes from the price at the **48-hour mark (T0)**, over the following **7 days**:

| Outcome | Definition |
|---|---|
| 🚀 Rocket | Reached **2x or more** of the T0 price at any point |
| 🪦 Rug | Never reached 2x, fell **90% or more** below T0, and ended the window still **85% or more** below it |
| 😐 Neither | Everything else |

Every day mixes all three outcomes (each 1–3 times), so the mix gives nothing away.

## How CoinGecko API is used

CoinGecko data is the whole product: every chart, fact, answer and Twins number comes from it.

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter` | Sampling launches by age (`pool_created_hour_min/max`) and `holder_count_min`. Holder counts don't drop when a token dies, so dead tokens stay in the sample and the base rates stay honest |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | Hourly price and volume from launch through T0 + 7 days, for both the launchpad pool and the post-graduation pool, stitched into one series |
| `GET /onchain/networks/solana/tokens/{address}/info` | Mint and freeze authority, launchpad graduation time and destination pool, plus holders, top-10 share, dev holdings and GT Score for Twins |
| `GET /onchain/networks/solana/tokens/{address}/holders_chart` | Holder count at 48h and holder growth on day 2 |
| `GET /onchain/networks/solana/tokens/{address}/pools` | Finding a live token's launch pool and supply for Twins |

**Look-ahead safety:** every feature is computed only from data before T0, and a unit test checks that changing prices after T0 leaves the features unchanged.

## How Solana is used

> Answer commitments for days **#9 to #29** are live on Solana devnet, posted from the game authority `FCD68N6bjCPn3SGVqmq7YiXbhekzm48HmwjQ8c9Y4KUq` before each day began. Signatures are in [`data/commitments.json`](data/commitments.json), and the in-app **Verify** page checks them.

| Feature | How |
|---|---|
| Answer commitments | `scripts/commit-days.ts` posts `rugdle:v1:answers:<day>:<sha256>` with the Memo program **before** each day starts. After the day ends, `/api/commitment?day=N` publishes the preimage (token ids, answers, salt) so anyone can recompute the hash |
| Guess locks | Players sign a memo `rugdle:v1:lock:<day>:<guesses>` from their wallet (Wallet Standard: Phantom, Solflare, Backpack…) before the reveal |
| Blinks | `/actions.json` + `/api/actions/play` implement the Solana Actions spec. Each call is a memo transaction, and a chained action reveals the answer |

## Architecture

```
scripts/collect.ts        CoinGecko → data/raw/ (cached, resumable)          ┐
scripts/build-dataset.ts  raw → features at T0 + 7-day labels → data/dataset.json ├ offline pipeline
scripts/commit-days.ts    daily answer hashes → Solana memos                 ┘

src/lib/features.ts       stitching, features, outcome rules (pure, tested)
src/lib/twins.ts          standardised nearest neighbours, calibrated radius
src/lib/puzzles.ts        HMAC-seeded daily selection, commitments (tested)
src/app/api/*             puzzle (no answers), reveal, commitment, twins (live), Blink actions, OG chart
src/app/*                 game, Twins, How it works
```

Answers never reach the browser before you submit your calls: `/api/puzzle` only sends data from before T0.

## Getting started

Requires Node.js 24+ (TypeScript scripts run natively, no build step).

```bash
git clone https://github.com/CapThunder19/Rugdle.git
cd Rugdle
npm install
cp .env.example .env.local      # add COINGECKO_API_KEY and a long random PUZZLE_SECRET
```

Build the dataset (about 10k API calls, roughly 30 minutes on an Analyst key):

```bash
npm run data:probe     # quick check that megafilter returns dead pools too
npm run data:collect   # download launch histories into data/raw/
npm run data:build     # write data/dataset.json
```

Run the app:

```bash
npm run dev            # http://localhost:3000
npm test               # outcome rules, look-ahead safety, puzzle selection, commitments
```

Optional, to post answer commitments on Solana:

```bash
npm run commit:keypair         # create an authority wallet, put the secret in .env.local
npm run commit:days -- --days=14
```

<details>
<summary>Troubleshooting: "Failed to load SWC binary" on Windows</summary>

Some Windows machines block Next.js's native compiler with Application Control. Rugdle includes the official WebAssembly build; point Next.js at it:

```powershell
$env:NEXT_TEST_WASM_DIR = "$PWD\node_modules\@next\swc-wasm-nodejs"
npm run dev
```
</details>

## Environment variables

| Variable | Purpose |
|---|---|
| `COINGECKO_API_KEY` | CoinGecko Pro API key (Analyst or above) |
| `PUZZLE_SECRET` | Seeds daily selection and salts commitments. Keep it private |
| `NEXT_PUBLIC_SOLANA_CLUSTER` | `devnet` or `mainnet-beta` |
| `NEXT_PUBLIC_SOLANA_RPC` | Optional custom RPC |
| `AUTHORITY_SECRET_KEY` | Wallet that posts answer commitments (scripts only) |

## Data attribution

Market, pool and holder data provided by [CoinGecko](https://www.coingecko.com/en/api).

Rugdle is a learning tool, not financial advice. Past outcomes don't guarantee future ones.
