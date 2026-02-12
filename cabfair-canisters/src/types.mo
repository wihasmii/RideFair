// Shared types for CabFair canisters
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

  // Ride request used by location_canister to find nearest driver
  public type RideRequest = {
    requestId: Text;
    passengerId: UserId;
    pickup: Location;
    dropoff: Location;
    estimatedFare: Float;
    timestamp: Int;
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
}
