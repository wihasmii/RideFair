# Canister Reference — RideFair MVP

## Canister Overview

| Canister | Purpose | Key Methods |
|----------|---------|-------------|
| user_canister | Auth, profiles, mode state | createUser, getUser, toggleDriverMode |
| driver_canister | Driver data, approval, online status | createDriverProfile, setOnlineStatus, getDriverProfile |
| location_canister | Geohash index, matching | updateDriverLocation, findNearestDriver |
| ride_canister | Ride state machine, fares | requestRide, acceptRide, completeRide |
| payment_canister | Settlement, proofs | createPayment, getPayment |

---

## user_canister

### Types
```motoko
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
  isDriverMode: Bool;
};
```

### Methods

#### createUser
Creates a new user account.
```motoko
public shared(msg) func createUser(
  role: UserRole,
  name: Text,
  phone: Text,
  email: Text
) : async Result.Result<User, Text>
```

#### getUser
Gets the current user's profile.
```motoko
public shared(msg) func getUser() : async Result.Result<User, Text>
```

#### toggleDriverMode
Switches between driver/rider mode. Validates driver approval.
```motoko
public shared(msg) func toggleDriverMode(enableDriverMode: Bool) : async Result.Result<User, Text>
```

**Logic:**
- Disabling driver mode: Always allowed
- Enabling driver mode: Requires `role != #passenger` AND `driver_canister.isApproved == true`

---

## driver_canister

### Types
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
  rating: Float;
  acceptanceRate: Float;
  createdAt: Time.Time;
};
```

### Methods

#### createDriverProfile
Creates driver profile (triggers background check).
```motoko
public shared(msg) func createDriverProfile(vehicle: Vehicle) 
  : async Result.Result<DriverProfile, Text>
```

#### setOnlineStatus
Driver goes online/offline.
```motoko
public shared(msg) func setOnlineStatus(isOnline: Bool) 
  : async Result.Result<DriverProfile, Text>
```

#### getDriverProfile
Gets driver profile (used by user_canister for approval check).
```motoko
public func getDriverProfile(driverId: UserId)
  : async Result.Result<DriverProfile, Text>
```

#### updateBackgroundCheck
Admin-only: Update background check result.
```motoko
public func updateBackgroundCheck(driverId: UserId, status: BackgroundCheckStatus) 
  : async Result.Result<DriverProfile, Text>
```

---

## location_canister

### Types
```motoko
type Geohash = Text;
type Location = { lat: Float; lon: Float };

type DriverLocation = {
  driverId: UserId;
  location: Location;
  geohash: Geohash;
  timestamp: Time.Time;
  isAvailable: Bool;
};
```

### Methods

#### setAggregatorPrincipal
One-time setup: registers the GPS aggregator's principal as the only authorized caller for `updateDriverLocation` and `removeDriver`. Call immediately after deploy.
```motoko
public shared(msg) func setAggregatorPrincipal(p: Principal) : async Result.Result<(), Text>
```

#### updateDriverLocation
Updates driver's current location. **Only the configured aggregator principal can call.** Validates: driverId is approved (driver_canister), geohash format, rate limit (5s per driver).
```motoko
public shared(msg) func updateDriverLocation(
  driverId: UserId,
  location: Location,
  geohash: Geohash,
  isAvailable: Bool
) : async Result.Result<(), Text>
```

#### removeDriver
Removes driver from the location index (when they go offline). **Only the configured aggregator principal can call.**
```motoko
public shared(msg) func removeDriver(driverId: UserId) : async Result.Result<(), Text>
```

#### findNearestDriver
Finds nearest available drivers from a list of candidates, sorted by distance.
```motoko
public func findNearestDriver(
  pickup: Location,
  candidateDriverIds: [UserId]
) : async Result.Result<[UserId], Text>
```

**Algorithm:**
1. GPS aggregator performs spatial query (geohash neighbors) and passes candidate IDs
2. Verifies each candidate is available and not stale
3. Computes haversine distance from pickup to each driver
4. Sorts by distance (ascending)
5. Returns up to 10 nearest driver IDs (enables "driver declined → try next" flow)

### Geohash Implementation
```motoko
// ~1.1km × 1.1km cells with latitude correction
func calculateGeohash(lat: Float, lon: Float, precision: Nat) : Text {
  let latRounded = Float.floor(lat * 100.0) / 100.0;
  let lonCorrection = Float.cos(lat * Float.pi / 180.0);
  let lonPrecision = 100.0 / lonCorrection;
  let lonRounded = Float.floor(lon * lonPrecision) / lonPrecision;
  
  Float.toText(latRounded) # "_" # Float.toText(lonRounded)
};
```

---

## ride_canister

### Types
```motoko
type RideState = {
  #requested;
  #noDriversAvailable;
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
  distance: ?Float;
  duration: ?Int;
};
```

### State Machine
```
requested → matched → driverEnRoute → inProgress → completed
    ↓           ↓            ↓              ↓
    └───────────┴────────────┴──────────────→ cancelled

requested → noDriversAvailable → cancelled (or retry)
```

### Methods

#### requestRide
Passenger requests a ride.
```motoko
public shared(msg) func requestRide(
  pickup: Location,
  dropoff: Location,
  estimatedDistance: Float,
  estimatedDuration: Int
) : async Result.Result<Ride, Text>
```

#### matchDriver
System assigns a driver (called by background process).
```motoko
public func matchDriver(rideId: Text, driverId: UserId) 
  : async Result.Result<Ride, Text>
```

#### acceptRide
Driver accepts the ride.
```motoko
public shared(msg) func acceptRide(rideId: Text) 
  : async Result.Result<Ride, Text>
```

#### startRide
Driver picks up passenger.
```motoko
public shared(msg) func startRide(rideId: Text) 
  : async Result.Result<Ride, Text>
```

#### completeRide
Driver completes the ride.
```motoko
public shared(msg) func completeRide(rideId: Text, distance: Float, duration: Int) 
  : async Result.Result<Ride, Text>
```

#### cancelRide
Either party cancels.
```motoko
public shared(msg) func cancelRide(rideId: Text, reason: Text) 
  : async Result.Result<Ride, Text>
```

#### setNoDriversAvailable
System marks no drivers found.
```motoko
public func setNoDriversAvailable(rideId: Text) 
  : async Result.Result<Ride, Text>
```

### Fare Calculation
```motoko
func calculateFare(distance: Float, duration: Int) : FareBreakdown {
  let baseFare = 3.0;
  let distanceRate = 2.50; // per mile
  let timeRate = 0.30;     // per minute
  
  let distanceMiles = distance * 0.621371; // km to miles
  let durationMinutes = Float.fromInt(duration) / 60.0;
  
  let distanceFare = distanceMiles * distanceRate;
  let timeFare = durationMinutes * timeRate;
  let total = baseFare + distanceFare + timeFare;
  
  let taxRate = 0.08;
  let platformFeeRate = 0.0; // No platform cut
  let insuranceFixed = 1.00;
  
  let tax = total * taxRate;
  let platformFee = total * platformFeeRate;
  let insurance = insuranceFixed;
  let driverEarnings = total - tax - platformFee - insurance;
  
  {
    baseFare; distanceFare; timeFare;
    tax; insurance; platformFee;
    total; driverEarnings;
  }
};
```

---

## payment_canister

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
  blockchainProof: ?Text;
};
```

### Methods

#### createPayment
Creates payment record with blockchain proof.
```motoko
public func createPayment(
  rideId: Text,
  passengerId: UserId,
  driverId: UserId,
  fareBreakdown: FareBreakdown
) : async Result.Result<PaymentRecord, Text>
```

#### getPayment
Gets payment details.
```motoko
public query func getPayment(paymentId: Text) 
  : async Result.Result<PaymentRecord, Text>
```

### Blockchain Proof Generation
```motoko
func generateBlockchainProof(payment: PaymentRecord) : Text {
  let receiptData = 
    payment.id # "|" #
    payment.rideId # "|" #
    Principal.toText(payment.passengerId) # "|" #
    Principal.toText(payment.driverId) # "|" #
    Float.toText(payment.amount) # "|" #
    Float.toText(payment.driverEarnings) # "|" #
    Int.toText(payment.createdAt);
  
  let hash = SHA256.hash(Text.encodeUtf8(receiptData));
  "0x" # hash
};
```

---

## Shared Types Module

```motoko
// src/types.mo
module {
  public type FareBreakdown = {
    baseFare: Float;
    distanceFare: Float;
    timeFare: Float;
    tax: Float;
    insurance: Float;
    platformFee: Float;
    total: Float;
    driverEarnings: Float;
  };
  
  public type Location = {
    lat: Float;
    lon: Float;
  };
};
```

Import in canisters:
```motoko
import Types "types";
type FareBreakdown = Types.FareBreakdown;
```

---

## Inter-Canister Calls

### user_canister → driver_canister
```motoko
// In user_canister, check if driver is approved
let driverProfile = await driver_canister.getDriverProfile(caller);
switch (driverProfile) {
  case (#ok(profile)) {
    if (profile.isApproved) {
      // Allow driver mode
    };
  };
  case (#err(_)) {
    // No driver profile
  };
};
```

### ride_canister → location_canister
```motoko
// Find nearest driver for a ride request
let driverResult = await location_canister.findNearestDriver(request);
switch (driverResult) {
  case (#ok(driverId)) {
    // Match driver to ride
  };
  case (#err("No drivers available")) {
    // Set ride to noDriversAvailable state
  };
};
```

### ride_canister → payment_canister
```motoko
// After ride completion, create payment
let paymentResult = await payment_canister.createPayment(
  ride.id,
  ride.passengerId,
  driverId,
  fareBreakdown
);
```

---

## Deployment Commands

```bash
# Local development
dfx start --background
dfx deploy

# Check canister status
dfx canister status user_canister

# Call canister method
dfx canister call user_canister getUser '()'

# Upgrade canister (preserves stable storage)
dfx deploy user_canister --mode upgrade

# Mainnet deployment
dfx deploy --network ic

# Add cycles (mainnet)
dfx ledger account-id
dfx ledger transfer --amount 1.0 <canister-account-id>
```

---

## Common Patterns

### Caller Validation
```motoko
public shared(msg) func sensitiveOperation() : async Result.Result<(), Text> {
  let caller = msg.caller;
  
  // Check caller is authorized
  if (Principal.isAnonymous(caller)) {
    return #err("Anonymous callers not allowed");
  };
  
  // Proceed with operation
  #ok()
};
```

### Stable Storage + HashMap
```motoko
// Stable storage for upgrades
stable var dataEntries: [(Key, Value)] = [];

// Runtime HashMap for fast access
var dataMap = HashMap.HashMap<Key, Value>(0, keyEqual, keyHash);

system func preupgrade() {
  dataEntries := Iter.toArray(dataMap.entries());
};

system func postupgrade() {
  dataMap := HashMap.fromIter<Key, Value>(
    dataEntries.vals(),
    dataEntries.size(),
    keyEqual,
    keyHash
  );
  dataEntries := []; // Free memory
};
```

### Generating Unique IDs
```motoko
stable var counter: Nat = 0;

func generateId(prefix: Text) : Text {
  counter += 1;
  let timestamp = Time.now();
  prefix # "_" # Int.toText(timestamp) # "_" # Nat.toText(counter)
};

// Example: "ride_1737936000000000000_1"
```
