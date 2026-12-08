<div align="center">

# 🪦🚀 Rugdle

### Learn from thousands of dead tokens, so you don't become one.

A daily guessing game built on real Solana token history, plus **Twins**: a check that shows what actually happened to past tokens that looked like the one you're about to buy.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Solana](https://img.shields.io/badge/Solana-devnet-9945FF?logo=solana&logoColor=white)](https://solana.com)
[![Data: CoinGecko](https://img.shields.io/badge/Data-CoinGecko%20API-8DC63F)](https://www.coingecko.com/en/api)
[![Tests](https://img.shields.io/badge/tests-16%20passing-brightgreen)](#testing)

**Long Tail: a CoinGecko API Hackathon on Solana** · Consumer Apps track

### [▶ Play now at rugdle.vercel.app](https://rugdle.vercel.app)

[Try the Blink](https://dial.to/?action=solana-action:https://rugdle.vercel.app/api/actions/play&cluster=devnet) · [Twins](https://rugdle.vercel.app/twins) · [Verify the answers](https://rugdle.vercel.app/verify)

[Overview](#overview) · [Features](#features) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Getting started](#getting-started) · [Architecture](#architecture)

</div>

<p align="center">
  <img src="docs/screenshots/play.png" width="49%" alt="A real token, frozen 48 hours after launch" />
  <img src="docs/screenshots/reveal.png" width="49%" alt="The reveal: what actually happened next" />
</p>

---

## Overview

Thousands of tokens launch on Solana every day. Most collapse, a few explode, and new users have no way to tell them apart. History is the best teacher, but dead tokens disappear from screeners, so the lessons disappear with them. Risk scanners hand out scores, but nobody can check what those scores are based on.

**Rugdle turns that history into a game.** Every day, players see five real tokens exactly as they looked 48 hours after launch, with names hidden, and call what happened next. Then the chart plays forward and shows the truth.

| | |
|---|---|
| **Real data, no survivorship bias** | 941 Solana launches from Nov 8–29, 2026, dead tokens included, all from CoinGecko's onchain API |
| **Honest scoring** | Each player is scored against an "always Rug" strategy that takes no skill |
| **Provably fair** | Each day's answer hash is posted on Solana before the day begins |
| **Useful beyond the game** | Twins applies the same 48-hour profile to any live token |

## Features

### 🎮 The daily game
- **Five real tokens a day**, frozen at the 48-hour mark: price chart, volume, market cap, holders, holder growth and mint/freeze authority.
- **Three calls:** 🚀 **Rocket**, 🪦 **Rug** or 😐 **Neither**.
- **A staged reveal:** each chart plays forward through the next 7 days, with RUGGED / MOONED stamps and confetti on a perfect 5/5.
- **The tell:** after each reveal, Rugdle points out the 48-hour signal that best fit what really happened. For example: *"Holders at 48h: 93. For comparison, typical for rockets 300, rugs 1,178, the rest 476."*
- **A shareable result:** `Rugdle #12 4/5 🟩🟩🟥🟩🟩`.
- **Built like a daily game:**
  - a first-visit tutorial and keyboard play (`1` `2` `3` to call, `←` `→` to move, `Enter` to reveal)
  - streaks and a score distribution
  - a countdown to the next puzzle
  - "why it matters" tips on every fact
  - an archive of past days for practice

### 🔍 Twins
Paste the address of any young Solana token. Rugdle builds its 48-hour profile from live CoinGecko data, finds the historical launches that looked most like it, and reports what happened to them next to the base rate across all launches.

Twins always shows how many past tokens matched. When fewer than **30** are close enough, it says **"not enough history"** rather than guessing.

### ⛓️ Built on Solana
- **Answer commitments:** each day's answer hash is posted as a memo before the day starts, and the answers are published after it ends.
- **Guess locks:** players can sign their calls onchain with their wallet before the reveal.
- **Blinks:** any token can be played straight from an X post through Solana Actions.
- **A Verify page** recomputes the hash in your browser and links to the memo on Solana Explorer.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/how-to-play.png" alt="How to play" /><br/><sub><b>How to play:</b> a first-visit tutorial</sub></td>
    <td width="50%"><img src="docs/screenshots/calls-in.png" alt="All calls made" /><br/><sub><b>Calls in:</b> ready to lock on Solana and reveal</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/twins.png" alt="Twins" /><br/><sub><b>Twins:</b> what happened to past tokens that looked like this one</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/mobile.png" width="55%" alt="Mobile" /><br/><sub><b>Mobile:</b> fully responsive</sub></td>
  </tr>
</table>

## How it works

### Outcome rules
Outcomes are measured on hourly closes, starting from the price at the **48-hour mark (T0)** and running for the following **7 days**:

| Outcome | Definition |
|---|---|
| 🚀 Rocket | Reached **2x or more** of the T0 price at any point |
| 🪦 Rug | Never reached 2x, fell **90% or more** below T0, and ended the window still **85% or more** below it |
| 😐 Neither | Everything else |

Each day includes every outcome one to three times, so the mix of answers gives nothing away.

### The dataset

| | |
|---|---|
| Tokens | **941** Solana launches (175 rockets · 92 rugs · 674 neither) |
| Launch window | Nov 8 – Nov 29, 2026, across every DEX |
| Sampling | By launch age and holder count, never by current volume, so tokens that later died stay in the sample |
| Launch point | Each token's earliest pool, with price history stitched across its launchpad pool and graduation pool |
| Minimum activity | At least $10k of trading volume in the first 48 hours |
| Puzzle pool | 745 tokens with complete facts, about six weeks of daily puzzles |

The dataset is committed at [`data/dataset.json`](data/dataset.json), so the game runs without an API key.

### No look-ahead
Every feature is computed only from data before T0. A unit test changes every price after T0 and checks that no feature changes. `/api/puzzle` sends only pre-T0 data, so answers never reach the browser before a player submits their calls.

### Does Twins work?
Twins uses a nearest-neighbour model over 10 standardised features. It was evaluated with leave-one-out on the full dataset (`npm run data:evaluate`):

| Metric | Twins | Base rate |
|---|---|---|
| Brier score (lower is better) | **0.344** | 0.411 |
| Coverage (enough history to answer) | 65% | 100% |
| Rug share among twins: real rugs vs other tokens | **23%** vs 6% | — |
| Rocket share among twins: real rockets vs other tokens | **23%** vs 17% | — |

Twins is clearly better than the base rate at spotting rugs, and only somewhat better at spotting rockets. It reports what happened to similar tokens. It does not predict what a given token will do.

## CoinGecko API usage

CoinGecko is the source of every chart, fact, answer and Twins number in Rugdle.

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter` | Sampling launches by age (`pool_created_hour_min/max`) and `holder_count_min`. Holder counts don't drop when a token dies, which keeps dead tokens in the sample. |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | Hourly price and volume from launch to T0 + 7 days, for both the launchpad pool and the graduation pool |
| `GET /onchain/networks/solana/tokens/{address}/info` | Mint and freeze authority, launchpad graduation time and destination pool, and holder data |
| `GET /onchain/networks/solana/tokens/{address}/holders_chart` | Holder count at 48 hours and holder growth on day 2 |
| `GET /onchain/networks/solana/tokens/{address}/pools` | Finding each token's launch pool and supply, for the dataset and for live Twins |

## Solana usage

> Answer commitments for days **#9 to #29** are live on Solana devnet. They were posted by the game authority [`FCD68N6bjCPn3SGVqmq7YiXbhekzm48HmwjQ8c9Y4KUq`](https://explorer.solana.com/address/FCD68N6bjCPn3SGVqmq7YiXbhekzm48HmwjQ8c9Y4KUq?cluster=devnet) before each day began. Every signature is listed in [`data/commitments.json`](data/commitments.json).

| Feature | Implementation |
|---|---|
| Answer commitments | `scripts/commit-days.ts` posts `rugdle:v1:answers:<day>:<sha256>` with the Memo program before each day starts. Once the day ends, `/api/commitment?day=N` publishes the preimage (token ids, answers and salt), so anyone can recompute the hash. |
| Guess locks | Players sign a memo, `rugdle:v1:lock:<day>:<guesses>`, from their wallet before the reveal. Works with Wallet Standard wallets such as Phantom, Solflare and Backpack. |
| Blinks | `/actions.json` and `/api/actions/play` implement the Solana Actions spec. Each call is a memo transaction, and a chained action reveals the answer. |

## Architecture

```
┌─────────────────────── offline pipeline ───────────────────────┐
│ scripts/collect.ts        CoinGecko → data/raw/ (cached, resumable)
│ scripts/build-dataset.ts  features at T0 + 7-day labels → data/dataset.json
│ scripts/commit-days.ts    daily answer hashes → Solana memos
└────────────────────────────────────────────────────────────────┘

src/lib/features.ts     candle stitching, features, outcome rules (pure, tested)
src/lib/twins.ts        standardised nearest neighbours, calibrated radius
src/lib/puzzles.ts      HMAC-seeded daily selection and commitments (tested)
src/lib/tells.ts        the 48-hour signal shown after each reveal
src/app/api/*           puzzle, reveal, commitment, twins, Blink actions, OG chart image
src/app/*               game, Twins, archive, verify, how it works
```

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Solana Web3.js and Wallet Adapter · plain CSS. The scripts run directly on Node 24, with no build step.

## Getting started

### Prerequisites
- Node.js **24+**
- A CoinGecko Pro API key (Analyst plan or above). It's needed only for Twins and for rebuilding the dataset; the daily game runs without one.

The hosted version is at **[rugdle.vercel.app](https://rugdle.vercel.app)**. To run it locally:

### Install and run

```bash
git clone https://github.com/CapThunder19/Rugdle.git
cd Rugdle
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `COINGECKO_API_KEY` | For Twins and the data scripts | CoinGecko Pro API key |
| `PUZZLE_SECRET` | Yes | Seeds the daily selection and salts the commitments. Keep it private. |
| `NEXT_PUBLIC_SOLANA_CLUSTER` | Yes | `devnet` or `mainnet-beta` |
| `NEXT_PUBLIC_SOLANA_RPC` | No | Custom RPC endpoint |
| `AUTHORITY_SECRET_KEY` | Scripts only | The wallet that posts answer commitments. Never deploy it. |

### Scripts

| Command | Description |
|---|---|
| `npm run dev` / `build` / `start` | Run the app in development, build it, or serve the build |
| `npm test` | Run the unit tests |
| `npm run lint` | Run ESLint |
| `npm run data:probe` | Quick check that megafilter returns dead pools |
| `npm run data:collect` | Download launch histories into `data/raw/` (resumable) |
| `npm run data:build` | Build `data/dataset.json` |
| `npm run data:evaluate` | Evaluate Twins with leave-one-out |
| `npm run commit:keypair` | Create an authority wallet for commitments |
| `npm run commit:days -- --days=21` | Post answer commitments, starting tomorrow |

Rebuilding the dataset takes about 10,000 API calls and roughly 30 minutes.

> ⚠️ Rebuilding `data/dataset.json` or changing `PUZZLE_SECRET` changes which tokens each day uses, so the answer hashes already posted will no longer match.

<details>
<summary><b>Troubleshooting:</b> "Failed to load SWC binary" on Windows</summary>

<br/>

Some Windows machines block Next.js's native compiler with Application Control. Rugdle includes the official WebAssembly build. To use it, point Next.js at it:

```powershell
$env:NEXT_TEST_WASM_DIR = "$PWD\node_modules\@next\swc-wasm-nodejs"
npm run dev
```
</details>

## Testing

```bash
npm test
```

The 16 unit tests cover the outcome rules, candle stitching, look-ahead safety, the daily puzzle selection (no repeats across days, and every outcome appears each day) and the commitment hashes.

## Acknowledgements

- Market, pool and holder data from [CoinGecko](https://www.coingecko.com/en/api).
- Built for the [Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail) by CoinGecko and Superteam.

## Disclaimer

Rugdle is an educational tool, not financial advice. Past outcomes don't guarantee future results.
