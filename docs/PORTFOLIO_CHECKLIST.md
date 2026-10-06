# Portfolio checklist — your actions + Phase 6 lanes

Agent-completed work lives on `main`. **This file tracks what only you can do** (demos, rehearsal, LinkedIn clicks) and optional Phase 6 boosts by role.

Related: [INTERVIEW_PREP.md](INTERVIEW_PREP.md) · [RESUME_LINKEDIN.md](RESUME_LINKEDIN.md) · [DEMO.md](DEMO.md)

---

## A. In person / only you (do these)

### Rehearsal
- [ ] Read **30s pitch** aloud, timed ([INTERVIEW_PREP.md](INTERVIEW_PREP.md))
- [ ] Deliver **STAR #2 (payments)** cold, no notes
- [ ] Deliver **one more STAR** cold (hybrid storage or scope pivot)
- [ ] Dry-run: open README + ARCHITECTURE while talking (simulate screen share)
- [ ] Optional: full **10-min live demo** following [DEMO.md](DEMO.md)

### Capture assets
- [ ] Local services up → complete one two-browser ride
- [ ] Screenshot: **ReceiptScreen** (rider) with fare + verified proof
- [ ] Screenshot: **ReceiptScreen** (driver) with industry callout
- [ ] Screenshot: **Ride history** list
- [ ] Optional: screenshot of hybrid diagram / mermaid (GitHub or mermaid.live render)
- [ ] Drop images into `docs/screenshots/` (or repo root `screenshots/`) and link from README “Screenshots” section

### Record / publish
- [ ] Record **2–3 min Loom** (or phone) walkthrough — pitch → request → complete → receipt
- [ ] Paste resume block from [RESUME_LINKEDIN.md](RESUME_LINKEDIN.md) into your resume PDF
- [ ] LinkedIn Featured: pin **GitHub repo** (`main`)
- [ ] LinkedIn Featured: add Loom (if recorded) and/or architecture screenshot
- [ ] Spot-check resume bullets match what you’ll say (no Stripe-live / TNC claims)

### Nice-to-have hygiene
- [ ] Confirm `npm test` still green before interviews
- [ ] Bookmark smoke_tests + CANISTER_API_TOUR for backend panels

---

## B. Phase 6 — explore by lane

You don’t need all three. Pick **one primary** for applications; skim the others for interview flexibility.

### Lane 1 — Full-stack / mobile

**Goal:** Prove RN UX, dual-mode product, and shipping on device — not only web.

| Boost | Effort | Why it helps |
|-------|--------|--------------|
| iOS simulator (or device) demo recording | Medium | Shows native path beyond web portfolio |
| Highlight mode toggle + live tracking + receipt UX in video | Low | Product/fullstack signal |
| Short before/after or component callout (`FareBreakdownCard`) | Low | UI craft |
| One native-only note in README (“also runs via `npm run ios`”) | Low | Completeness |

**Skip unless needed:** Android parity, Fleetbase in-app nav, pixel-perfect redesign.

**Talk track:** “Web is the fastest demo; native uses Mapbox with platform-specific bundles so we don’t load native maps on web.”

---

### Lane 2 — Backend / systems

**Goal:** Lead with canisters, settlement, access control, and ops clarity.

| Boost | Effort | Why it helps |
|-------|--------|--------------|
| Already done: CANISTER_API_TOUR + smoke_tests + sequence diagram | — | Use these first |
| One rendered sequence/architecture image in README | Low | Visual for Featured |
| Expand smoke_tests with one more edge case (release/cancel) if missing | Medium | Thoroughness |
| **Minimal hosted GPS aggregator** (Railway Postgres + service) | Higher | “Runs without my laptop” |
| Tiny load note: “matching is B1; B2 would add timeout/retry” in interview | Low | Senior judgment |

**Skip unless needed:** Full B2 orchestrator, Stripe Connect production, mainnet deploy (unless ICP-focused — see Lane 3).

**Talk track:** Authorize-early/capture-late, participant-only `getRide`, hybrid data placement.

---

### Lane 3 — Web3 / ICP-adjacent

**Goal:** Emphasize trust artifacts without crypto jargon in the product UI.

| Boost | Effort | Why it helps |
|-------|--------|--------------|
| README subsection: “What the verification code means” (plain language) | Low | Differentiator |
| Point to SHA256 proof on capture + immutable payment/ride records | Low | On-chain story |
| Rail-agnostic design (`#mock` / `#stripe` / `#icpLedger`) as extension point | Low | Systems + crypto fluency |
| Optional: **local → IC mainnet** deploy of canisters (read-only demo IDs in docs) | Higher | ICP employer signal |
| Keep UI copy: “Receipt verified,” never “wallet/canister/principal” | Ongoing | Product taste |

**Skip unless needed:** Tokens, DAO, public block explorer UI, requiring users to hold ICP for the demo.

**Talk track:** “Blockchain for auditability of receipts and settlement state — not for GPS or PII.”

---

## C. Suggested order if you only have a weekend

1. Rehearse pitch + STAR #2 (1 hour)  
2. Two-browser ride + 3 screenshots (1–2 hours)  
3. Paste resume + pin LinkedIn repo (30 min)  
4. Pick **one** Phase 6 lane boost (half day) — backend: render diagram; mobile: iOS clip; web3: plain-language proof section  

---

## D. Status legend

| Status | Meaning |
|--------|---------|
| Done on `main` | Phases 1–5 docs, code, PR merge, tag |
| **Your action** | Section A above |
| Optional | Section B lane boosts |
