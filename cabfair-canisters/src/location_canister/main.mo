import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";
import Array "mo:base/Array";
import Float "mo:base/Float";
import Int "mo:base/Int";
import Text "mo:base/Text";
import Char "mo:base/Char";
import Types "../types";

// Location canister: stores driver location snapshots and owns matching decisions.
//
// Real-time GPS stays off-chain (PostgreSQL + WebSocket in gps-aggregator).
// The aggregator periodically syncs snapshots here for on-chain transparency.
// When a rider requests a ride, the aggregator finds nearby candidates via its
// spatial index, then passes that candidate list here for the final match.
// This keeps the matching decision on-chain (auditable) without duplicating
// the spatial query infrastructure.
//
// Security: Only the GPS aggregator (authenticated by principal) can call
// updateDriverLocation and removeDriver. Driver IDs are validated against
// driver_canister (must be approved). Geohash format is validated. Rate
// limiting prevents spam per driver.
persistent actor LocationCanister {

  // --- Shared types ---
  type UserId = Types.UserId;
  type Location = Types.Location;
  type Geohash = Types.Geohash;
  type DriverProfile = Types.DriverProfile;
  type DriverLocation = Types.DriverLocation;

  // --- Inter-canister reference ---
  let driver_canister : actor {
    getDriverProfile : (UserId) -> async Result.Result<DriverProfile, Text>;
  } = actor "uxrrr-q7777-77774-qaaaq-cai"; // Local canister ID — update after deploy

  // --- Constants ---

  // Drivers with a timestamp older than this are considered stale.
  // 60 seconds in nanoseconds — generous vs the 30s off-chain TTL
  // because sync from the GPS aggregator has its own latency.
  let STALE_THRESHOLD_NS : Int = 60_000_000_000;

  // Max drivers returned by findNearestDriver (enables "driver declined → try next" flow).
  let MAX_CANDIDATES : Nat = 10;

  // Rate limit: minimum nanoseconds between updates per driver (5 seconds).
  let RATE_LIMIT_NS : Int = 5_000_000_000;

  // Geohash: base32 chars 0-9, bcdefghjkmnpqrstuvwxyz (excludes a,i,l,o). Precision 5–12.
  let GEOHASH_MIN_LEN : Nat = 5;
  let GEOHASH_MAX_LEN : Nat = 12;

  // --- Storage ---

  // Aggregator principal — only this identity can call updateDriverLocation/removeDriver.
  // Set via setAggregatorPrincipal (one-time, call immediately after deploy).
  var aggregatorPrincipal : ?Principal = null;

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
  // Security helpers
  // =========================================================================

  func isAggregator(caller : Principal) : Bool {
    switch (aggregatorPrincipal) {
      case (?agg) { Principal.equal(caller, agg) };
      case null { false };
    }
  };

  // Geohash base32: 0-9, bcdefghjkmnpqrstuvwxyz (excludes a,i,l,o)
  func isValidGeohashChar(c : Char) : Bool {
    let code = Char.toNat32(c);
    (code >= 48 and code <= 57) or  // 0-9
    (code >= 98 and code <= 104) or // b-h
    (code >= 106 and code <= 107) or // j-k
    (code >= 109 and code <= 110) or // m-n
    (code >= 112 and code <= 122)    // p-z
  };

  func validateGeohash(geohash : Text) : Bool {
    let chars = Iter.toArray(Text.toIter(geohash));
    let len = chars.size();
    if (len < GEOHASH_MIN_LEN or len > GEOHASH_MAX_LEN) {
      return false
    };
    for (c in chars.vals()) {
      if (not isValidGeohashChar(c)) {
        return false
      };
    };
    true
  };

  // One-time setter. Call immediately after deploy with the GPS aggregator's principal.
  public shared(_) func setAggregatorPrincipal(p : Principal) : async Result.Result<(), Text> {
    switch (aggregatorPrincipal) {
      case (?_) { #err("Aggregator principal already set") };
      case null {
        aggregatorPrincipal := ?p;
        #ok(())
      }
    }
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
  // Only the configured aggregator principal can call this.
  // Validates: caller is aggregator, driverId is approved, geohash format, rate limit.
  public shared(msg) func updateDriverLocation(
    driverId : UserId,
    location : Location,
    geohash : Geohash,
    isAvailable : Bool
  ) : async Result.Result<(), Text> {
    if (not isAggregator(msg.caller)) {
      return #err("Unauthorized: only GPS aggregator can update driver locations");
    };
    if (location.lat < -90.0 or location.lat > 90.0) {
      return #err("Invalid latitude: must be between -90 and 90");
    };
    if (location.lon < -180.0 or location.lon > 180.0) {
      return #err("Invalid longitude: must be between -180 and 180");
    };
    if (not validateGeohash(geohash)) {
      return #err("Invalid geohash: must be base32 (5–12 chars, 0-9 or bcdefghjkmnpqrstuvwxyz)");
    };

    // Mitigation 2: driverId must be an approved driver
    switch (await driver_canister.getDriverProfile(driverId)) {
      case (#err(_)) {
        return #err("Driver not found or not approved");
      };
      case (#ok(profile)) {
        if (not profile.isApproved) {
          return #err("Driver not approved");
        }
      }
    };

    // Mitigation 4: rate limit — reject if driver was updated too recently
    let now = Time.now();
    switch (driverMap.get(driverId)) {
      case (?loc) {
        if ((now - loc.timestamp) < RATE_LIMIT_NS) {
          return #err("Rate limit: wait before updating this driver again");
        }
      };
      case null {}
    };

    let driverLoc : DriverLocation = {
      driverId = driverId;
      location = location;
      geohash = geohash;
      timestamp = now;
      isAvailable = isAvailable;
    };

    driverMap.put(driverId, driverLoc);
    #ok(())
  };

  // Find the nearest available drivers from a list of candidates.
  //
  // The GPS aggregator performs the spatial query (geohash neighbors in
  // PostgreSQL) and passes the resulting candidate IDs here. This method
  // verifies each candidate is available and not stale, computes haversine
  // distance from the pickup point, sorts by distance, and returns up to
  // 10 nearest drivers. The sorted list enables "driver declined → try next"
  // flow without re-querying.
  //
  // This keeps the matching decision on-chain for transparency while
  // avoiding redundant spatial indexing.
  public func findNearestDriver(
    pickup : Location,
    candidateDriverIds : [UserId]
  ) : async Result.Result<[UserId], Text> {
    if (candidateDriverIds.size() == 0) {
      return #err("No drivers available");
    };

    let now = Time.now();
    var candidatesWithDist : [(UserId, Float)] = [];

    for (id in candidateDriverIds.vals()) {
      switch (driverMap.get(id)) {
        case null {};
        case (?loc) {
          // Must be available and fresh
          if (loc.isAvailable and (now - loc.timestamp) < STALE_THRESHOLD_NS) {
            let dist = haversineDistance(pickup, loc.location);
            candidatesWithDist := Array.append(candidatesWithDist, [(id, dist)]);
          };
        };
      };
    };

    if (candidatesWithDist.size() == 0) {
      return #err("No drivers available");
    };

    // Sort by distance (ascending)
    let sorted = Array.sort<(UserId, Float)>(
      candidatesWithDist,
      func(a, b) {
        if (a.1 < b.1) { #less }
        else if (a.1 > b.1) { #greater }
        else { #equal }
      }
    );

    // Take up to MAX_CANDIDATES and extract UserIds
    let limit = if (sorted.size() < MAX_CANDIDATES) { sorted.size() } else { MAX_CANDIDATES };
    let result = Array.tabulate<UserId>(limit, func(i) { sorted[i].0 });

    #ok(result)
  };

  // Remove a driver from the location index (when they go offline).
  // Only the configured aggregator principal can call this.
  // Idempotent: returns #ok(()) even if driver was never synced (e.g. went offline before first sync).
  public shared(msg) func removeDriver(driverId : UserId) : async Result.Result<(), Text> {
    if (not isAggregator(msg.caller)) {
      return #err("Unauthorized: only GPS aggregator can remove drivers");
    };
    driverMap.delete(driverId);
    #ok(())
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
