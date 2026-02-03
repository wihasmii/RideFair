# Technical Design Document: CabFair MVP
## Version: 1.2
**Date:** January 26, 2026  
**Status:** Ready for Implementation  
**Developer Profile:** Intermediate (Strong CS fundamentals, learning practical development)  
**Timeline:** 5 months (Mar-Jul 2026)  
**Budget:** $1,200-1,800 total

---

## 📝 Revision History

### Version 1.2 - January 26, 2026

**REVISIONS:**

1. **Fixed Geohash Implementation** - Corrected to use ~1.1km × 1.1km square cells with latitude-corrected longitude precision
2. **Added Method Descriptions** - Documented all key methods in ride_canister
3. **Added generatePaymentId()** - Implemented missing payment ID generator using timestamp + counter
4. **Fixed Zustand Ride Interface** - Added missing `cancelled`, `driverEnRoute`, and `noDriversAvailable` states
5. **Added driver_canister Import** - Added missing import to ICP service layer for driver operations
6. **Added #noDriversAvailable State** - New state in ride_canister and Zustand for when no drivers are found
7. **UI Handling for No Drivers** - Added passenger UI for retry/cancel when no drivers available
8. **Fixed Timeline Dates** - Corrected Phase 2 from "Apr 1 - Jun 15" to "Apr 1 - May 31" (8 weeks)

### Version 1.1 - January 26, 2026

**MAJOR REVISIONS:**

1. **Enhanced Matching Algorithm** - Corrected radius expansion logic with proper cell-based search (radius 0→1→2→3)
2. **Driver Mode Validation** - Added approval checks to `toggleDriverMode()` with inter-canister verification
3. **Corrected Fare Calculation** - Fixed logic to work backwards from total (passenger pays total, driver gets remainder)
4. **Payment Implementation** - Added complete `createPayment()` function with blockchain proof generation
5. **Shared Types Module** - Added `FareBreakdown` type for inter-canister consistency
6. **New Appendix** - Advanced matching enhancements (progressive backfill, H3 migration, multi-city sharding)

### Version 1.0 - January 22, 2026
- Initial TDD based on PRD v1.1 (unified app architecture)

---

## Executive Summary

This Technical Design Document defines **HOW** to build CabFair based on your PRD requirements. It addresses your top technical concerns:

1. **ICP Canister Architecture (5/5 concern)** - Multi-canister design with hybrid on-chain/off-chain approach
2. **React Native Development (5/5 concern)** - Single app with mode toggle for drivers and passengers
3. **Real-time GPS & Matching (4/5 concern)** - Geohash algorithm with off-chain aggregation and progressive radius expansion
4. **Data Architecture (4/5 concern)** - What goes on-chain vs off-chain, privacy preservation

**Core Technical Decision:** Hybrid architecture that uses ICP for transparency/trust while keeping performance-critical operations off-chain.

---

## Technology Stack Overview

### Complete Stack at a Glance

- **Frontend:** React Native 0.73+ (TypeScript, Zustand, Mapbox)
- **Backend:** ICP Canisters (Motoko primary, Rust optional)
- **Off-Chain:** Node.js + WebSocket + PostgreSQL
- **Maps:** Mapbox Navigation SDK
- **Auth:** NFID (Internet Identity fork)
- **Payments:** Stripe (test mode → Connect)
- **Deploy:** iOS TestFlight → App Store

### Why This Stack

**React Native** - You chose this (Option A). Benefits:
- Larger community than Flutter
- JavaScript closer to Java than Dart
- Mature ICP integration (@dfinity/agent)
- Easier contractor hiring

**Motoko** - Primary canister language. Benefits:
- Designed for ICP (orthogonal persistence)
- Easier from Java background
- Your research: "Use Rust if you know it, otherwise Motoko"
- Can add Rust later if needed

**Hybrid Architecture** - Best of both worlds:
- ICP: Transparency, immutability, blockchain proofs
- Off-chain: Real-time GPS, cost efficiency
- Addresses your data architecture concern (4/5)

---

## Architecture Decision Records

### ADR-001: Single App with Mode Toggle

**Decision:** One React Native app for both drivers and passengers

**Context:**
- You clarified: "Same app, like early Uber"
- PRD originally mentioned separate apps

**Benefits:**
- 50% less code to write and maintain
- Easier to add driver features to passengers later
- Faster MVP development

**Implementation:**
```typescript
interface User {
  role: 'passenger' | 'driver' | 'both';
  isDriverMode: boolean; // Current mode
}

// App shows different UI based on mode
{user.isDriverMode ? <DriverStack /> : <PassengerStack />}
```

**Trade-off:** Slightly larger app size (~20MB vs ~15MB per app)

**Verdict:** Worth it for MVP speed

---

### ADR-002: Hybrid On-Chain/Off-Chain Architecture

**Decision:** Critical state on ICP, real-time data off-chain

**Context:** Your top concerns are ICP canisters (5/5) and data architecture (4/5)

**The Challenge:**
- ICP block time: ~1-2 seconds (actually fast enough for 3-second GPS updates)
- However, real challenges are:
  - **Cost:** 1,200 canister calls/hour/driver = expensive
  - **UX:** Users expect smooth 1-2 second updates, not jumpy 3-second intervals
  - **Battery:** Constant HTTPS requests drain battery vs WebSocket connections

**The Solution:**

**Driver Location Updates:**
```
Driver App (sends every 1-2 seconds via WebSocket)
    ↓ 
[GPS Aggregation Service] ← Lightweight WebSocket server
    ↓ (Aggregates to geohash every 10-30 seconds)
[ICP Location Service Canister]
    └─ Store: {userId, geohash, timestamp, mode: "driver"}
```

**What Goes Where:**

| Data Type | Storage | Why |
|-----------|---------|-----|
| User profiles | ICP (on-chain) | Need blockchain proof |
| Background check status | ICP (on-chain) | Transparency requirement |
| Ride receipts | ICP (on-chain) | Immutable proof |
| Real-time GPS | Off-chain | Too frequent for ICP, cost savings |
| PII (SSN, etc) | Off-chain encrypted | Privacy requirement |
| Credit cards | Stripe (external) | PCI compliance |

**Cost Savings:**
- Storing GPS on ICP: ~$500/month for 100 drivers
- Storing GPS off-chain: ~$5/month
- **Savings: $495/month (99% reduction)**

---

### ADR-003: Motoko First, Rust If Needed

**Decision:** Write all canisters in Motoko initially

**Comparison:**

| Factor | Motoko | Rust |
|--------|--------|------|
| Learning Curve | Easy (OOP-like) | Steep (ownership) |
| Dev Speed | Fast (less code) | Slower (verbose) |
| Performance | Good (sufficient) | Excellent |
| Community | Small (ICP only) | Large (general) |
| From Java | Similar concepts | Different paradigm |

**Your Path:**
1. Weeks 1-4: Learn Motoko basics
2. Weeks 5-12: Build all 6 canisters in Motoko
3. Weeks 13-17: Test with real rides
4. **If slow:** Rewrite location_canister in Rust

**Estimated Probability of Needing Rust:** 20%

**Reason:** Your MVP has only 20 test rides. Motoko easily handles <100 drivers.

**Contractor Trigger:**
- If matching algorithm >3 seconds consistently
- Budget: $500-750 for Rust rewrite (5-7 hours @ $100/hr)

---

### ADR-004: Zustand over Redux

**Decision:** Use Zustand for state management

**Why Redux is Popular:**
- Industry standard for React
- Powerful dev tools
- Great for complex state

**Why Zustand for MVP:**
- 90% simpler (20 lines vs 200 lines for same functionality)
- No boilerplate (actions, reducers, middleware)
- Built-in TypeScript support
- Persistent storage out of the box

**Code Comparison:**

```javascript
// Redux approach (simplified - still ~100 lines)
// 1. Define action types
const SET_USER = 'SET_USER';

// 2. Create action creators
const setUser = (user) => ({ type: SET_USER, payload: user });

// 3. Write reducer
function userReducer(state = null, action) {
  switch (action.type) {
    case SET_USER: return action.payload;
    default: return state;
  }
}

// 4. Configure store
const store = createStore(combineReducers({ user: userReducer }));

// 5. Connect component
const mapStateToProps = (state) => ({ user: state.user });
export default connect(mapStateToProps)(MyComponent);
```

```javascript
// Zustand approach (complete - ~10 lines)
import create from 'zustand';

const useStore = create((set) => ({
  user: null,
  setUser: (user) => set({ user }),
}));

// Use anywhere
const user = useStore(state => state.user);
const setUser = useStore(state => state.setUser);
```

**When to Reconsider:**
- If state becomes very complex (>15 stores)
- If you need time-travel debugging
- Not a concern for MVP

---

### ADR-005: NFID over Internet Identity

**Decision:** Use NFID for ICP authentication

**Options Compared:**

| Feature | Internet Identity | NFID |
|---------|------------------|------|
| UX | Device passkey (complex) | Email-based (familiar) |
| Recovery | Requires 2nd device | Email recovery |
| Terminology | "Authentication anchor" | "Sign in with email" |
| Mobile | Limited support | Native mobile |

**User Flow with NFID:**
1. User taps "Sign Up"
2. Enters email
3. NFID sends verification
4. User gets ICP Principal ID
5. No "blockchain" or "crypto wallet" shown

**Your PRD Requirement:**
> "No crypto jargon anywhere in UI"

NFID achieves this. Internet Identity would confuse non-technical users.

**Implementation:**
```typescript
import { NFID } from '@nfid/react-native';

const auth = await NFID.authenticate({
  appName: 'CabFair',
  derivationOrigin: 'https://cabfair.com'
});

// Returns: Principal ID (pseudonymous identity)
```

---

## System Architecture

### Complete System Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     CabFair Mobile App                       │
│                (React Native + TypeScript)                   │
│                                                              │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐       │
│  │ Passenger UI │ │  Driver UI   │ │  Shared UI   │       │
│  │              │ │              │ │              │       │
│  │ - Request    │ │ - Go Online  │ │ - Auth       │       │
│  │ - Track      │ │ - Accept     │ │ - Profile    │       │
│  │ - Pay        │ │ - Navigate   │ │ - Settings   │       │
│  │              │ │              │ │ - History    │       │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘       │
│         └──────────────────┴────────────────┬─────         │
│                                              │              │
│         ┌────────────────────────────────────▼─────────┐   │
│         │       Zustand State Management                │   │
│         │  - user - ride - location - driver state      │   │
│         └────────────────────┬──────────────────────────┘   │
└──────────────────────────────┼───────────────────────────────┘
                               │
         ┌────────────────┼────────────────┐
         │                │                │
         ▼                ▼                ▼
  ┌─────────┐    ┌──────────────┐   ┌────────────┐
  │ Mapbox  │    │     ICP      │   │ Off-Chain  │
  │   API   │    │  Canisters   │   │  Service   │
  │         │    │              │   │            │
  │- Routes │    │- user        │   │- GPS       │
  │- Nav    │    │- driver      │   │  WebSocket │
  │- Geocode│    │- location    │   │- PostgreSQL│
  └─────────┘    │- ride        │   └─────┬──────┘
                 │- payment     │         │
                 └──────┬───────┘         │
                        │                 │
                        ▼                 ▼
                 ┌──────────────┐  ┌──────────────┐
                 │External APIs │  │  Database    │
                 │- Checkr      │  │  (30s TTL)   │
                 │- Stripe      │  │              │
                 │- Firebase    │  │  driver_     │
                 └──────────────┘  │  locations   │
                                   └──────────────┘
```

---

## Data Flow: Complete Ride Lifecycle

### 1. PASSENGER REQUESTS RIDE
```
Passenger App → Mapbox API (get route estimate)
Passenger App → ride_canister.requestRide()
```

### 2. MATCHING
```
ride_canister → location_canister.findNearestDriver()
location_canister → Off-Chain GPS service (query nearby)
Off-Chain → location_canister (return driver list)
location_canister → ride_canister (nearest driver ID)
ride_canister → ride_canister.matchDriver()
```

**Note:** `matchDriver()` is called by the system/background process, NOT inside `requestRide()`. This prevents blocking the passenger's request while searching for drivers.

### 3. DRIVER NOTIFIED
```
Firebase → Driver App (push notification)
Driver App → ride_canister.acceptRide()
```

### 4. NAVIGATION TO PICKUP
```
Driver App → Mapbox (turn-by-turn)
Driver App → GPS Aggregator (location updates every 1-2s)
Passenger App → location_canister.getDriverLocation() (poll every 5s)
```

### 5. RIDE IN PROGRESS
```
Driver App → ride_canister.startRide()
Driver navigates to dropoff
```

### 6. COMPLETION
```
Driver App → ride_canister.completeRide(distance, duration)
ride_canister → Calculate fare (via calculateFare())
ride_canister → payment_canister.createPayment(fareBreakdown)
payment_canister → Generate blockchain proof
Both apps receive receipt
```

---

## ICP Canister Design

### Canister Overview

**Total:** 6 canisters (can shard by geography in Phase 3)

1. **user_canister** - Authentication & profiles
2. **driver_canister** - Driver-specific data, background checks
3. **location_canister** - GPS index & matching algorithm
4. **ride_canister** - Ride state machine & fare calculation
5. **payment_canister** - Settlement & blockchain proofs
6. **(future) admin_canister** - Admin functions, analytics

### Design Principles

**Orthogonal Persistence:**
- Motoko automatically saves canister state
- Use `stable var` for data that survives upgrades
- Use regular `var` for ephemeral data (like GPS cache)

**Actor Model:**
- Each canister is an "actor" (concurrent object)
- Actors communicate via async messages
- No shared memory between canisters

**Upgrade Safety:**
```motoko
// Pre-upgrade: Save state to stable memory
system func preupgrade() {
  stableData := Iter.toArray(map.entries());
};

// Post-upgrade: Restore state
system func postupgrade() {
  map := HashMap.fromIter(stableData.vals());
};
```

---

## Shared Types Module

**NEW in v1.1:** To ensure type consistency across canisters, create a shared types module:

```motoko
// types.mo (shared across canisters)
module {
  public type FareBreakdown = {
    baseFare: Float;
    distanceFare: Float;
    timeFare: Float;
    subtotal: Float;
    tax: Float;
    insurance: Float;
    platformFee: Float;
    total: Float;
    driverEarnings: Float;
  };
  
  // Other shared types can go here
};
```

Import in canisters that need it:
```motoko
// ride_canister.mo
import Types "types";
type FareBreakdown = Types.FareBreakdown;

// payment_canister.mo
import Types "types";
type FareBreakdown = Types.FareBreakdown;
```

---

## Canister 1: user_canister

### Purpose
Core user management and authentication

### Motoko Code

```motoko
import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";

actor UserCanister {
  
  // Types
  type UserId = Principal;
  type UserRole = { #passenger; #driver; #both };
  
  type User = {
    id: UserId;
    role: UserRole;
    name: Text;
    phone: Text;
    email: Text;
    photoUrl: ?Text;
    createdAt: Time.Time;
    isDriverMode: Bool; // UI toggle
  };
  
  // Stable storage (survives upgrades)
  stable var usersEntries : [(UserId, User)] = [];
  
  // Runtime storage (fast HashMap)
  var users = HashMap.HashMap<UserId, User>(
    0, 
    Principal.equal, 
    Principal.hash
  );
  
  // Upgrade hooks
  system func preupgrade() {
    usersEntries := Iter.toArray(users.entries());
  };
  
  system func postupgrade() {
    users := HashMap.fromIter<UserId, User>(
      usersEntries.vals(), 
      usersEntries.size(), 
      Principal.equal, 
      Principal.hash
    );
  };
  
  // Public API
  public shared(msg) func createUser(
    role: UserRole,
    name: Text,
    phone: Text,
    email: Text
  ) : async Result.Result<User, Text> {
    let caller = msg.caller;
    
    switch (users.get(caller)) {
      case (?existing) {
        #err("User already exists")
      };
      case null {
        let user : User = {
          id = caller;
          role = role;
          name = name;
          phone = phone;
          email = email;
          photoUrl = null;
          createdAt = Time.now();
          isDriverMode = false;
        };
        
        users.put(caller, user);
        #ok(user)
      };
    };
  };
  
  public shared(msg) func getUser() : async Result.Result<User, Text> {
    let caller = msg.caller;
    
    switch (users.get(caller)) {
      case (?user) { #ok(user) };
      case null { #err("User not found") };
    };
  };
  
  // **REVISED in v1.1:** Add driver approval validation
  public shared(msg) func toggleDriverMode(enableDriverMode: Bool) : async Result.Result<User, Text> {
    let caller = msg.caller;
    
    switch (users.get(caller)) {
      case null { #err("User not found") };
      case (?user) {
        
        // Disabling driver mode is always allowed
        if (not enableDriverMode) {
          let updated = { user with isDriverMode = false };
          users.put(caller, updated);
          return #ok(updated);
        };
        
        // Enabling driver mode requires approval
        // Check 1: Must have driver role
        if (user.role == #passenger) {
          return #err("You must apply and be approved as a driver first");
        };
        
        // Check 2: Must have approved driver profile
        let driverProfile = await driver_canister.getDriverProfile(caller);
        switch (driverProfile) {
          case (#err(_)) {
            return #err("No driver profile found. Please complete driver application.");
          };
          case (#ok(profile)) {
            if (not profile.isApproved) {
              return #err("Your driver application is pending approval");
            } else {
              let updated = { user with isDriverMode = true };
              users.put(caller, updated);
              return #ok(updated);
            };
          };
        };
      };
    };
  };
};
```

### Key Design Decisions

1. **Principal as ID:** ICP's built-in identity (no custom auth)
2. **Role enum:** Type-safe passenger/driver/both
3. **Mode toggle:** Single user, dual UI with approval validation
4. **Result type:** Explicit error handling (functional pattern)
5. **Runtime + Stable storage:** Fast lookups with persistence

### Runtime Storage Explained

**Runtime storage** (`var users`) = In-memory HashMap for O(1) lookups during normal operation

**Stable storage** (`stable var usersEntries`) = Array persisted across canister upgrades

**The Pattern:**
- Normal operations use fast HashMap
- Before upgrade: Convert HashMap → Array (preupgrade)
- After upgrade: Convert Array → HashMap (postupgrade)
- This gives you speed + persistence

---

## Canister 2: driver_canister

### Purpose
Driver-specific data, background checks, ratings

### Key Types

```motoko
type BackgroundCheckStatus = {
  #pending;
  #approved;
  #rejected;
};

type Vehicle = {
  make: Text;
  model: Text;
  year: Nat;
  color: Text;
  licensePlate: Text;
  photoUrls: [Text];
};

type DriverProfile = {
  userId: UserId;
  vehicle: Vehicle;
  backgroundCheckStatus: BackgroundCheckStatus;
  backgroundCheckDate: ?Time.Time;
  isApproved: Bool;
  isOnline: Bool;
  totalRides: Nat;
  rating: Float; // 0.0 - 5.0
  acceptanceRate: Float; // 0.0 - 1.0
  createdAt: Time.Time;
};
```

### Critical Methods

```motoko
// Create driver profile
public shared(msg) func createDriverProfile(vehicle: Vehicle) 
  : async Result.Result<DriverProfile, Text>

// Go online/offline
public shared(msg) func setOnlineStatus(isOnline: Bool) 
  : async Result.Result<DriverProfile, Text>

// Update background check (admin only)
public func updateBackgroundCheck(driverId: UserId, status: BackgroundCheckStatus) 
  : async Result.Result<DriverProfile, Text>

// Update stats after ride
public func updateDriverStats(driverId: UserId, rideCompleted: Bool, newRating: ?Float) 
  : async Result.Result<(), Text>

// Get driver profile (used by user_canister for approval check)
public func getDriverProfile(driverId: UserId)
  : async Result.Result<DriverProfile, Text>
```

### Privacy Design

**❌ NO** SSN, criminal records, or PII on-chain  
**✅ ONLY** approval status and timestamp

Checkr API happens off-chain, only result stored on ICP.

---

## Canister 3: location_canister (Complex)

### Purpose
Geohash indexing and matching algorithm with progressive radius expansion

This addresses your 4/5 GPS concern.

### Core Types

```motoko
type Geohash = Text; // e.g., "dqcjq" = ~1.2km grid
type Location = { lat: Float; lon: Float };

type DriverLocation = {
  driverId: UserId;
  location: Location;
  geohash: Geohash;
  timestamp: Time.Time;
  isAvailable: Bool;
};

type RideRequest = {
  requestId: Text;
  passengerId: UserId;
  pickup: Location;
  dropoff: Location;
  estimatedFare: Float;
  timestamp: Time.Time;
};
```

### Geohash Implementation

**REVISED in v1.2:** Corrected to use larger square cells with latitude-corrected longitude precision

```motoko
// Simplified geohash for MVP with ~1.1km × 1.1km square cells
func calculateGeohash(lat: Float, lon: Float, precision: Nat) : Text {
  // Latitude: 0.01° = ~1.1 km (constant everywhere on Earth)
  let latRounded = Float.floor(lat * 100.0) / 100.0;
  
  // Longitude: adjust precision to create square cells
  // At DC (39°N): cos(39°) ≈ 0.77, so we need finer precision
  // to make longitude spacing also ~1.1 km
  let lonCorrection = Float.cos(lat * Float.pi / 180.0);
  let lonPrecision = 100.0 / lonCorrection;
  let lonRounded = Float.floor(lon * lonPrecision) / lonPrecision;
  
  Float.toText(latRounded) # "_" # Float.toText(lonRounded)
};
```

**Note:** This creates square cells (~1.1 km × 1.1 km) regardless of latitude. The multiplication/division pattern (e.g., `* 100.0 / 100.0`) rounds the value to a specific number of decimal places. Real geohash uses base32 encoding with bit interleaving - this simplified version is sufficient for MVP but can be upgraded later if needed (contractor trigger: $300-500).

### Geohash Indexing

```motoko
// Non-stable storage (ephemeral GPS data)
var driverLocations = HashMap.HashMap<UserId, DriverLocation>();
var geohashIndex = HashMap.HashMap<Geohash, [UserId]>();

// Update driver location (called by off-chain aggregator)
public func updateDriverLocation(
  driverId: UserId,
  location: Location,
  isAvailable: Bool
) : async Result.Result<(), Text> {
  
  let geohash = calculateGeohash(location.lat, location.lon, 6);
  
  let driverLoc = {
    driverId = driverId;
    location = location;
    geohash = geohash;
    timestamp = Time.now();
    isAvailable = isAvailable;
  };
  
  driverLocations.put(driverId, driverLoc);
  
  // Update geohash index
  // (Add driver to this geohash cell)
  // ...implementation details...
};
```

### Matching Algorithm with Radius Expansion

**REVISED in v1.1:** Corrected to expand search radius progressively until drivers found

```motoko
public func findNearestDriver(request: RideRequest) 
  : async Result.Result<UserId, Text> {
  
  let maxRadius = 3; // Search up to 3 rings (~3.6km)
  
  // 1. Expand search until we find drivers OR hit max radius
  var currentRadius = 0; // Start from center cell
  var initialCandidates : [DriverLocation] = [];
  
  while (initialCandidates.size() == 0 and currentRadius <= maxRadius) {
    initialCandidates := searchRadius(request.pickup, currentRadius);
    
    if (initialCandidates.size() == 0) {
      currentRadius += 1;
    };
  };
  
  // 2. No drivers found even at max radius
  if (initialCandidates.size() == 0) {
    return #err("No drivers available within " # Int.toText(maxRadius * 1200) # " meters");
  };
  
  // 3. Sort by distance (closest first)
  let sorted = sortByDistance(initialCandidates, request.pickup);
  
  // 4. Return nearest driver
  #ok(sorted[0].driverId)
};
```

### Helper Functions

```motoko
// Search only the NEW cells at a given radius (not previously searched cells)
private func searchRadius(pickup: Location, radius: Nat) : [DriverLocation] {
  let pickupGeohash = calculateGeohash(pickup.lat, pickup.lon, 6);
  let searchCells = getCellsAtRadius(pickupGeohash, radius); // Only outermost ring
  
  var candidates : [DriverLocation] = [];
  
  for (cell in searchCells.vals()) {
    switch (geohashIndex.get(cell)) {
      case (?driverIds) {
        for (driverId in driverIds.vals()) {
          switch (driverLocations.get(driverId)) {
            case (?loc) {
              if (loc.isAvailable) {
                candidates := Array.append(candidates, [loc]);
              };
            };
            case null {};
          };
        };
      };
      case null {};
    };
  };
  
  candidates
};

// Get only the cells at exactly radius N (outermost ring only)
func getCellsAtRadius(centerGeohash: Geohash, radius: Nat) : [Geohash] {
  if (radius == 0) {
    return [centerGeohash]; // Just the center cell
  };
  
  if (radius == 1) {
    return getAdjacentGeohashes(centerGeohash); // 8 neighbors (excludes center)
  };
  
  // For radius 2+: BFS to find cells exactly N steps away
  var currentLayer = [centerGeohash];
  var explored = HashMap.HashMap<Geohash, Bool>(10, Text.equal, Text.hash);
  explored.put(centerGeohash, true);
  
  var currentRadius = 0;
  while (currentRadius < radius) {
    var nextLayer : [Geohash] = [];
    
    for (cell in currentLayer.vals()) {
      let neighbors = getAdjacentGeohashes(cell);
      for (neighbor in neighbors.vals()) {
        switch (explored.get(neighbor)) {
          case null {
            // Haven't seen this cell yet
            nextLayer := Array.append(nextLayer, [neighbor]);
            explored.put(neighbor, true);
          };
          case (?_) {
            // Already explored, skip
          };
        };
      };
    };
    
    currentLayer := nextLayer;
    currentRadius += 1;
  };
  
  currentLayer // Return only the outermost ring
};

// Returns 8 adjacent cells (NOT including center)
func getAdjacentGeohashes(centerGeohash: Geohash) : [Geohash] {
  // Parse center coordinates
  let (centerLat, centerLon) = decodeGeohash(centerGeohash);
  let latStep = 0.01;   // ~1.1 km cells (updated in v1.2)
  let lonStep = 0.01;   // Base longitude step
  
  // Generate 8 neighbors (no center)
  [
    calculateGeohash(centerLat + latStep, centerLon, 6),           // N
    calculateGeohash(centerLat - latStep, centerLon, 6),           // S
    calculateGeohash(centerLat, centerLon + lonStep, 6),           // E
    calculateGeohash(centerLat, centerLon - lonStep, 6),           // W
    calculateGeohash(centerLat + latStep, centerLon + lonStep, 6), // NE
    calculateGeohash(centerLat + latStep, centerLon - lonStep, 6), // NW
    calculateGeohash(centerLat - latStep, centerLon + lonStep, 6), // SE
    calculateGeohash(centerLat - latStep, centerLon - lonStep, 6)  // SW
  ]
};

// Sort driver locations by distance from pickup
private func sortByDistance(
  drivers: [DriverLocation], 
  pickup: Location
) : [DriverLocation] {
  
  Array.sort(drivers, func(a: DriverLocation, b: DriverLocation) : Order.Order {
    let distA = haversineDistance(pickup, a.location);
    let distB = haversineDistance(pickup, b.location);
    
    if (distA < distB) { #less }
    else if (distA > distB) { #greater }
    else { #equal }
  })
};
```

### Haversine Distance Formula

```motoko
func haversineDistance(loc1: Location, loc2: Location) : Float {
  let R = 6371.0; // Earth radius in km
  
  let lat1Rad = loc1.lat * Float.pi / 180.0;
  let lat2Rad = loc2.lat * Float.pi / 180.0;
  let deltaLat = (loc2.lat - loc1.lat) * Float.pi / 180.0;
  let deltaLon = (loc2.lon - loc1.lon) * Float.pi / 180.0;
  
  let a = Float.sin(deltaLat / 2.0) * Float.sin(deltaLat / 2.0) +
          Float.cos(lat1Rad) * Float.cos(lat2Rad) *
          Float.sin(deltaLon / 2.0) * Float.sin(deltaLon / 2.0);
  
  let c = 2.0 * Float.arctan2(Float.sqrt(a), Float.sqrt(1.0 - a));
  
  R * c // Distance in km
};
```

**Note:** Haversine is technically overkill for DC metro area (<5km distances). Euclidean approximation with latitude correction would work fine and be 3x faster. But haversine is "technically correct" and the performance difference doesn't matter for <100 drivers. See Appendix C for discussion of distance calculations and multi-city sharding.

### Performance

**Cell Counts Per Radius:**
- Radius 0: 1 cell (center) = ~1.1 km coverage
- Radius 1: 8 cells (first ring) = ~3.3 km coverage
- Radius 2: 16 cells (second ring) = ~5.5 km coverage
- Radius 3: 24 cells (third ring) = ~6.6 km coverage
- **Total: 49 cells** searched in worst case

**Matching Time:**
- For <100 drivers: Linear scan is fine (~10ms per radius)
- Geohash reduces search space from city to neighborhood
- Target: <200ms matching time (well under 3-second UX limit)

**Benefits of 1.1km cells:**
- More likely to find drivers in radius 0-1 (9 cells)
- Fewer cells to search for same coverage area
- Better performance with sparse driver distribution (8-20 drivers)

---

## Canister 4: ride_canister

### Purpose
Ride state machine and fare calculation

### State Machine

**UPDATED in v1.2:** Added `noDriversAvailable` state

```
requested → matched → driverEnRoute → inProgress → completed
  ↓           ↓            ↓              ↓
  └───────────┴────────────┴──────────────→ cancelled

requested → noDriversAvailable (if no drivers found)
  ↓
  cancelled (passenger gives up)
```

### Core Types

```motoko
type RideState = {
  #requested;
  #noDriversAvailable;  // NEW in v1.2
  #matched;
  #driverEnRoute;
  #inProgress;
  #completed;
  #cancelled;
};

type Ride = {
  id: Text;
  passengerId: UserId;
  driverId: ?UserId;
  pickup: Location;
  dropoff: Location;
  state: RideState;
  estimatedFare: Float;
  actualFare: ?FareBreakdown;
  requestedAt: Time.Time;
  matchedAt: ?Time.Time;
  startedAt: ?Time.Time;
  completedAt: ?Time.Time;
  distance: ?Float; // km
  duration: ?Int; // seconds
};
```

### Fare Calculation

**REVISED in v1.1:** Corrected to work backwards from total

```motoko
func calculateFare(distance: Float, duration: Int) : FareBreakdown {
  let baseFare = 3.0;
  let distanceRate = 2.50;
  let timeRate = 0.30;
  
  // Convert km to miles
  let distanceMiles = distance * 0.621371;
  let durationMinutes = Float.fromInt(duration) / 60.0;
  
  let distanceFare = distanceMiles * distanceRate;
  let timeFare = durationMinutes * timeRate;
  
  // Total is what passenger pays
  let total = baseFare + distanceFare + timeFare;
  
  // Calculate fees from total
  let taxRate = 0.08;
  let platformFeeRate = 0.10;
  let insuranceFixed = 1.00;
  
  let tax = total * taxRate;
  let platformFee = total * platformFeeRate;
  let insurance = insuranceFixed;
  
  // Driver gets what's left after all fees
  let driverEarnings = total - tax - platformFee - insurance;
  
  {
    baseFare = baseFare;
    distanceFare = distanceFare;
    timeFare = timeFare;
    subtotal = total;
    tax = tax;
    insurance = insurance;
    platformFee = platformFee;
    total = total;
    driverEarnings = driverEarnings;
  }
};
```

**Example:**
- Total: $10
- Tax (8%): $0.80
- Platform (10%): $1.00
- Insurance (flat): $1.00
- **Driver earnings: $7.20 (72% of total)**

### Key Methods

**NEW in v1.2:** Added detailed method descriptions

```motoko
// Create new ride request - sets state to #requested
// Called by passenger after entering destination
// Returns ride with estimated fare from Mapbox route
public shared(msg) func requestRide(...) : async Result.Result<Ride, Text>

// Update ride state to #matched with driver assignment
// Called by system/background process after location_canister finds driver
// NOT called inside requestRide() to avoid blocking passenger
public func matchDriver(rideId: Text, driverId: UserId) : async Result.Result<Ride, Text>

// Driver accepts ride - changes state from #matched to #driverEnRoute
// Called by driver after reviewing ride details
// Triggers navigation to pickup location
public shared(msg) func acceptRide(rideId: Text) : async Result.Result<Ride, Text>

// Mark ride as in progress - changes state from #driverEnRoute to #inProgress
// Called by driver upon passenger pickup
// Begins tracking actual distance/duration for fare calculation
public shared(msg) func startRide(rideId: Text) : async Result.Result<Ride, Text>

// Complete ride and calculate final fare - changes state to #completed
// Called by driver upon dropoff with actual GPS-tracked distance and duration
// Triggers payment processing via payment_canister
public shared(msg) func completeRide(rideId: Text, distance: Float, duration: Int) 
  : async Result.Result<Ride, Text>

// Cancel ride at any state before completion
// Can be called by either passenger or driver with reason
// Updates state to #cancelled
public shared(msg) func cancelRide(rideId: Text, reason: Text) 
  : async Result.Result<Ride, Text>

// Set ride to no drivers available - changes state from #requested to #noDriversAvailable
// Called by system/background process when location_canister returns no drivers
// Allows passenger to retry or cancel (NEW in v1.2)
public func setNoDriversAvailable(rideId: Text) : async Result.Result<Ride, Text>
```

**Implementation note:** The `setNoDriversAvailable()` method would be implemented as:
```motoko
public func setNoDriversAvailable(rideId: Text) : async Result.Result<Ride, Text> {
  switch (rides.get(rideId)) {
    case null { #err("Ride not found") };
    case (?ride) {
      if (ride.state != #requested) {
        return #err("Can only set no drivers available from requested state");
      };
      
      let updated = { ride with state = #noDriversAvailable };
      rides.put(rideId, updated);
      #ok(updated)
    };
  };
};
```

**Important:** `matchDriver()` is called by the system/background process, NOT inside `requestRide()`. This prevents blocking the passenger while searching for drivers.

**NEW in v1.2:** Implementation of `setNoDriversAvailable()`

```motoko
public func setNoDriversAvailable(rideId: Text) : async Result.Result<Ride, Text> {
  switch (rides.get(rideId)) {
    case null { #err("Ride not found") };
    case (?ride) {
      if (ride.state != #requested) {
        return #err("Can only set no drivers available from requested state");
      };
      
      let updated = { ride with state = #noDriversAvailable };
      rides.put(rideId, updated);
      #ok(updated)
    };
  };
};
```

---

## Canister 5: payment_canister

### Purpose
Payment settlement and blockchain proofs

For MVP: Mock payments (test mode)  
Phase 3: Real Stripe Connect integration

### Types

```motoko
type PaymentStatus = {
  #pending;
  #processing;
  #completed;
  #failed;
};

type PaymentRecord = {
  id: Text;
  rideId: Text;
  passengerId: UserId;
  driverId: UserId;
  amount: Float;
  driverEarnings: Float;
  platformFee: Float;
  tax: Float;
  insurance: Float;
  status: PaymentStatus;
  createdAt: Time.Time;
  completedAt: ?Time.Time;
  blockchainProof: ?Text; // SHA256 hash
};
```

### Payment Creation

**NEW in v1.1, UPDATED in v1.2:** Complete implementation with payment ID generation

```motoko
// Stable storage for payment ID counter
stable var paymentCounter : Nat = 0;

// Generate unique payment ID using timestamp + counter
func generatePaymentId() : Text {
  paymentCounter += 1;
  let timestamp = Time.now();
  "pay_" # Int.toText(timestamp) # "_" # Nat.toText(paymentCounter)
};
// Example output: "pay_1737936000000000000_1"

public func createPayment(
  rideId: Text,
  passengerId: UserId,
  driverId: UserId,
  fareBreakdown: FareBreakdown  // From ride_canister
) : async Result.Result<PaymentRecord, Text> {
  
  let paymentId = generatePaymentId();
  
  // Step 1: Create payment WITHOUT proof
  let payment : PaymentRecord = {
    id = paymentId;
    rideId = rideId;
    passengerId = passengerId;
    driverId = driverId;
    amount = fareBreakdown.total;
    driverEarnings = fareBreakdown.driverEarnings;
    platformFee = fareBreakdown.platformFee;
    tax = fareBreakdown.tax;
    insurance = fareBreakdown.insurance;
    status = #pending;
    createdAt = Time.now();
    completedAt = null;
    blockchainProof = null;
  };
  
  // Step 2: Generate proof from payment data (excluding proof field)
  let proof = generateBlockchainProof(payment);
  
  // Step 3: Add proof to payment
  let finalPayment = { payment with blockchainProof = ?proof };
  
  // Step 4: Store final payment
  payments.put(paymentId, finalPayment);
  
  #ok(finalPayment)
};
```

### Blockchain Proof Generation

**REVISED in v1.1:** Clarified that proof excludes the proof field itself

```motoko
func generateBlockchainProof(payment: PaymentRecord) : Text {
  // Hash only immutable payment data (NOT the proof field itself)
  let receiptData = 
    payment.id # "|" #
    payment.rideId # "|" #
    Principal.toText(payment.passengerId) # "|" #
    Principal.toText(payment.driverId) # "|" #
    Float.toText(payment.amount) # "|" #
    Float.toText(payment.driverEarnings) # "|" #
    Float.toText(payment.platformFee) # "|" #
    Float.toText(payment.tax) # "|" #
    Float.toText(payment.insurance) # "|" #
    Int.toText(payment.createdAt);
  
  // Generate SHA256 hash (simplified - use proper crypto library in production)
  let hash = SHA256.hash(Text.encodeUtf8(receiptData));
  "0x" # hash
};
```

**Key Design:** The proof is generated from the payment record where `blockchainProof = null`. The proof field itself is metadata about the payment, not part of the payment data being proven. This keeps the proof self-consistent.

**Your PRD Requirement:**
> "Blockchain proofs prove fairness (auditable, immutable)"

This canister provides that proof. Every receipt gets a hash stored on-chain.

---

## Mobile App Architecture

### Project Structure

```
cabfair-app/
├── App.tsx                    # Entry point
├── package.json
├── tsconfig.json
├── app.json                   # Expo config
│
├── src/
│   ├── navigation/
│   │   ├── AppNavigator.tsx   # Root navigator
│   │   ├── DriverStack.tsx    # Driver screens
│   │   └── PassengerStack.tsx # Passenger screens
│   │
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   └── SignupScreen.tsx
│   │   ├── shared/
│   │   │   ├── ProfileScreen.tsx
│   │   │   ├── SettingsScreen.tsx
│   │   │   ├── HistoryScreen.tsx
│   │   │   └── ReceiptScreen.tsx
│   │   ├── passenger/
│   │   │   ├── HomeScreen.tsx      # "Where to?"
│   │   │   ├── RequestScreen.tsx   # Confirm ride
│   │   │   ├── WaitingScreen.tsx   # Finding driver
│   │   │   └── TrackingScreen.tsx  # Live tracking
│   │   └── driver/
│   │       ├── HomeScreen.tsx      # Go Online button
│   │       ├── RequestScreen.tsx   # Incoming ride
│   │       ├── NavigationScreen.tsx # To pickup
│   │       └── ActiveRideScreen.tsx # To dropoff
│   │
│   ├── components/
│   │   ├── Map.tsx              # Mapbox component
│   │   ├── DriverMarker.tsx
│   │   ├── RoutePolyline.tsx
│   │   ├── RoleSwitcher.tsx     # Toggle driver/passenger
│   │   └── FareBreakdown.tsx    # Receipt display
│   │
│   ├── store/
│   │   └── useStore.ts          # Zustand state
│   │
│   ├── services/
│   │   ├── icp.ts               # Canister calls
│   │   ├── location.ts          # GPS handling
│   │   ├── mapbox.ts            # Mapbox API
│   │   ├── websocket.ts         # GPS streaming
│   │   └── notifications.ts     # FCM
│   │
│   ├── types/
│   │   └── index.ts             # TypeScript types
│   │
│   └── utils/
│       ├── geohash.ts
│       └── distance.ts
│
└── declarations/                # ICP canister interfaces
    ├── user_canister/
    ├── driver_canister/
    ├── location_canister/
    ├── ride_canister/
    └── payment_canister/
```

---

## Zustand State Store

```typescript
// store/useStore.ts
import create from 'zustand';
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface User {
  id: string;
  name: string;
  role: 'passenger' | 'driver' | 'both';
  isDriverMode: boolean;
}

interface Ride {
  id: string;
  state: 'requested' | 'noDriversAvailable' | 'matched' | 'driverEnRoute' | 'inProgress' | 'completed' | 'cancelled';
  pickup: Location;
  dropoff: Location;
  driverId?: string;
  estimatedFare: number;
}

interface Location {
  lat: number;
  lon: number;
  address: string;
}

interface AppState {
  // User
  user: User | null;
  setUser: (user: User) => void;
  toggleDriverMode: () => void;
  
  // Ride
  currentRide: Ride | null;
  setRide: (ride: Ride | null) => void;
  
  // Location
  currentLocation: Location | null;
  setLocation: (loc: Location) => void;
  
  // Driver state
  isOnline: boolean;
  setOnline: (online: boolean) => void;
  
  // Loading
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      // User
      user: null,
      setUser: (user) => set({ user }),
      toggleDriverMode: () =>
        set((state) => ({
          user: state.user
            ? { ...state.user, isDriverMode: !state.user.isDriverMode }
            : null,
        })),
      
      // Ride
      currentRide: null,
      setRide: (ride) => set({ currentRide: ride }),
      
      // Location
      currentLocation: null,
      setLocation: (loc) => set({ currentLocation: loc }),
      
      // Driver
      isOnline: false,
      setOnline: (online) => set({ isOnline: online }),
      
      // Loading
      isLoading: false,
      setLoading: (loading) => set({ isLoading: loading }),
    }),
    {
      name: 'cabfair-storage',
      storage: AsyncStorage,
    }
  )
);
```

**Usage in Components:**
```typescript
import { useStore } from '../store/useStore';

function HomeScreen() {
  const user = useStore(state => state.user);
  const setOnline = useStore(state => state.setOnline);
  const isOnline = useStore(state => state.isOnline);
  
  return (
    <Button 
      title={isOnline ? "Go Offline" : "Go Online"}
      onPress={() => setOnline(!isOnline)}
    />
  );
}
```

**NEW in v1.2:** UI handling for `noDriversAvailable` state

```typescript
// In WaitingScreen.tsx or similar
function WaitingScreen() {
  const ride = useStore(state => state.currentRide);
  const setRide = useStore(state => state.setRide);
  
  if (ride?.state === 'noDriversAvailable') {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>
          No drivers available in your area
        </Text>
        <Button 
          title="Try Again" 
          onPress={() => retryRideRequest(ride.id)} 
        />
        <Button 
          title="Cancel" 
          onPress={() => cancelRide(ride.id, "No drivers available")} 
        />
      </View>
    );
  }
  
  // ... other state handling
}
```

---

## ICP Service Layer

**UPDATED in v1.2:** Added driver_canister integration

```typescript
// services/icp.ts
import { Actor, HttpAgent } from '@dfinity/agent';
import { AuthClient } from '@dfinity/auth-client';

// Import canister IDs (from dfx deploy)
import { canisterId as userCanisterId } from '../declarations/user_canister';
import { canisterId as driverCanisterId } from '../declarations/driver_canister';
import { canisterId as rideCanisterId } from '../declarations/ride_canister';

// Import types (auto-generated by dfx)
import { _SERVICE as UserService } from '../declarations/user_canister/user_canister.did';
import { _SERVICE as DriverService } from '../declarations/driver_canister/driver_canister.did';
import { _SERVICE as RideService } from '../declarations/ride_canister/ride_canister.did';

let agent: HttpAgent;
let authClient: AuthClient;
let userActor: UserService;
let driverActor: DriverService;
let rideActor: RideService;

export async function initializeICP() {
  agent = new HttpAgent({
    host: process.env.REACT_APP_ICP_HOST || 'https://ic0.app',
  });
  
  // Fetch root key in development
  if (process.env.NODE_ENV !== 'production') {
    await agent.fetchRootKey();
  }
  
  authClient = await AuthClient.create();
  
  // Create actors
  userActor = Actor.createActor(userCanisterId, { agent });
  driverActor = Actor.createActor(driverCanisterId, { agent });
  rideActor = Actor.createActor(rideCanisterId, { agent });
}

// Auth
export async function login() {
  return new Promise((resolve, reject) => {
    authClient.login({
      identityProvider: process.env.REACT_APP_IDENTITY_PROVIDER,
      onSuccess: () => resolve(authClient.getIdentity()),
      onError: reject,
    });
  });
}

// User API
export async function createUser(
  role: 'passenger' | 'driver' | 'both',
  name: string,
  phone: string,
  email: string
) {
  const result = await userActor.createUser({ role }, name, phone, email);
  
  if ('ok' in result) {
    return result.ok;
  } else {
    throw new Error(result.err);
  }
}

export async function getUser() {
  const result = await userActor.getUser();
  
  if ('ok' in result) {
    return result.ok;
  } else {
    throw new Error(result.err);
  }
}

// Driver API (NEW in v1.2)
export async function createDriverProfile(vehicle: Vehicle) {
  const result = await driverActor.createDriverProfile(vehicle);
  
  if ('ok' in result) {
    return result.ok;
  } else {
    throw new Error(result.err);
  }
}

export async function setDriverOnlineStatus(isOnline: boolean) {
  const result = await driverActor.setOnlineStatus(isOnline);
  
  if ('ok' in result) {
    return result.ok;
  } else {
    throw new Error(result.err);
  }
}

// Ride API
export async function requestRide(
  pickup: Location,
  dropoff: Location,
  estimatedDistance: number,
  estimatedDuration: number
) {
  const result = await rideActor.requestRide(
    pickup,
    dropoff,
    estimatedDistance,
    estimatedDuration
  );
  
  if ('ok' in result) {
    return result.ok;
  } else {
    throw new Error(result.err);
  }
}

// More methods...
```

---

## GPS Service

```typescript
// services/location.ts
import Geolocation from 'react-native-geolocation-service';

export async function requestLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    return true; // iOS handles in Info.plist
  }
  
  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
  );
  
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

export function getCurrentLocation(): Promise<Location> {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
      },
      reject,
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });
}

export function watchLocation(callback: (loc: Location) => void): number {
  return Geolocation.watchPosition(
    (position) => {
      callback({
        lat: position.coords.latitude,
        lon: position.coords.longitude,
      });
    },
    (error) => console.error(error),
    {
      enableHighAccuracy: true,
      distanceFilter: 10, // Update every 10 meters
      interval: 5000, // Every 5 seconds
    }
  );
}

export function stopWatchingLocation(watchId: number) {
  Geolocation.clearWatch(watchId);
}
```

---

## WebSocket GPS Streaming

```typescript
// services/websocket.ts
export class GPSStream {
  private ws: WebSocket | null = null;
  private watchId: number | null = null;
  
  connect(driverId: string, isAvailable: boolean) {
    this.ws = new WebSocket('wss://your-gps-aggregator.railway.app');
    
    this.ws.onopen = () => {
      console.log('GPS stream connected');
      
      // Start watching location
      this.watchId = watchLocation((location) => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({
            type: 'location_update',
            driverId,
            lat: location.lat,
            lon: location.lon,
            isAvailable
          }));
        }
      });
    };
    
    this.ws.onclose = () => {
      console.log('GPS stream disconnected');
      if (this.watchId !== null) {
        stopWatchingLocation(this.watchId);
      }
    };
    
    this.ws.onerror = (error) => {
      console.error('GPS stream error:', error);
    };
  }
  
  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    if (this.watchId !== null) {
      stopWatchingLocation(this.watchId);
      this.watchId = null;
    }
  }
}

// Usage in DriverHomeScreen
const gpsStream = new GPSStream();

useEffect(() => {
  if (isOnline && user) {
    gpsStream.connect(user.id, true);
  }
  
  return () => {
    gpsStream.disconnect();
  };
}, [isOnline, user]);
```

---

## Off-Chain GPS Aggregator

### Architecture

**Why Needed:** ICP block time is technically fast enough (1-2s), but:
- Cost efficiency (avoid 1,200+ canister calls/hour/driver)
- Smoother tracking (1-2s updates for passengers)
- Battery life (WebSocket vs constant HTTPS)

**Solution:** Node.js + WebSocket + PostgreSQL

```
Driver App (1-2s GPS updates)
    ↓ WebSocket
GPS Aggregator (Node.js)
    ↓ Store
PostgreSQL (30-second TTL)
    ↓ Sync every 10-30s
ICP location_canister (geohash only)
```

### Implementation

```javascript
// server.js
const express = require('express');
const WebSocket = require('ws');
const { Pool } = require('pg');

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Initialize database
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS driver_locations (
      driver_id TEXT PRIMARY KEY,
      lat DOUBLE PRECISION NOT NULL,
      lon DOUBLE PRECISION NOT NULL,
      geohash TEXT NOT NULL,
      is_available BOOLEAN NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // Auto-delete old locations (30-second TTL)
  await pool.query(`
    CREATE OR REPLACE FUNCTION delete_old_locations()
    RETURNS trigger AS $$
    BEGIN
      DELETE FROM driver_locations
      WHERE updated_at < NOW() - INTERVAL '30 seconds';
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `);
  
  await pool.query(`
    CREATE TRIGGER cleanup_locations
    AFTER INSERT ON driver_locations
    EXECUTE FUNCTION delete_old_locations();
  `);
}

// WebSocket server
const wss = new WebSocket.Server({ noServer: true });

wss.on('connection', (ws) => {
  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      
      if (data.type === 'location_update') {
        const { driverId, lat, lon, isAvailable } = data;
        const geohash = calculateGeohash(lat, lon);
        
        // Store in PostgreSQL
        await pool.query(
          `INSERT INTO driver_locations 
           (driver_id, lat, lon, geohash, is_available, updated_at)
           VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
           ON CONFLICT (driver_id)
           DO UPDATE SET 
             lat = $2, 
             lon = $3, 
             geohash = $4, 
             is_available = $5, 
             updated_at = CURRENT_TIMESTAMP`,
          [driverId, lat, lon, geohash, isAvailable]
        );
        
        ws.send(JSON.stringify({ type: 'ack', driverId }));
      }
    } catch (error) {
      console.error('Error handling location update:', error);
    }
  });
});

// REST API for nearby drivers
app.get('/api/drivers/nearby', async (req, res) => {
  try {
    const { lat, lon } = req.query;
    
    const result = await pool.query(
      `SELECT driver_id, lat, lon, geohash
       FROM driver_locations
       WHERE is_available = true
         AND updated_at > NOW() - INTERVAL '30 seconds'
       ORDER BY 
         (lat - $1) * (lat - $1) + (lon - $2) * (lon - $2)
       LIMIT 10`,
      [parseFloat(lat), parseFloat(lon)]
    );
    
    res.json({ drivers: result.rows });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Sync to ICP every 15 seconds
async function syncToICP() {
  const result = await pool.query(
    `SELECT driver_id, lat, lon, geohash, is_available
     FROM driver_locations
     WHERE updated_at > NOW() - INTERVAL '30 seconds'`
  );
  
  for (const row of result.rows) {
    // Call ICP canister
    // await locationCanister.updateDriverLocation(...)
    console.log(`Syncing driver ${row.driver_id} to ICP`);
  }
}

setInterval(syncToICP, 15000);

// Start server
const server = app.listen(process.env.PORT || 3000);

server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

initDB();
```

### Deployment (Railway.app)

**Steps:**
1. Create account at railway.app
2. Connect GitHub repo
3. Add PostgreSQL service
4. Deploy Node.js app
5. Get WebSocket URL

**Cost:** Free tier covers MVP (<100 drivers)

---

## Security & Privacy

### Data Classification

**NEVER Store On-Chain:**
- ❌ SSN, driver's license numbers
- ❌ Criminal background check details
- ❌ Full GPS traces (store hash only)
- ❌ Credit card details
- ❌ Personal addresses

**Store On-Chain:**
- ✅ User IDs (Principal - pseudonymous)
- ✅ Background check status (approved: true/false)
- ✅ Ride receipts (no PII)
- ✅ GPS coordinate hashes
- ✅ Payment amounts

### Privacy Architecture

**Example: Background Check**

1. Driver submits documents
2. Off-chain service → Checkr API
3. Checkr returns full report (criminal records, etc.)
4. Off-chain service analyzes: approved or rejected
5. Store on ICP: `{ approved: true, timestamp: ... }`
6. **NEVER** store reason for rejection
7. Driver sees: "Approved" or "Not approved"

**FCRA Compliance:**
- Never disclose specific rejection reason
- Provide adverse action notice (email)
- Allow driver to dispute

### Authentication Security

**NFID Flow:**

1. User enters email
2. NFID generates Principal ID (pseudonymous)
3. Principal ID stored on-chain
4. Email stored off-chain (encrypted)
5. No way to link Principal ID to email on-chain

**Benefits:**
- On-chain data is pseudonymous
- Can't reverse-engineer identity from blockchain
- GDPR-friendly (right to be forgotten)

---

## Development Workflow

### Tools You'll Use

- **AI Coding:** Cursor IDE ($20/month) - React Native development
- **AI Coding:** Claude Code (CLI) - ICP canister development
- **Version Control:** Git + GitHub (free)
- **CI/CD:** GitHub Actions (free tier)
- **Testing:** Jest (React Native), Motoko test framework
- **Monitoring:** Sentry (free tier - 5K events/month)

### Git Workflow

**Branching Strategy:**
```
main (production)
  ↓
develop (staging)
  ↓
feature/user-authentication
feature/ride-matching
feature/gps-tracking
etc.
```

**Commit Messages:**
```
feat: Add user authentication with NFID
fix: Resolve GPS drift in driver tracking
refactor: Simplify matching algorithm
test: Add unit tests for fare calculation
docs: Update README with deployment steps
```

---

## Implementation Roadmap

### 5-Month Timeline

**Your Availability:**
- Mar-Apr (8 weeks): 10-15 hrs/week = 80-120 hours
- May-Jun (8 weeks): 20-30 hrs/week = 160-240 hours
- Jul (4 weeks): 20-30+ hrs/week = 80-120+ hours
- **Total: 320-480 hours**

### Phase 1: Foundation (Weeks 1-4)

**Mar 1-31: Learning & Setup (40-60 hours)**

**Week 1 (10-15 hrs):**
- Complete Dacade ICP course (free)
- Learn Motoko basics (official docs)
- Set up development environment (dfx, Node.js, Xcode)
- Deploy "Hello World" canister to local ICP
- Create GitHub repo

**Week 2 (10-15 hrs):**
- Learn React Native basics (official tutorial)
- Set up Expo project
- Integrate Mapbox SDK
- Build simple map screen (show current location)
- Learn Zustand (2-hour tutorial)

**Week 3 (10-15 hrs):**
- Build user_canister (Motoko)
- Deploy to local ICP
- Create React Native login screen
- Integrate NFID authentication
- Test: Create user → Store in canister → Retrieve

**Week 4 (10-15 hrs):**
- Build driver_canister (Motoko)
- Add vehicle profile creation
- Build driver signup flow in app
- Test: Driver signup → Profile saved → Retrieved

**Checkpoint:** Can create and retrieve users/drivers

**Contractor Trigger (Week 4):**
- If stuck on NFID integration >4 hours
- Budget: $300-400 (4-5 hours @ $75/hr)

---

### Phase 2: Core Features (Weeks 5-12)

**Apr 1 - May 31: GPS, Matching, Rides (160-240 hours)**

**Week 5-6 (20-30 hrs):**
- Set up PostgreSQL (Railway.app)
- Build GPS aggregator (Node.js + WebSocket)
- Deploy to Railway
- Test: Driver app → WebSocket → PostgreSQL
- Build location_canister (geohash index)

**Week 7-8 (20-30 hrs):**
- Implement matching algorithm (location_canister)
- Test with mock data (5-10 fake drivers)
- Build passenger request screen
- Integrate Mapbox routing
- Test: Request ride → Find nearest driver

**Contractor Trigger (Week 7-8):**
- If matching algorithm >3 seconds
- Budget: $500-750 (proper geohash + optimization)

**Week 9-10 (20-30 hrs):**
- Build ride_canister (state machine)
- Implement fare calculation
- Build driver ride request screen
- Build acceptance flow
- Test: Full ride flow (mock driver accepting)

**Week 11-12 (20-30 hrs):**
- Build navigation screens (driver → pickup → dropoff)
- Integrate Mapbox Navigation SDK
- Build live tracking (passenger side)
- Add GPS streaming (driver broadcasts location)
- Test: Complete ride end-to-end

**Checkpoint (Week 12):**
- ✅ Can request ride
- ✅ Matching works (<15 seconds)
- ✅ Driver navigation works
- ✅ Passenger can track driver
- ✅ Ride completes, fare calculated

---

### Phase 3: Polish & Testing (Weeks 13-20)

**Jun 1 - Jul 31: Testing, Receipts, Launch Prep (160-200 hours)**

**Week 13-14 (20-30 hrs):**
- Build payment_canister
- Generate blockchain proofs
- Build receipt screen (both users)
- Test: Receipt shows correct breakdown
- Verify: Hash stored on-chain

**Week 15 (20-30 hrs):**
- Integrate Checkr API (background checks)
- Build admin approval flow
- Test: Submit check → Approve → Driver can go online
- Add push notifications (Firebase)
- Test: Ride request → Driver notified

**Week 16 (20-30 hrs):**
- Recruit beta testers (8 drivers, 15 riders)
- Onboard drivers (in-person, background checks)
- Deploy to TestFlight
- Distribute invites
- First test ride (you as passenger, friend as driver)

**Week 17-20 (40-80 hrs):**
- Execute 20+ test rides
- Collect feedback (surveys after each ride)
- Fix critical bugs
- Iterate on UX issues
- Monitor metrics (matching time, nav success, ecosystem)

**Success Metrics (From PRD):**
- ✅ 95%+ matching in <15 seconds (20 rides)
- ✅ 95%+ navigation without assistance (20 rides)
- ✅ 8+ active drivers (3+ rides each)
- ✅ 15+ active riders (2+ rides each)

---

## Cost Management

### Monthly Breakdown

**Mar-Apr (Foundation):**
- Cursor: $20/month × 2 = $40
- Apple Dev Account: $99/year = $8/month
- ICP Cycles: ~$20/month
- Mapbox: $0 (free tier)
- Railway: $0 (free tier)
- **Total: $68/month × 2 = $136**

**May-Jun (Development):**
- Cursor: $20/month × 2 = $40
- Apple Dev Account: $8/month
- ICP Cycles: ~$50/month (more usage)
- Mapbox: $0 (still free)
- Railway: $5/month (upgraded)
- Contractor: $500 (geohash optimization)
- **Total: $83/month × 2 + $500 = $666**

**Jul (Testing):**
- Cursor: $20/month
- Apple Dev Account: $8/month
- ICP Cycles: ~$100/month (test rides)
- Mapbox: $50/month (exceeded free tier)
- Railway: $5/month
- Contractor: $300 (if needed)
- **Total: $183 + $300 = $483**

**Total 5 Months: $1,285** (within your $1,200-1,800 budget) ✅

---

## Testing Strategy

### Manual Testing Checklist

**Pre-Launch (Week 16):**

**Driver Flow:**
- ✅ Signup with NFID
- ✅ Create driver profile
- ✅ Upload vehicle photos
- ✅ Submit for background check
- ✅ Approved → Go online
- ✅ Receive ride request
- ✅ Accept ride
- ✅ Navigate to pickup
- ✅ Pick up passenger (start ride)
- ✅ Navigate to dropoff
- ✅ Complete ride
- ✅ View receipt (verify breakdown)

**Passenger Flow:**
- ✅ Signup with NFID
- ✅ Enter destination
- ✅ Request ride
- ✅ See driver matched
- ✅ Track driver live
- ✅ Ride starts
- ✅ Arrive at destination
- ✅ View receipt (verify breakdown)
- ✅ Verify blockchain proof shows

**Edge Cases:**
- ✅ No drivers available (show message)
- ✅ Driver declines (offer to next driver)
- ✅ Passenger cancels (ride cancelled)
- ✅ Driver cancels (ride cancelled)
- ✅ GPS signal lost (use last known location)
- ✅ App backgrounded during ride (continues)
- ✅ Payment fails (show error, retry)

---

## Deployment Guide

### ICP Canister Deployment

**Local Development:**
```bash
# Start local ICP replica
dfx start --background

# Deploy canisters
dfx deploy

# Get canister IDs
dfx canister id user_canister
dfx canister id ride_canister
# etc.
```

**Mainnet Deployment:**
```bash
# Create canister on mainnet
dfx canister create --all --network ic

# Deploy to mainnet
dfx deploy --network ic

# Add cycles (fuel for computation)
dfx ledger account-id
dfx ledger transfer --amount 1.0 <canister-account-id>
```

**Cost:** ~$5-10 in cycles for initial deployment

### React Native Deployment

**TestFlight (iOS):**
```bash
# Build iOS app
cd ios && pod install && cd ..
npx react-native run-ios --configuration Release

# In Xcode:
# 1. Product → Archive
# 2. Distribute App → App Store Connect
# 3. Upload build

# In App Store Connect:
# 1. Add to TestFlight
# 2. Add external testers
# 3. Distribute
```

**Required:**
- Apple Developer Account ($99/year)
- Xcode on Mac
- Valid signing certificate

### Off-Chain Service Deployment (Railway)

```bash
# Install Railway CLI
npm install -g railway

# Login
railway login

# Initialize project
railway init

# Link GitHub repo
railway link

# Add PostgreSQL
railway add postgresql

# Deploy
git push origin main
# Railway auto-deploys on push

# Get WebSocket URL
railway domain
```

**Cost:** Free tier → $5/month when exceeded

---

## Learning Resources

### Week-by-Week Learning Plan

**Week 1: ICP Fundamentals**
- Dacade ICP Course (free, 8 hours): https://dacade.org/communities/icp
- Motoko Language Book (4 hours): Read chapters 1-5
- Deploy first canister (2 hours): Follow official quickstart

**Week 2: React Native Basics**
- Official React Native Tutorial (6 hours): https://reactnative.dev/docs/tutorial
- React Navigation Guide (2 hours)
- Zustand Tutorial (1 hour)

**Week 3: ICP + React Native Integration**
- @dfinity/agent docs (3 hours)
- NFID integration guide (2 hours)
- Build simple ICP + RN app (5 hours)

**Week 4: Mapbox Integration**
- Mapbox React Native SDK (4 hours)
- Navigation SDK guide (3 hours)
- Build map screen (3 hours)

### Key Documentation Links

**ICP:**
- Official Docs: https://internetcomputer.org/docs
- Motoko Book: https://internetcomputer.org/docs/current/motoko/main/motoko
- Developer Forum: https://forum.dfinity.org/

**React Native:**
- Official Docs: https://reactnative.dev/
- React Navigation: https://reactnavigation.org/
- Zustand: https://github.com/pmndrs/zustand

**Mapbox:**
- React Native SDK: https://github.com/rnmapbox/maps
- Navigation SDK: https://docs.mapbox.com/ios/navigation/
- Directions API: https://docs.mapbox.com/api/navigation/directions/

**Other:**
- Checkr API: https://docs.checkr.com/
- Stripe: https://stripe.com/docs/connect
- Railway: https://docs.railway.app/

---

## Success Metrics & Go-Live Checklist

### Phase 1 Complete When:

**Technical:**
- ✅ All 6 canisters deployed to mainnet
- ✅ React Native app on TestFlight
- ✅ GPS aggregator running on Railway
- ✅ No critical bugs (crashes, data loss)

**Functional:**
- ✅ Users can signup (both roles)
- ✅ Drivers can go online
- ✅ Passengers can request rides
- ✅ Matching works (<15 seconds)
- ✅ Navigation works (no assistance needed)
- ✅ Rides complete successfully
- ✅ Receipts show correct breakdown
- ✅ Blockchain proofs generated

**Metrics (From PRD):**
- ✅ 95%+ matching success (20+ rides)
- ✅ 95%+ navigation success (20+ rides)
- ✅ 8+ active drivers (3+ rides each)
- ✅ 15+ active riders (2+ rides each)

**User Validation:**
- ✅ 80%+ drivers say "I'd use this for real money"
- ✅ 70%+ riders say "I'd use this instead of Uber"
- ✅ At least 3 drivers request: "When can I start earning?"

---

## Appendix A: Advanced Matching Enhancements

### Two-Tier Progressive Backfill

This appendix describes an advanced matching system where the search continues to expand in the background while drivers consider ride offers. This is **optional for MVP** but recommended for Phase 3.

#### Overview

**Standard matching (MVP):**
1. Search radius 0 → 1 → 2 → 3 until driver found
2. Offer to closest driver
3. If declined, search again from scratch
4. Repeat until accepted

**Progressive backfill (advanced):**
1. Search radius 0, offer to closest driver
2. **While driver considers offer:** background search expands to radius 1, 2, 3
3. Queue fills with candidates sorted by distance
4. If declined, **immediately** offer to next in queue (no re-search)
5. Continue until accepted or queue empty

#### Benefits

- **Faster matching:** Candidates pre-queued, no delay between offers
- **Better UX:** Passenger sees progress, not stuck waiting
- **Higher success rate:** More drivers considered per request

#### Implementation

**New Types:**
```motoko
type RideOffer = {
  rideId: Text;
  driverId: UserId;
  offeredAt: Time.Time;
  status: { #pending; #accepted; #declined; #expired };
};

type MatchingState = {
  rideId: Text;
  currentRadius: Nat;
  maxRadius: Nat;
  candidateQueue: [UserId]; // Ordered by distance
  currentOffer: ?RideOffer;
  offersHistory: [RideOffer];
};

// Storage
var activeMatching = HashMap.HashMap<Text, MatchingState>(...);
```

**Initial Matching:**
```motoko
public func findNearestDriver(request: RideRequest) 
  : async Result.Result<UserId, Text> {
  
  let rideId = request.id;
  let maxRadius = 3;
  
  // 1. Expand search until we find drivers
  var currentRadius = 0;
  var initialCandidates : [DriverLocation] = [];
  
  while (initialCandidates.size() == 0 and currentRadius <= maxRadius) {
    initialCandidates := searchRadius(request.pickup, currentRadius);
    if (initialCandidates.size() == 0) {
      currentRadius += 1;
    };
  };
  
  if (initialCandidates.size() == 0) {
    return #err("No drivers available");
  };
  
  // 2. Sort by distance
  let sorted = sortByDistance(initialCandidates, request.pickup);
  
  // 3. Offer to closest driver
  let closestDriver = sorted[0].driverId;
  
  // 4. Initialize matching state
  let matchingState : MatchingState = {
    rideId = rideId;
    currentRadius = currentRadius;
    maxRadius = maxRadius;
    candidateQueue = Array.map(sorted, func(loc) { loc.driverId });
    currentOffer = ?{
      rideId = rideId;
      driverId = closestDriver;
      offeredAt = Time.now();
      status = #pending;
    };
    offersHistory = [];
  };
  
  activeMatching.put(rideId, matchingState);
  
  // 5. Start async background search
  if (currentRadius < maxRadius) {
    ignore async {
      await expandSearchInBackground(rideId, request.pickup);
    };
  };
  
  #ok(closestDriver)
};
```

**Background Search Expansion:**
```motoko
private func expandSearchInBackground(rideId: Text, pickup: Location) : async () {
  
  label searchLoop while (true) {
    await async {}; // Yield control
    
    switch (activeMatching.get(rideId)) {
      case null { break searchLoop }; // Ride cancelled/matched
      case (?state) {
        
        // Check if current offer resolved
        switch (state.currentOffer) {
          case (?offer) {
            if (offer.status == #accepted) {
              break searchLoop; // Match complete!
            };
            
            // Check timeout (30 seconds)
            let elapsed = Time.now() - offer.offeredAt;
            if (elapsed > 30_000_000_000) {
              await offerToNextDriver(rideId);
              continue searchLoop;
            };
          };
          case null {
            // No current offer - stop if max radius + empty queue
            if (state.currentRadius >= state.maxRadius and state.candidateQueue.size() == 0) {
              break searchLoop;
            };
          };
        };
        
        // Expand search if not at max radius
        if (state.currentRadius < state.maxRadius) {
          let newRadius = state.currentRadius + 1;
          let newCandidates = searchRadius(pickup, newRadius);
          
          // Deduplicate and merge
          let updatedQueue = deduplicateAndMerge(state.candidateQueue, newCandidates, pickup);
          
          let updatedState = {
            state with 
            currentRadius = newRadius;
            candidateQueue = updatedQueue;
          };
          
          activeMatching.put(rideId, updatedState);
        };
        
        // Wait 5 seconds before next expansion
        await async {
          let start = Time.now();
          while (Time.now() - start < 5_000_000_000) {};
        };
      };
    };
  };
};
```

**Improved Deduplication:**
```motoko
// Merge new candidates into existing queue, deduplicate, and re-sort
private func deduplicateAndMerge(
  existingQueue: [UserId],
  newCandidates: [DriverLocation],
  pickup: Location
) : [UserId] {
  
  // Step 1: Create set of existing driver IDs
  let existingSet = HashMap.HashMap<UserId, Bool>(
    existingQueue.size(),
    Principal.equal,
    Principal.hash
  );
  
  for (id in existingQueue.vals()) {
    existingSet.put(id, true);
  };
  
  // Step 2: Filter out candidates already in queue
  let trulyNewCandidates = Array.filter(
    newCandidates,
    func(candidate: DriverLocation) : Bool {
      switch (existingSet.get(candidate.driverId)) {
        case null { true };  // Not in existing queue, keep it
        case (?_) { false }; // Already in queue, filter out
      };
    }
  );
  
  // Step 3: Get DriverLocation for all existing queue members
  let existingLocations = Array.mapFilter<UserId, DriverLocation>(
    existingQueue,
    func(id: UserId) : ?DriverLocation {
      driverLocations.get(id)
    }
  );
  
  // Step 4: Merge and sort by distance
  let allCandidates = Array.append(existingLocations, trulyNewCandidates);
  let sorted = sortByDistance(allCandidates, pickup);
  
  // Step 5: Extract driver IDs in sorted order
  Array.map(sorted, func(loc: DriverLocation) : UserId { loc.driverId })
};
```

**Driver Response:**
```motoko
public shared(msg) func respondToRideOffer(
  rideId: Text,
  accept: Bool
) : async Result.Result<(), Text> {
  
  let driverId = msg.caller;
  
  switch (activeMatching.get(rideId)) {
    case null { #err("No active matching") };
    case (?state) {
      switch (state.currentOffer) {
        case null { #err("No active offer") };
        case (?offer) {
          if (offer.driverId != driverId) {
            return #err("This offer is not for you");
          };
          
          if (accept) {
            // Match complete!
            let updatedOffer = { offer with status = #accepted };
            activeMatching.delete(rideId);
            ignore ride_canister.matchDriver(rideId, driverId);
            #ok()
          } else {
            // Declined - offer to next
            let updatedOffer = { offer with status = #declined };
            let updatedState = {
              state with 
              currentOffer = null;
              offersHistory = Array.append(state.offersHistory, [updatedOffer]);
            };
            activeMatching.put(rideId, updatedState);
            ignore async { await offerToNextDriver(rideId); };
            #ok()
          };
        };
      };
    };
  };
};
```

#### Configuration

```motoko
let OFFER_TIMEOUT = 30; // seconds - driver has 30s to respond
let SEARCH_EXPANSION_INTERVAL = 5; // seconds - expand search every 5s
let MAX_SEARCH_RADIUS = 3; // rings
let MAX_OFFERS_PER_RIDE = 5; // Give up after 5 declines
```

#### When to Implement

**MVP (Phase 1):** Use simple matching (search → offer → wait → repeat)  
**Phase 3 (100-Ride Test):** Add progressive backfill if matching speed becomes an issue

---

## Appendix B: Migration Path - Geohash → H3

### Overview

H3 is Uber's hexagonal hierarchical spatial index. It provides more uniform distance to neighbors and better coverage than rectangular geohash cells.

### Difficulty Assessment

**Effort:** 1-2 weeks  
**Risk:** Low

### What Needs to Change

**1. Backend (ICP Canisters)** - Moderate effort (~3-5 days)

Replace geohash encoding with H3:
```motoko
// Before (geohash)
let geohash = calculateGeohash(lat, lon, precision=6);

// After (H3)
let h3Index = H3.latLngToCell(lat, lon, resolution=7);
```

Change data type from `Text` to `Nat64`, update index structure.

**2. Data Migration** - Low effort (~1-2 days)

**Option A: Hard cutover** (acceptable for MVP→Phase 3)
- Deploy new canister with H3
- All drivers go offline briefly (maintenance window)
- Clear old geohash index
- Drivers come back online → stored as H3

**Option B: Gradual migration** (for paying customers)
- Run both indexes in parallel for 1 week
- Write to both geohash + H3
- Read from H3 for matching
- After 1 week, drop geohash

**3. Frontend (Mobile App)** - Minimal effort (0 days)

No changes needed - app sends lat/lon, backend handles encoding.

**4. Testing** - Moderate effort (~3-5 days)

Verify matching still works, performance same or better.

### Performance Comparison

| Metric | Geohash | H3 |
|--------|---------|-----|
| Neighbors | 8 (some farther) | 6 (all equidistant) |
| Search cells (radius 3) | 49 | 37 |
| Distance uniformity | Variable | Excellent |
| Global edge cases | Has issues | Handles well |

### When to Switch

**Recommended:** Phase 3+ when scaling beyond MVP

**Triggers:**
- Expanding to multiple cities
- 100+ drivers per city
- Matching accuracy issues reported
- Global expansion planned

### Trade-offs

**Geohash:**
- ✅ Simpler, string-based
- ✅ Good enough for <100 drivers
- ❌ Less accurate at scale

**H3:**
- ✅ Better performance at scale
- ✅ More accurate matching
- ❌ More complex, requires library

---

## Appendix C: Geographic Sharding for Multi-City Expansion

### Overview

When expanding to multiple cities, each city can have its own location_canister with city-specific configuration.

### The Longitude Correction Problem

**Issue:** Latitude and longitude degrees are not equal distances.

At DC latitude (~39°N):
- 1° latitude = ~111 km (constant everywhere)
- 1° longitude = ~85 km (varies by latitude, shrinks toward poles)

**Impact on distance calculations:**

If you use raw Euclidean distance:
```motoko
sqrt((lat2 - lat1)^2 + (lon2 - lon1)^2)
```

This gives distance in **degrees**, not kilometers, and treats longitude incorrectly.

### Hybrid Sharding Approach

**Solution:** Precompute longitude correction per city at canister initialization.

#### Implementation

```motoko
// City configuration
type CityConfig = {
  city: Text;
  centerLat: Float;
  lonCorrection: Float; // cos(centerLat)
};

// Initialize canister with city config
actor LocationCanister(cityConfig: CityConfig) {
  
  let LON_CORRECTION = cityConfig.lonCorrection;
  
  func euclideanDistance(loc1: Location, loc2: Location) : Float {
    let deltaLat = loc2.lat - loc1.lat;
    let deltaLon = loc2.lon - loc1.lon;
    
    // Apply city-specific longitude correction
    let latKm = deltaLat * 111.0;
    let lonKm = deltaLon * 111.0 * LON_CORRECTION;
    
    Float.sqrt(latKm * latKm + lonKm * lonKm)
  };
};
```

#### Deployment for Multiple Cities

```bash
# Deploy DC canister
dfx deploy dc_location_canister --argument '(record { 
  city = "Washington DC"; 
  centerLat = 38.9; 
  lonCorrection = 0.77 
})'

# Deploy NYC canister
dfx deploy nyc_location_canister --argument '(record { 
  city = "New York"; 
  centerLat = 40.7; 
  lonCorrection = 0.74 
})'

# Deploy Seattle canister
dfx deploy seattle_location_canister --argument '(record { 
  city = "Seattle"; 
  centerLat = 47.6; 
  lonCorrection = 0.68 
})'
```

#### Latitude Correction Reference

| City | Latitude | cos(lat) | Error if ignored |
|------|----------|----------|------------------|
| Miami | 26°N | 0.90 | 10% |
| DC | 39°N | 0.77 | 23% |
| NYC | 41°N | 0.75 | 25% |
| Seattle | 47°N | 0.68 | 32% |
| London | 51°N | 0.63 | 37% |

**Key insight:** Ignoring longitude correction gets worse as you go north.

### Alternative: Dynamic Calculation

For maximum flexibility, calculate correction dynamically:

```motoko
func euclideanDistance(loc1: Location, loc2: Location) : Float {
  let deltaLat = loc2.lat - loc1.lat;
  let deltaLon = loc2.lon - loc1.lon;
  
  // Calculate correction based on average latitude
  let avgLat = (loc1.lat + loc2.lat) / 2.0;
  let lonCorrection = Float.cos(avgLat * Float.pi / 180.0);
  
  let latKm = deltaLat * 111.0;
  let lonKm = deltaLon * 111.0 * lonCorrection;
  
  Float.sqrt(latKm * latKm + lonKm * lonKm)
};
```

**Trade-off:** Adds a `cos()` calculation to every distance check, but works for any city without configuration.

### When to Shard

**Recommended:** Phase 3+ when launching second city

**Benefits:**
- Reduced latency (canister closer to users)
- Better performance (fewer drivers per canister)
- City-specific tuning (different surge rules, pricing)

---

## Final Notes

### Your Strengths

You have:
- ✅ Strong CS fundamentals (algorithms, data structures)
- ✅ Java experience (translates to TypeScript + Motoko)
- ✅ Data analysis skills (critical for metrics)
- ✅ 5-month timeline (realistic for MVP)
- ✅ Budget flexibility ($1,200-1,800)

### Your Learning Path

- **Java → Motoko:** Similar OOP concepts, type systems
- **Java → TypeScript:** Similar syntax, static typing
- **New:** React patterns, blockchain concepts, mobile development

### Risk Mitigation

**Your Top Concerns Addressed:**

1. **ICP Canisters (5/5):**
   - Start simple (Motoko only)
   - Detailed canister designs provided
   - Claude Code for architecture help
   - Can add Rust later if needed

2. **React Native (5/5):**
   - Cursor IDE for guided development
   - Single app (simpler than separate apps)
   - Zustand (simpler than Redux)
   - Contractor safety net ($500-750)

3. **GPS/Matching (4/5):**
   - Hybrid architecture (best of both)
   - Off-chain handles real-time
   - Progressive radius expansion
   - Contractor available if slow

4. **Data Architecture (4/5):**
   - Clear on-chain vs off-chain rules
   - Privacy-first design
   - No PII on blockchain
   - Transparent receipts

---

## Next Steps

1. Save this document as `TechDesign-CabFair-MVP-v1.1.md`
2. Review with any advisors/mentors
3. Start Week 1: Complete Dacade ICP course
4. Set up development environment
5. Begin building!

---

**You're ready to build CabFair MVP! 🚀**

This Technical Design gives you a complete blueprint with all revisions implemented. Every major technical decision is documented with rationale. Follow the 5-month roadmap, use AI assistance strategically, and don't hesitate to get contractor help when needed.

---

**Technical Design Document v1.1**  
Created: January 26, 2026  
For: CabFair MVP Closed Beta  
Status: Ready for Implementation

---

*Questions or concerns? Review relevant sections or reach out for clarification on specific technical decisions.*
