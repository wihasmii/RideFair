import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";
import Text "mo:base/Text";
import Float "mo:base/Float";
import Array "mo:base/Array";
import Types "../types";

// Driver canister: handles driver profiles, approval status, and online state
persistent actor DriverCanister {

  // Import shared types
  type UserId = Types.UserId;
  type Vehicle = Types.Vehicle;
  type BackgroundCheckStatus = Types.BackgroundCheckStatus;
  type DriverProfile = Types.DriverProfile;

  // Storage (implicitly stable in persistent actor)
  var driversEntries: [(UserId, DriverProfile)] = [];

  // Runtime HashMap for fast access
  transient var drivers = HashMap.HashMap<UserId, DriverProfile>(
    0,
    Principal.equal,
    Principal.hash
  );

  // Admin principal - first caller to setAdmin becomes admin
  var adminPrincipal: ?Principal = null;

  // Upgrade hooks
  system func preupgrade() {
    driversEntries := Iter.toArray(drivers.entries());
  };

  system func postupgrade() {
    drivers := HashMap.fromIter<UserId, DriverProfile>(
      driversEntries.vals(),
      driversEntries.size(),
      Principal.equal,
      Principal.hash
    );
    driversEntries := [];
  };

  // Set admin principal (can only be set once, or changed by current admin)
  public shared(msg) func setAdmin(newAdmin: Principal) : async Result.Result<(), Text> {
    switch (adminPrincipal) {
      case null {
        adminPrincipal := ?newAdmin;
        #ok(())
      };
      case (?currentAdmin) {
        if (Principal.equal(msg.caller, currentAdmin)) {
          adminPrincipal := ?newAdmin;
          #ok(())
        } else {
          #err("Only current admin can change admin")
        }
      };
    }
  };

  // Helper to check if caller is admin
  func isAdmin(caller: Principal) : Bool {
    switch (adminPrincipal) {
      case null { false };
      case (?admin) { Principal.equal(caller, admin) };
    }
  };

  // Creates a new driver profile with pending background check
  public shared(msg) func createDriverProfile(vehicle: Vehicle) : async Result.Result<DriverProfile, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers cannot create driver profiles");
    };

    // Check if driver profile already exists
    switch (drivers.get(caller)) {
      case (?_existing) {
        return #err("Driver profile already exists");
      };
      case null {};
    };

    // Validate vehicle data
    if (Text.size(vehicle.make) == 0) {
      return #err("Vehicle make is required");
    };
    if (Text.size(vehicle.model) == 0) {
      return #err("Vehicle model is required");
    };
    if (vehicle.year < 2010) {
      return #err("Vehicle must be 2010 or newer");
    };
    if (Text.size(vehicle.licensePlate) == 0) {
      return #err("License plate is required");
    };

    let newProfile: DriverProfile = {
      userId = caller;
      vehicle = vehicle;
      backgroundCheckStatus = #pending;
      backgroundCheckDate = null;
      isApproved = false;
      isOnline = false;
      totalRides = 0;
      rating = 5.0;
      acceptanceRate = 100.0;
      createdAt = Time.now();
    };

    drivers.put(caller, newProfile);
    #ok(newProfile)
  };

  // Get driver profile by ID (used by user_canister for approval check)
  public query func getDriverProfile(driverId: UserId) : async Result.Result<DriverProfile, Text> {
    switch (drivers.get(driverId)) {
      case (?profile) { #ok(profile) };
      case null { #err("Driver profile not found") };
    }
  };

  // Get caller's own driver profile
  public shared(msg) func getMyDriverProfile() : async Result.Result<DriverProfile, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers not allowed");
    };

    switch (drivers.get(caller)) {
      case (?profile) { #ok(profile) };
      case null { #err("Driver profile not found") };
    }
  };

  // Toggle online/offline status (only approved drivers can go online)
  public shared(msg) func setOnlineStatus(isOnline: Bool) : async Result.Result<DriverProfile, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers not allowed");
    };

    switch (drivers.get(caller)) {
      case (?profile) {
        // Going offline is always allowed
        if (not isOnline) {
          let updatedProfile: DriverProfile = {
            userId = profile.userId;
            vehicle = profile.vehicle;
            backgroundCheckStatus = profile.backgroundCheckStatus;
            backgroundCheckDate = profile.backgroundCheckDate;
            isApproved = profile.isApproved;
            isOnline = false;
            totalRides = profile.totalRides;
            rating = profile.rating;
            acceptanceRate = profile.acceptanceRate;
            createdAt = profile.createdAt;
          };
          drivers.put(caller, updatedProfile);
          return #ok(updatedProfile);
        };

        // Going online requires approval
        if (not profile.isApproved) {
          return #err("Cannot go online: background check not approved");
        };

        let updatedProfile: DriverProfile = {
          userId = profile.userId;
          vehicle = profile.vehicle;
          backgroundCheckStatus = profile.backgroundCheckStatus;
          backgroundCheckDate = profile.backgroundCheckDate;
          isApproved = profile.isApproved;
          isOnline = true;
          totalRides = profile.totalRides;
          rating = profile.rating;
          acceptanceRate = profile.acceptanceRate;
          createdAt = profile.createdAt;
        };
        drivers.put(caller, updatedProfile);
        #ok(updatedProfile)
      };
      case null {
        #err("Driver profile not found")
      };
    }
  };

  // Admin: Update background check status
  public shared(msg) func updateBackgroundCheck(
    driverId: UserId,
    status: BackgroundCheckStatus
  ) : async Result.Result<DriverProfile, Text> {
    if (not isAdmin(msg.caller)) {
      return #err("Only admin can update background check status");
    };

    switch (drivers.get(driverId)) {
      case (?profile) {
        let isApproved = switch (status) {
          case (#approved) { true };
          case (#pending or #rejected) { false };
        };

        let updatedProfile: DriverProfile = {
          userId = profile.userId;
          vehicle = profile.vehicle;
          backgroundCheckStatus = status;
          backgroundCheckDate = ?Time.now();
          isApproved = isApproved;
          isOnline = if (not isApproved) { false } else { profile.isOnline };
          totalRides = profile.totalRides;
          rating = profile.rating;
          acceptanceRate = profile.acceptanceRate;
          createdAt = profile.createdAt;
        };
        drivers.put(driverId, updatedProfile);
        #ok(updatedProfile)
      };
      case null {
        #err("Driver profile not found")
      };
    }
  };

  // Update vehicle information
  public shared(msg) func updateVehicle(vehicle: Vehicle) : async Result.Result<DriverProfile, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers not allowed");
    };

    switch (drivers.get(caller)) {
      case (?profile) {
        if (Text.size(vehicle.make) == 0) {
          return #err("Vehicle make is required");
        };
        if (Text.size(vehicle.model) == 0) {
          return #err("Vehicle model is required");
        };
        if (vehicle.year < 2010) {
          return #err("Vehicle must be 2010 or newer");
        };

        let updatedProfile: DriverProfile = {
          userId = profile.userId;
          vehicle = vehicle;
          backgroundCheckStatus = profile.backgroundCheckStatus;
          backgroundCheckDate = profile.backgroundCheckDate;
          isApproved = profile.isApproved;
          isOnline = profile.isOnline;
          totalRides = profile.totalRides;
          rating = profile.rating;
          acceptanceRate = profile.acceptanceRate;
          createdAt = profile.createdAt;
        };
        drivers.put(caller, updatedProfile);
        #ok(updatedProfile)
      };
      case null {
        #err("Driver profile not found")
      };
    }
  };

  // Update driver stats after ride (called by ride_canister)
  public func updateDriverStats(
    driverId: UserId,
    newRating: Float,
    rideCompleted: Bool
  ) : async Result.Result<(), Text> {
    switch (drivers.get(driverId)) {
      case (?profile) {
        let newTotalRides = if (rideCompleted) { profile.totalRides + 1 } else { profile.totalRides };

        // Calculate weighted average rating
        let totalRidesFloat = Float.fromInt(profile.totalRides);
        let newAvgRating = if (profile.totalRides == 0) {
          newRating
        } else {
          (profile.rating * totalRidesFloat + newRating) / (totalRidesFloat + 1.0)
        };

        let updatedProfile: DriverProfile = {
          userId = profile.userId;
          vehicle = profile.vehicle;
          backgroundCheckStatus = profile.backgroundCheckStatus;
          backgroundCheckDate = profile.backgroundCheckDate;
          isApproved = profile.isApproved;
          isOnline = profile.isOnline;
          totalRides = newTotalRides;
          rating = newAvgRating;
          acceptanceRate = profile.acceptanceRate;
          createdAt = profile.createdAt;
        };
        drivers.put(driverId, updatedProfile);
        #ok(())
      };
      case null {
        #err("Driver profile not found")
      };
    }
  };

  // Get all online drivers (for matching)
  public query func getOnlineDrivers() : async [DriverProfile] {
    let allDrivers = Iter.toArray(drivers.vals());
    Array.filter<DriverProfile>(allDrivers, func(d) { d.isOnline and d.isApproved })
  };

  // Get driver count
  public query func getDriverCount() : async Nat {
    drivers.size()
  };

  // Get pending approvals count (for admin dashboard)
  public query func getPendingApprovalsCount() : async Nat {
    let allDrivers = Iter.toArray(drivers.vals());
    Array.size(Array.filter<DriverProfile>(allDrivers, func(d) {
      switch (d.backgroundCheckStatus) {
        case (#pending) { true };
        case _ { false };
      }
    }))
  };
}
