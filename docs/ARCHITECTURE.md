# Architecture — RideFair

Short technical overview for reviewers and interviews. For product history see [`CabFair_PRD_MVP_v1.2.md`](CabFair_PRD_MVP_v1.2.md) (historical name; product is now RideFair). For *why* choices were made see [`DECISIONS.md`](DECISIONS.md).

---

## 1. Hybrid placement

RideFair splits trust-sensitive data from real-time data:

```text
                    TRUST / AUDIT                         REAL-TIME / COST
              ┌─────────────────────────┐           ┌─────────────────────────┐
              │  ICP Motoko canisters   │           │  gps-aggregator         │
              │  profiles · rides       │           │  Postgres + geohash     │
              │  payments · receipts    │           │  WebSocket driver pings │
              │  proof hashes           │           │  GET /drivers/nearby    │
              └─────────────────────────┘           └─────────────────────────┘
```

| Concern | Store | Rationale |
|---------|-------|-----------|
| Ride lifecycle + fare | `ride_canister` | Shared source of truth for both parties |
| Settlement + proof | `payment_canister` | Authorize / capture / release; SHA256 on capture |
| Who may drive | `driver_canister` | Approval + online flag |
| Spatial candidates | Off-chain → `location_canister` | Heavy GPS stays cheap; index supports matching |
| PII | Never on-chain | Privacy / regulatory |

---

## 2. Canister map

| Canister | Responsibility |
|----------|----------------|
| `user_canister` | Profile, mode preference |
| `driver_canister` | Vehicle profile, approval, online status |
| `location_canister` | Geohash-oriented matching helpers / driver location views |
| `ride_canister` | Ride state machine, fare calculation, payment gates |
| `payment_canister` | Rail-agnostic settlement (mock live; Stripe/ledger stubbed) |

Inter-canister highlights:

- `ride_canister` → `payment_canister` for verify / capture / release
- Matching assigns driver; payment informed of driver when matched
- Local IDs are hardcoded between payment ↔ ride — **re-sync after `dfx start --clean`**

---

## 3. Ride lifecycle

```text
requested
    │  (payment must be #authorized before match proceeds)
    ▼
matched ──► driverEnRoute ──► inProgress ──► completed
    │                              │              │
    │                              │              └── capturePayment (inside completeRide)
    └── noDriversAvailable / cancel ──► releasePayment
```

Participant rules:

- `getRide` — caller must be passenger or assigned driver
- `getMyRides` — indexed by user for history screens

---

## 4. Payment flow (backend-critical)

```text
requestRide
    → authorizePayment (estimated fare × ~1.20 hold, mock rail)
    → runMatching (B1 client orchestrator)
    → … ride …
    → completeRide
         → calculateFare(actual distance/duration)
         → capturePayment
              ok  → #captured + blockchainProof
              err → ride still #completed; payment #failed
```

### Sequence (happy path)

```mermaid
sequenceDiagram
  actor Rider
  actor Driver
  participant App as Client / B1 orchestrator
  participant Ride as ride_canister
  participant Pay as payment_canister
  participant GPS as gps-aggregator

  Rider->>Ride: requestRide
  Ride-->>Rider: ride (#requested) + estimatedFare
  Rider->>Pay: authorizePayment (est × 1.20)
  Pay-->>Rider: #authorized
  App->>GPS: GET /drivers/nearby
  GPS-->>App: candidates
  App->>Ride: matchDriver
  Ride->>Pay: verifyAuthorization / setDriver
  Ride-->>App: #matched
  Driver->>Ride: acceptRide
  Ride-->>Driver: #driverEnRoute
  Driver->>Ride: startRide
  Ride-->>Driver: #inProgress
  Driver->>Ride: completeRide(distance, duration)
  Ride->>Ride: calculateFare
  Ride->>Pay: capturePayment
  Pay-->>Ride: #captured + proof
  Ride-->>Driver: #completed
  Rider->>Ride: getRide / getMyRides
  Rider->>Pay: getPaymentByRideId
```

Frontend surfaces the same canonical fare (prefer payment fare breakdown → actual → estimate) on rider and driver receipts.

**CLI walkthrough:** [`ridefair-canisters/docs/smoke_tests.md`](../ridefair-canisters/docs/smoke_tests.md) · narrative tour: [`CANISTER_API_TOUR.md`](CANISTER_API_TOUR.md)

---

## 5. Matching (B1)

Today matching runs **in the client** after authorize:

1. Query aggregator `GET /drivers/nearby`
2. Ask `location_canister` / nearest selection helpers
3. `matchDriver` or `setNoDriversAvailable`

**Not in scope yet:** backend orchestrator (B2) with retries, 30s accept timeout, push-driven offers.

---

## 6. Client topology

- **RiderStack / DriverStack** — mode-themed navigation
- **Web** — platform-specific map stubs so `@rnmapbox/maps` is not pulled into the browser bundle
- **Driver nav** — deep-link to system maps (Option C), not in-app turn-by-turn

---

## 7. Local runtime topology

| Process | Port / role |
|---------|-------------|
| `dfx` replica | ICP API |
| `frontend` + `dev-proxy` | **:8081** proxies `/api` → replica, `/gps` → aggregator |
| `gps-aggregator` | **:3001** HTTP + WebSocket |

Canonical browser URL for demos: `http://localhost:8081`
