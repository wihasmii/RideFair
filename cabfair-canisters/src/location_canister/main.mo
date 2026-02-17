import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";
import Float "mo:base/Float";
import Int "mo:base/Int";
import Types "../types";

// Location canister: stores driver location snapshots and owns matching decisions.
//
// Real-time GPS stays off-chain (PostgreSQL + WebSocket in gps-aggregator).
// The aggregator periodically syncs snapshots here for on-chain transparency.
// When a rider requests a ride, the aggregator finds nearby candidates via its
// spatial index, then passes that candidate list here for the final match.
// This keeps the matching decision on-chain (auditable) without duplicating
// the spatial query infrastructure.
persistent actor LocationCanister {

  // --- Shared types ---
  type UserId = Types.UserId;
  type Location = Types.Location;
  type Geohash = Types.Geohash;
  type DriverLocation = Types.DriverLocation;
  type RideRequest = Types.RideRequest;

  // --- Constants ---

  // Drivers with a timestamp older than this are considered stale.
  // 60 seconds in nanoseconds — generous vs the 30s off-chain TTL
  // because sync from the GPS aggregator has its own latency.
  let STALE_THRESHOLD_NS : Int = 60_000_000_000;

  // --- Storage ---

  // Per-driver lookup: driverId → DriverLocation
  // Implicitly stable in a persistent actor; transient HashMap rebuilt on upgrade.
  var driverEntries : [(UserId, DriverLocation)] = [];
  transient var driverMap = HashMap.HashMap<UserId, DriverLocation>(
    0, Principal.equal, Principal.hash
  );

  // --- Upgrade hooks ---

  system func preupgrade() {
    driverEntries := Iter.toArray(driverMap.entries());
  };

  system func postupgrade() {
    driverMap := HashMap.fromIter<UserId, DriverLocation>(
      driverEntries.vals(),
      driverEntries.size(),
      Principal.equal,
      Principal.hash
    );
    driverEntries := [];
  };

  // =========================================================================
  // Haversine distance (km)
  // =========================================================================

  // Calculates great-circle distance between two coordinates.
  // Used to sort candidate drivers by proximity to pickup point.
  func haversineDistance(a : Location, b : Location) : Float {
    let R = 6371.0; // Earth radius in km
    let dLat = (b.lat - a.lat) * Float.pi / 180.0;
    let dLon = (b.lon - a.lon) * Float.pi / 180.0;
    let aLat = a.lat * Float.pi / 180.0;
    let bLat = b.lat * Float.pi / 180.0;

    let sinDLat = Float.sin(dLat / 2.0);
    let sinDLon = Float.sin(dLon / 2.0);
    let h = sinDLat * sinDLat + Float.cos(aLat) * Float.cos(bLat) * sinDLon * sinDLon;
    let c = 2.0 * Float.arctan2(Float.sqrt(h), Float.sqrt(1.0 - h));
    R * c
  };

  // =========================================================================
  // Public methods
  // =========================================================================

  // Sync a driver's latest position from the GPS aggregator.
  // The aggregator passes the pre-computed geohash so we don't duplicate
  // the ngeohash library logic on-chain.
  public func updateDriverLocation(
    driverId : UserId,
    location : Location,
    geohash : Geohash,
    isAvailable : Bool
  ) : async Result.Result<(), Text> {
    if (location.lat < -90.0 or location.lat > 90.0) {
      return #err("Invalid latitude: must be between -90 and 90");
    };
    if (location.lon < -180.0 or location.lon > 180.0) {
      return #err("Invalid longitude: must be between -180 and 180");
    };

    let driverLoc : DriverLocation = {
      driverId = driverId;
      location = location;
      geohash = geohash;
      timestamp = Time.now();
      isAvailable = isAvailable;
    };

    driverMap.put(driverId, driverLoc);
    #ok(())
  };

  // Find the nearest available driver from a list of candidates.
  //
  // The GPS aggregator performs the spatial query (geohash neighbors in
  // PostgreSQL) and passes the resulting candidate IDs here. This method
  // verifies each candidate is available and not stale, computes haversine
  // distance from the pickup point, and returns the closest driver.
  //
  // This keeps the matching decision on-chain for transparency while
  // avoiding redundant spatial indexing.
  public func findNearestDriver(
    request : RideRequest,
    candidateDriverIds : [UserId]
  ) : async Result.Result<UserId, Text> {
    if (candidateDriverIds.size() == 0) {
      return #err("No drivers available");
    };

    let now = Time.now();
    var bestDriver : ?UserId = null;
    var bestDistance : Float = 1_000_000.0; // larger than any real distance in km

    for (id in candidateDriverIds.vals()) {
      switch (driverMap.get(id)) {
        case null {};
        case (?loc) {
          // Must be available and fresh
          if (loc.isAvailable and (now - loc.timestamp) < STALE_THRESHOLD_NS) {
            let dist = haversineDistance(request.pickup, loc.location);
            if (dist < bestDistance) {
              bestDistance := dist;
              bestDriver := ?id;
            };
          };
        };
      };
    };

    switch (bestDriver) {
      case (?driverId) { #ok(driverId) };
      case null { #err("No drivers available") };
    }
  };

  // Remove a driver from the location index (when they go offline).
  // Called by the GPS aggregator when a driver disconnects.
  public func removeDriver(driverId : UserId) : async Result.Result<(), Text> {
    switch (driverMap.get(driverId)) {
      case null { #err("Driver not found in location index") };
      case (?_) {
        driverMap.delete(driverId);
        #ok(())
      };
    }
  };

  // Look up a specific driver's last synced location.
  public query func getDriverLocation(driverId : UserId) : async Result.Result<DriverLocation, Text> {
    switch (driverMap.get(driverId)) {
      case (?loc) { #ok(loc) };
      case null { #err("Driver not found in location index") };
    }
  };

  // Total drivers currently tracked (available or not).
  public query func getTrackedDriverCount() : async Nat {
    driverMap.size()
  };

  // Count of available, non-stale drivers.
  public query func getAvailableDriverCount() : async Nat {
    let now = Time.now();
    var count : Nat = 0;
    for (loc in driverMap.vals()) {
      if (loc.isAvailable and (now - loc.timestamp) < STALE_THRESHOLD_NS) {
        count += 1;
      };
    };
    count
  };

  // Health check.
  public query func status() : async Text {
    "Location canister operational — tracking " # Int.toText(driverMap.size()) # " drivers"
  };
}
