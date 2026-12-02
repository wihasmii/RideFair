// Shared types for RideFair canisters
module {
  // User-related types
  public type UserId = Principal;

  public type UserRole = {
    #passenger;
    #driver;
    #both;
  };

  // Location type used across canisters
  public type Location = {
    lat: Float;
    lon: Float;
  };

  // Fare breakdown for transparent pricing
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

  // Vehicle information for drivers
  public type Vehicle = {
    make: Text;
    model: Text;
    year: Nat;
    color: Text;
    licensePlate: Text;
    photoUrls: [Text];
  };

  // Geohash string for spatial indexing (~1.1km cells)
  public type Geohash = Text;

  // Snapshot of a driver's location (synced from GPS aggregator)
  public type DriverLocation = {
    driverId: UserId;
    location: Location;
    geohash: Geohash;
    timestamp: Int; // Time.Time is Int (nanoseconds)
    isAvailable: Bool;
  };

  // Ride lifecycle states
  public type RideState = {
    #requested;
    #noDriversAvailable;
    #matched;
    #driverEnRoute;
    #inProgress;
    #completed;
    #cancelled;
  };

  // Full ride record (shared so payment_canister can reference it)
  public type Ride = {
    id: Text;
    passengerId: UserId;
    driverId: ?UserId;
    pickup: Location;
    dropoff: Location;
    state: RideState;
    estimatedFare: FareBreakdown;
    actualFare: ?FareBreakdown;
    requestedAt: Int;
    matchedAt: ?Int;
    startedAt: ?Int;
    completedAt: ?Int;
    cancelledAt: ?Int;
    cancellationReason: ?Text;
    distance: ?Float;   // actual distance in km
    duration: ?Int;      // actual duration in seconds
  };

  // Background check status
  public type BackgroundCheckStatus = {
    #pending;
    #approved;
    #rejected;
  };

  // Driver profile (shared between user_canister and driver_canister)
  public type DriverProfile = {
    userId: UserId;
    vehicle: Vehicle;
    backgroundCheckStatus: BackgroundCheckStatus;
    backgroundCheckDate: ?Int; // Time.Time is Int
    isApproved: Bool;
    isOnline: Bool;
    totalRides: Nat;
    rating: Float;
    acceptanceRate: Float;
    createdAt: Int; // Time.Time is Int
  };

  // Payment rail — swap provider without changing ride logic (mock → Stripe → ledger).
  public type PaymentRail = {
    #mock;
    #stripe;
    #icpLedger;
  };

  public type PaymentStatus = {
    #authorized;
    #captured;
    #released;
    #failed;
  };

  public type PaymentRecord = {
    id: Text;
    rideId: Text;
    passengerId: UserId;
    driverId: ?UserId;
    rail: PaymentRail;
    authorizedAmount: Float;
    capturedAmount: ?Float;
    fareBreakdown: ?FareBreakdown;
    status: PaymentStatus;
    externalRef: ?Text;
    createdAt: Int;
    authorizedAt: Int;
    capturedAt: ?Int;
    releasedAt: ?Int;
    blockchainProof: ?Text;
  };
}
