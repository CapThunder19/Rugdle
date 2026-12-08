<div align="center">

# Rugdle

**Learn from thousands of dead tokens, so you don't become one.**

A daily game built on real Solana token history, plus a *Twins* check that shows what actually happened to tokens that looked like the one you're about to buy.

Built for **Long Tail: a CoinGecko API Hackathon on Solana**, Consumer Apps track.

</div>

---

> 🚧 Work in progress. This README is updated at every milestone.

## The problem

Thousands of tokens launch on Solana every day. Most of them collapse, a few explode, and new users can't tell which is which. The best teacher would be history, but dead tokens vanish from screeners, so nobody learns from them.

## What Rugdle does

### 1. The daily game
- Every day you get **5 real Solana tokens** that launched in the past few weeks, with their names hidden.
- You see each one as it looked **48 hours after launch**: price chart, volume, holder growth and basic safety facts.
- You call it: **🚀 Rocket**, **🪦 Rug** or **😐 Neither**.
- The chart then plays forward to show what really happened, along with the signal you should have noticed.
- You share your result: `Rugdle #12 🟩🟩🟥🟩🟨`

### 2. Twins
Paste any young Solana token and Rugdle finds the historical tokens whose 48-hour profile looked most like it, then tells you what happened to them:

> *"Of 412 tokens that looked like this one, 81% fell 90% or more within 7 days."*

Other tools give you a made-up risk score. Rugdle shows you **base rates from real history**, with the sample size, and says "not enough history" when the sample is too small.

## Rules (exact definitions)

Measured from the price at the **48-hour mark (T0)**, over the following **7 days**:

| Outcome | Definition |
|---|---|
| 🚀 Rocket | Price reached **2x or more** of the T0 price at any point in the 7 days |
| 🪦 Rug | Never reached 2x, fell **90% or more** below the T0 price, and ended the window still **85% or more** below it |
| 😐 Neither | Everything else |

## Tech stack

- **Next.js** (App Router, TypeScript), **Tailwind CSS**
- **CoinGecko API** (onchain endpoints) for all market and holder data
- **Solana** for answer commitments, guess locks and Blinks

## Getting started

```bash
git clone https://github.com/CapThunder19/Rugdle.git
cd Rugdle
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

## How CoinGecko API is used

_Coming soon._

## How Solana is used

_Coming soon._

## Data attribution

Market, pool and holder data provided by [CoinGecko](https://www.coingecko.com/en/api).
