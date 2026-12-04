# RideFair

**Transparent rideshare MVP** — a portfolio-grade full-stack project exploring fair driver economics through itemized fare breakdowns and verifiable on-chain receipts.

> **Scope:** This is a **technical MVP**, not a live transportation network. Regulatory / TNC licensing constraints make a closed beta impractical. Payments use a **mock rail**; canisters and GPS run **locally**. No real money moves.

RideFair demonstrates hybrid system design: **Internet Computer (ICP) Motoko canisters** for trust and settlement records, **off-chain Node + PostgreSQL** for real-time GPS, and a **React Native** client with rider/driver modes. Primary demo path is **web** (`npm run demo` from the repo root).

---

## Why it exists

Talking with my Uber and Lyft Drivers on the way to the Airport or home from the bar, I realized that the fee I paid was much larger than the earnings they received. Rideshare apps have undue influence over the markets they create, dictating rates, the available transactions, and engaging in price discrimination. Blockchain systems are suited to removing the bottlenecks that enable this power imbalance, and RideFair is the first step offering transparent pricing, verifiable receipts, and fast, secure payments.

---

## Tech stack

| Layer | Tech |
|-------|------|
| Client | React Native (Expo), TypeScript, Zustand, React Navigation, Mapbox |
| Auth | NFID (“Sign in with Email”) |
| On-chain | Motoko canisters on ICP (`user`, `driver`, `location`, `ride`, `payment`) |
| Off-chain | Node.js GPS aggregator, PostgreSQL + geohash, WebSocket |
| Payments | Mock authorize / capture / release (Stripe rail stubbed) |

---

## Architecture (hybrid)

```text
┌─────────────────┐     authorize / capture      ┌──────────────────┐
│  Rider / Driver │ ───────────────────────────► │ payment_canister │
│  React Native   │                              │ (mock settlement │
│  (+ web demo)   │ ◄── receipts, ride state ─── │  + proof hash)   │
└────────┬────────┘                              └────────▲─────────┘
         │                                                │
         │ match / lifecycle                              │ gated by
         ▼                                                │ ride_canister
┌─────────────────┐     nearby drivers           ┌────────┴─────────┐
│ gps-aggregator  │ ──► location_canister ─────► │  ride_canister   │
│ Node + Postgres │     (candidates / index)     │  state machine   │
│ WebSocket :3001 │                              │  + fare calc     │
└─────────────────┘                              └──────────────────┘
```

| Data | Where | Why |
|------|-------|-----|
| Profiles, rides, receipts, payment records | ICP | Trust, immutability, auditability |
| Real-time GPS | PostgreSQL + WebSocket | Cost, latency |
| PII (SSN, etc.) | Never on-chain | Privacy |
| Cards | Stripe (stubbed) | PCI — not implemented in demo |

Deeper writeups: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/DECISIONS.md`](docs/DECISIONS.md) · [`docs/CANISTER_API_TOUR.md`](docs/CANISTER_API_TOUR.md) · [`docs/RESUME_LINKEDIN.md`](docs/RESUME_LINKEDIN.md) · [`docs/INTERVIEW_PREP.md`](docs/INTERVIEW_PREP.md)

---

## Engineering signals (portfolio)

| Signal | Evidence |
|--------|----------|
| End-to-end domain flow | Request → authorize → match → complete → receipt → history |
| Payment state machine | Mock authorize / capture / release; capture-failure path |
| Correctness | Jest fare tests (`npm test`) aligned with Motoko fare math |
| Access control | Participant-only `getRide`; indexed `getMyRides` |
| Documented trade-offs | 8 ADRs in `docs/DECISIONS.md` |
| Reproducible demo | README + `docs/DEMO.md` + canister smoke tests |

---

## Quick start (local demo)

**Prerequisites:** [Node.js](https://nodejs.org/), [dfx](https://internetcomputer.org/docs/current/developer-docs/setup/install/), and either [Docker](https://docs.docker.com/get-docker/) or a local Postgres you point at with `gps-aggregator/.env` (see `gps-aggregator/.env.example`).

From the repo root:

```bash
npm run demo
```

Opens **`http://localhost:8081`** (CORS proxy to the app, ICP, and GPS). The script starts or reuses:

| Service | Port | Notes |
|---------|------|--------|
| Web app (use this URL) | **8081** | Proxy — do not use Expo’s internal `:8082` for ICP/GPS |
| GPS aggregator | 3001 | Health: `http://127.0.0.1:3001/health` |
| ICP replica | 4943 | `dfx ping` |
| Postgres | 5432 | Docker only if nothing is already listening; otherwise uses `DATABASE_URL` in `gps-aggregator/.env` |

It also deploys canisters when needed and rewrites canister IDs in the frontend and Motoko sources.

Map tiles need `EXPO_PUBLIC_MAPBOX_TOKEN` in `frontend/.env` (see `frontend/.env.example`). The rest of the demo runs without it. Manual multi-terminal startup: [`AGENTS.md`](AGENTS.md).

### Stop

- **Ctrl+C** in the demo terminal stops the web app and GPS aggregator. Postgres and the ICP replica **keep running**, so the next `npm run demo` reuses them.
- Before shutting down the computer, stop the replica cleanly:

```bash
npm run demo:stop
```

Postgres is left up; use `docker compose down` if this demo started it via Docker.

### Unclean shutdown recovery

If the computer restarts while the replica is running, PocketIC’s saved data can be left incomplete (`Failed to initialize PocketIC … 400 Bad Request` if you run `dfx start` by hand). The next `npm run demo` detects that, repairs the data (accounts and rides kept), and only if repair fails resets to a fresh replica — moving the old data to `ridefair-replica-backup` under your dfx data directory (Linux: `~/.local/share/dfx/ridefair-replica-backup`; latest copy only). Logic: `scripts/replica-state.mjs` (`npm run test:scripts`).

### Sanity checks

```bash
dfx ping
curl http://127.0.0.1:3001/health
curl "http://localhost:8081/gps/drivers/nearby?lat=38.9072&lon=-77.0369"
curl "http://localhost:8081/api/v2/status"
```

---

## Demo flow (two browsers)

Interview-oriented steps: [`docs/DEMO.md`](docs/DEMO.md)

1. **Rider** — sign in, **Demo location: Dupont Circle** (or another landmark), set dropoff, confirm ride  
   → `requestRide` → **mock authorize** (hold) → matching  
2. **Driver** — separate browser profile, Driver mode, **Demo location: Near Dupont Circle** (the matching “near” chip), **Go Online**  
   → accept → en route (Navigate opens Google Maps on web) → start → complete  
3. Both see **ReceiptScreen** (fare breakdown + verification code when captured)  
4. Open **Past rides** / **Ride history** → same receipt → share / copy proof  

CLI smoke tests: [`ridefair-canisters/docs/smoke_tests.md`](ridefair-canisters/docs/smoke_tests.md) · API narrative: [`docs/CANISTER_API_TOUR.md`](docs/CANISTER_API_TOUR.md)

---

## Key design decisions

| Decision | Choice | Trade-off |
|----------|--------|-----------|
| Payment timing | Authorize **before** match; capture **inside** `completeRide` | Prevents “free rides”; capture failure → ride still `#completed`, payment `#failed` |
| Hold buffer | ~20% over estimated fare | Covers fare variance without over-holding forever |
| GPS | Off-chain aggregator | Real-time without burning cycles |
| Matching | Client-side B1 orchestrator | Simple for MVP; no server retries / accept timeout yet |
| Navigation | External system maps | Skip in-app turn-by-turn for portfolio scope |
| PII | Never on ICP | Non-negotiable |

Full list: [`docs/DECISIONS.md`](docs/DECISIONS.md)

---

## What’s real vs mocked

| Piece | Status |
|-------|--------|
| Ride state machine, fare math, receipts | Real (local ICP) |
| Mock payment authorize / capture / release + proof hash | Real mock rail |
| Stripe / ICP ledger rails | Stubbed (`#stripe`, `#icpLedger` not enabled) |
| GPS nearby + WebSocket pings | Real (local Postgres + aggregator) |
| NFID sign-in | Real (dev / local) |
| Driver background checks (Checkr) | Not integrated — manual/dev approval |
| Push notifications, TestFlight, hosted infra | Deferred (not portfolio scope) |

---

## Quality gates

From `frontend/`:

```bash
npm test              # fare unit tests
npm run typecheck
npm run lint
```

Manual checklist: [`agent_docs/testing.md`](agent_docs/testing.md) (Phase 3c receipt / history)

---

## Project layout

```text
RideFair/
├── frontend/              # Expo React Native + web demo
├── ridefair-canisters/     # Motoko canisters + smoke_tests.md
├── gps-aggregator/        # Express + WebSocket + PostgreSQL
├── docs/                  # ARCHITECTURE, DECISIONS, DEMO, CANISTER_API_TOUR (+ historical PRD)
├── agent_docs/            # Agent/dev reference (stack, patterns, testing)
└── AGENTS.md              # Source of truth (Portfolio Edition)
```

---

## Screenshots

<img width="1920" height="1009" alt="Screenshot from 2026-12-03 16-21-32" src="https://github.com/user-attachments/assets/80a10ad6-54bd-4b8c-bb01-e5741728af95" />
<img width="1920" height="1009" alt="Screenshot from 2026-12-03 16-21-39" src="https://github.com/user-attachments/assets/482c673d-1987-4092-8058-b4f98508e5e5" />
<img width="1920" height="1009" alt="Screenshot from 2026-12-04 13-40-22" src="https://github.com/user-attachments/assets/b72fec76-9343-4a57-95c2-b4f1697a8b99" />


---

## License / status

Personal portfolio project. Not affiliated with any rideshare company. Not available as a public transportation service.
