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
