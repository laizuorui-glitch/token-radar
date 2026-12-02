# Token Radar

[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/c/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/laizuorui-glitch/token-radar/rank.svg)](https://make.fun/c/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/laizuorui-glitch/token-radar/reward.svg)](https://make.fun/c/token-radar-01)

**Every protocol whose token does not exist yet, ranked by what that token would be worth.**

Token Radar is a launch radar for the [make.fun token-radar-01 competition](https://make.fun/c/token-radar-01). It takes a frozen DefiLlama snapshot (2026-11-14, 758 protocols) and ranks every pre-token protocol by an implied token value learned from the live market — not from a hardcoded list of favourites.

## What it does

- **198 ranked protocols** — all 40 of the competition watchlist, plus every other pre-token protocol that passes the watchlist's own rule (pre-token, not a bridge / liquid-staking / restaking / CEX product, not a wrapped, staked or versioned name). 144 wrapped / staked / bridged products are set aside: their token already trades in another form.
- **A value model you can check, not a black box** — implied value = TVL × category multiple × growth × age × chains. The category multiple is the live market's own median market-cap / TVL for that category, learned from the snapshot's 158 live-token protocols (global median ×0.1691 where a category has too few live names). Growth is the 7-day TVL change clamped to -50%..+100%; age is how long the protocol has run with no token (0.70–1.20); chains adds up to ×1.10. No name is ever special-cased.
- **A dashboard that recomputes in the page** — search, category and chain filters, Watchlist / Early / All tabs, sortable columns, and a detail view per protocol that re-derives the implied value from the same inputs and shows it agrees with the board. A live-token reference table shows the 24 live names the multiples were learned from.
- **A farm plan for every row** — 6 concrete steps with costs and times (capital tier, gas, weekly action, hold period, claim safety, farm log), parameterised by category, chains, TVL and age.

## Top of the board

| Rank | Protocol | TVL | Implied value |
| --- | --- | --- | --- |
| 1 | Steakhouse Financial | $2.75B | $447.8M |
| 2 | Sentora Curator | $2.76B | $428.7M |
| 3 | Gauntlet | $1.58B | $268.8M |
| 4 | USDD | $1.06B | $168.8M |
| 5 | BitFi Basis | $214.9M | $133.4M |

## Run it

```sh
node main.ts --input path/to/snapshot.json   # writes board.json, data.js, dashboard/, screenshots/, dossier.json to $MAKEFUN_OUTPUT_DIR (default ./out)
```

Requires Node.js 22.18+. The dashboard is plain HTML/CSS/JS with no network calls: open `out/dashboard/index.html` in a browser.

## Data

Snapshot: DefiLlama `https://api.llama.fi/protocols`, fetched 2026-11-14T01:18:33Z, frozen in the competition kit (`input/snapshot.json`). Figures are a snapshot, not live prices — the board is a radar over that snapshot, and it says so on the page.

## Layout

- `main.ts` — the program: parses the snapshot, scores the board, writes the outputs.
- `lib/model.ts` — the radar-2 model (multiples, scoring, farm plans).
- `dashboard/` — the dashboard (index.html, app.css, app.js).
- `screenshots/` — the three board screenshots.
- `vendor/makefun-board.ts` — the kit's board/dossier library.
