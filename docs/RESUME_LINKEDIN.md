# Resume & LinkedIn — RideFair (Phase 4)

Copy/paste packaging for applications. Tone: **role-agnostic with a backend lean**.

Repo: `https://github.com/wihasmii/CabFair` · Tag: `portfolio-v1.0` · Branch: `main`

---

## Elevator pitch (2–3 sentences)

RideFair is a technical MVP exploring transparent rideshare economics: riders and drivers see the same itemized fare, and a mock payment capture produces a verifiable receipt proof. I built a hybrid system — Motoko canisters on ICP for rides and settlement, Node/PostgreSQL for real-time GPS — plus a React Native client with a local web demo. It is intentionally **not** a live TNC; regulatory constraints pushed scope toward a documented, interview-ready portfolio project.

---

## Resume — project block (backend lean)

**RideFair — Transparent Rideshare MVP**  
*React Native · TypeScript · Motoko (ICP) · Node.js · PostgreSQL · Mapbox · NFID*

- Designed a **hybrid architecture**: on-chain ride/payment records and receipt proofs; off-chain WebSocket + PostgreSQL for real-time GPS (cost/latency trade-off).
- Implemented a **rail-agnostic payment state machine** (authorize → capture/release) with Motoko canisters; authorize-before-match and capture-on-complete, including a defined capture-failure path.
- Hardened the ride API with **participant-only reads** and a **user→rides index** for history; documented CLI smoke tests for inter-canister settlement.
- Built the full client lifecycle (request → match → complete → receipt → history) with transparent fare breakdown UI and Jest tests aligned to canister fare math.
- Wrote employer-facing docs (architecture, ADRs, demo script, API tour) so reviewers can run and explain the system from `main`.

### Shorter variant (3 bullets)

- Hybrid ICP + off-chain GPS architecture for trust vs real-time performance.
- Authorize-early / capture-late payment flow in Motoko with mock rail and receipt proofs.
- End-to-end ride lifecycle, history, fare unit tests, and reproducible local demo docs.

### Alternate emphasis (if the posting is more full-stack)

Keep bullets 1–2; swap bullet 3–4 for:

- Unified rider/driver modes with live tracking, receipt share/copy, and platform-specific map bundling for web vs native.

---

## Resume — skills line (optional)

`Distributed systems · State machines · Motoko/ICP · REST/WebSocket · PostgreSQL · TypeScript · React Native · Jest · System design documentation`

---

## LinkedIn — About / Featured blurb

**Featured project: RideFair**

I built RideFair as a portfolio MVP for transparent rideshare pricing — itemized fares and verifiable receipts — after regulatory constraints made a live closed beta impractical.

**Highlights**
- Hybrid design: Motoko canisters for rides & settlement; Node + Postgres for GPS
- Payment lifecycle: authorize hold → match → capture on complete (mock rail)
- Full demo path on web + docs for architecture, decisions, and interview walkthrough

🔗 GitHub: https://github.com/wihasmii/CabFair  
📄 Start here: README · docs/ARCHITECTURE.md · docs/CANISTER_API_TOUR.md

---

## LinkedIn — Featured checklist

- [ ] Pin GitHub repo (default branch `main`)
- [ ] Optional: 2–3 min demo video (Loom) after a local two-browser run
- [ ] Optional: architecture screenshot (mermaid sequence from `docs/ARCHITECTURE.md` rendered, or the ASCII hybrid diagram)

---

## Talking points (30 seconds → deep dive)

| Length | Focus |
|--------|--------|
| 30s | Opaque pricing → transparent receipt + proof; technical MVP, not live TNC |
| 2 min | Authorize/capture design + why GPS is off-chain |
| 10 min | Follow `docs/DEMO.md`; deep dive `docs/CANISTER_API_TOUR.md` |

Full scripts: [`INTERVIEW_PREP.md`](INTERVIEW_PREP.md)

---

## What not to claim

- Real card charges or Stripe production  
- Live city operations / licensed TNC  
- Checkr, push notifications, or TestFlight beta cohort  
- “Production-ready at scale” — say **production-shaped MVP** instead  
