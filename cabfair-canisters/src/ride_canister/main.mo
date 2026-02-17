import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";
import Float "mo:base/Float";
import Int "mo:base/Int";
import Nat "mo:base/Nat";
import Text "mo:base/Text";
import Buffer "mo:base/Buffer";
import Types "../types";

// Ride canister: owns the ride lifecycle (state machine) and fare calculation.
//
// The orchestrating service handles driver discovery (GPS aggregator →
// location_canister) and calls matchDriver() to assign the result.
// This canister is a pure state machine — no spatial logic.
//
// Driver acceptance flow:
// 1. Passenger calls requestRide() → ride enters #requested
// 2. Orchestrator finds driver (aggregator → location_canister) and calls
//    matchDriver(rideId, driverId) → ride enters #matched
// 3. Driver's app receives push notification about the matched ride
// 4. Driver calls acceptRide(rideId) → ride enters #driverEnRoute
// 5. If driver doesn't accept within 30s, the orchestrator (off-chain) can
//    call matchDriver() again with the next candidate from the aggregator
// 6. If all candidates exhausted, orchestrator calls setNoDriversAvailable()
persistent actor RideCanister {

  // --- Shared types ---
  type UserId = Types.UserId;
  type Location = Types.Location;
  type FareBreakdown = Types.FareBreakdown;
  type RideState = Types.RideState;
  type Ride = Types.Ride;

  // --- Fare constants ---
  // Transparent, fixed rates — no surge pricing (per CLAUDE.md)
  let BASE_FARE : Float = 3.0;
  let DISTANCE_RATE : Float = 2.50;  // per mile
  let TIME_RATE : Float = 0.30;      // per minute
  let TAX_RATE : Float = 0.08;       // DC sales tax 8%
  let PLATFORM_FEE_RATE : Float = 0.10; // CabFair's 10% cut
  let INSURANCE_FIXED : Float = 1.0; // fixed per ride
  let KM_TO_MILES : Float = 0.621371;

  // --- Storage ---

  var rideEntries : [(Text, Ride)] = [];
  transient var rides = HashMap.HashMap<Text, Ride>(
    0, Text.equal, Text.hash
  );

  var rideCounter : Nat = 0;

  // --- Upgrade hooks ---

  system func preupgrade() {
    rideEntries := Iter.toArray(rides.entries());
  };

  system func postupgrade() {
    rides := HashMap.fromIter<Text, Ride>(
      rideEntries.vals(),
      rideEntries.size(),
      Text.equal,
      Text.hash
    );
    rideEntries := [];
  };

  // =========================================================================
  // Helpers
  // =========================================================================

  func generateRideId() : Text {
    rideCounter += 1;
    "ride_" # Int.toText(Time.now()) # "_" # Nat.toText(rideCounter)
  };

  // Calculate fare from road distance (km) and drive time (seconds).
  // Distance and duration represent actual road/driving values from Mapbox,
  // NOT straight-line "as the crow flies" measurements.
  func calculateFare(roadDistanceKm : Float, driveDurationSec : Int) : FareBreakdown {
    let distanceMiles = roadDistanceKm * KM_TO_MILES;
    let durationMinutes = Float.fromInt(driveDurationSec) / 60.0;

    let distanceFare = distanceMiles * DISTANCE_RATE;
    let timeFare = durationMinutes * TIME_RATE;
    let total = BASE_FARE + distanceFare + timeFare;

    let tax = total * TAX_RATE;
    let platformFee = total * PLATFORM_FEE_RATE;
    let driverEarnings = total - tax - INSURANCE_FIXED - platformFee;

    {
      baseFare = BASE_FARE;
      distanceFare = distanceFare;
      timeFare = timeFare;
      tax = tax;
      insurance = INSURANCE_FIXED;
      platformFee = platformFee;
      total = total;
      driverEarnings = driverEarnings;
    }
  };

  func requireAuth(caller : Principal) : Result.Result<(), Text> {
    if (Principal.isAnonymous(caller)) {
      #err("Anonymous callers not allowed")
    } else { #ok(()) }
  };

  // Verify msg.caller is the assigned driver for this ride.
  func requireDriver(caller : Principal, ride : Ride) : Result.Result<(), Text> {
    switch (ride.driverId) {
      case null { #err("No driver assigned to this ride") };
      case (?dId) {
        if (Principal.equal(caller, dId)) { #ok(()) }
        else { #err("Only the assigned driver can perform this action") }
      };
    }
  };

  // =========================================================================
  // Public methods
  // =========================================================================

  // Passenger requests a ride. Creates the ride in #requested state with
  // an estimated fare so the rider sees the price before confirming.
  //
  // estimatedRouteDistanceKm / estimatedRouteDurationSec come from Mapbox
  // route preview — these are road distances, not straight-line.
  public shared(msg) func requestRide(
    pickup : Location,
    dropoff : Location,
    estimatedRouteDistanceKm : Float,
    estimatedRouteDurationSec : Int
  ) : async Result.Result<Ride, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    if (estimatedRouteDistanceKm <= 0.0) {
      return #err("Estimated distance must be positive");
    };
    if (estimatedRouteDurationSec <= 0) {
      return #err("Estimated duration must be positive");
    };

    let rideId = generateRideId();
    let estimate = calculateFare(estimatedRouteDistanceKm, estimatedRouteDurationSec);

    let ride : Ride = {
      id = rideId;
      passengerId = msg.caller;
      driverId = null;
      pickup = pickup;
      dropoff = dropoff;
      state = #requested;
      estimatedFare = estimate;
      actualFare = null;
      requestedAt = Time.now();
      matchedAt = null;
      startedAt = null;
      completedAt = null;
      cancelledAt = null;
      cancellationReason = null;
      distance = null;
      duration = null;
    };

    rides.put(rideId, ride);
    #ok(ride)
  };

  // Orchestrator assigns a driver after location_canister picks the
  // best match from the GPS aggregator's candidate list.
  public func matchDriver(rideId : Text, driverId : UserId) : async Result.Result<Ride, Text> {
    switch (rides.get(rideId)) {
      case null { #err("Ride not found") };
      case (?ride) {
        switch (ride.state) {
          case (#requested) {
            let updated = { ride with driverId = ?driverId; state = #matched; matchedAt = ?Time.now() };
            rides.put(rideId, updated);
            #ok(updated)
          };
          case _ { #err("Ride must be in #requested state to match a driver") };
        };
      };
    }
  };

  // Orchestrator marks that no drivers were found after exhausting all
  // candidates (empty area, all stale, or all timed out on acceptance).
  // Rider's app sees this state and can prompt "No drivers — try again later."
  public func setNoDriversAvailable(rideId : Text) : async Result.Result<Ride, Text> {
    switch (rides.get(rideId)) {
      case null { #err("Ride not found") };
      case (?ride) {
        switch (ride.state) {
          case (#requested) {
            let updated = { ride with state = #noDriversAvailable };
            rides.put(rideId, updated);
            #ok(updated)
          };
          case _ { #err("Ride must be in #requested state") };
        };
      };
    }
  };

  // Driver accepts the matched ride. Only the assigned driver can accept.
  public shared(msg) func acceptRide(rideId : Text) : async Result.Result<Ride, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (rides.get(rideId)) {
      case null { #err("Ride not found") };
      case (?ride) {
        switch (ride.state) {
          case (#matched) {
            switch (requireDriver(msg.caller, ride)) {
              case (#err(e)) { #err(e) };
              case (#ok(())) {
                let updated = { ride with state = #driverEnRoute };
                rides.put(rideId, updated);
                #ok(updated)
              };
            };
          };
          case _ { #err("Ride must be in #matched state to accept") };
        };
      };
    }
  };

  // Driver signals passenger has been picked up.
  public shared(msg) func startRide(rideId : Text) : async Result.Result<Ride, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (rides.get(rideId)) {
      case null { #err("Ride not found") };
      case (?ride) {
        switch (ride.state) {
          case (#driverEnRoute) {
            switch (requireDriver(msg.caller, ride)) {
              case (#err(e)) { #err(e) };
              case (#ok(())) {
                let updated = { ride with state = #inProgress; startedAt = ?Time.now() };
                rides.put(rideId, updated);
                #ok(updated)
              };
            };
          };
          case _ { #err("Ride must be in #driverEnRoute state to start") };
        };
      };
    }
  };

  // Driver completes the ride. Actual road distance and drive duration are
  // measured via GPS tracking during the ride — this is the distance the
  // driver actually drove, NOT straight-line between pickup and dropoff.
  public shared(msg) func completeRide(
    rideId : Text,
    actualRoadDistanceKm : Float,
    actualDriveDurationSec : Int
  ) : async Result.Result<Ride, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (rides.get(rideId)) {
      case null { #err("Ride not found") };
      case (?ride) {
        switch (ride.state) {
          case (#inProgress) {
            switch (requireDriver(msg.caller, ride)) {
              case (#err(e)) { #err(e) };
              case (#ok(())) {
                let finalFare = calculateFare(actualRoadDistanceKm, actualDriveDurationSec);
                let updated = {
                  ride with
                  state = #completed;
                  actualFare = ?finalFare;
                  completedAt = ?Time.now();
                  distance = ?actualRoadDistanceKm;
                  duration = ?actualDriveDurationSec;
                };
                rides.put(rideId, updated);
                #ok(updated)
              };
            };
          };
          case _ { #err("Ride must be in #inProgress state to complete") };
        };
      };
    }
  };

  // Either the passenger or assigned driver can cancel.
  // Free during beta — no cancellation fees.
  public shared(msg) func cancelRide(rideId : Text, reason : Text) : async Result.Result<Ride, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (rides.get(rideId)) {
      case null { #err("Ride not found") };
      case (?ride) {
        // Can't cancel terminal states
        switch (ride.state) {
          case (#completed) { return #err("Cannot cancel a completed ride") };
          case (#cancelled) { return #err("Ride is already cancelled") };
          case (#noDriversAvailable) { return #err("Ride already has no drivers available") };
          case _ {};
        };

        let isPassenger = Principal.equal(msg.caller, ride.passengerId);
        let isDriver = switch (ride.driverId) {
          case null { false };
          case (?dId) { Principal.equal(msg.caller, dId) };
        };

        if (not isPassenger and not isDriver) {
          return #err("Only the passenger or assigned driver can cancel");
        };

        let updated = { ride with state = #cancelled; cancelledAt = ?Time.now(); cancellationReason = ?reason };
        rides.put(rideId, updated);
        #ok(updated)
      };
    }
  };

  // Look up a specific ride by ID.
  // TODO: Restrict access to ride.passengerId, ride.driverId, or system/admin
  public shared(msg) func getRide(rideId : Text) : async Result.Result<Ride, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (rides.get(rideId)) {
      case (?ride) { #ok(ride) };
      case null { #err("Ride not found") };
    }
  };

  // Get all rides where the caller is either the passenger or the driver.
  // TODO: Add secondary index (UserId → [rideId]) for O(1) lookup instead of O(n) scan
  public shared(msg) func getMyRides() : async Result.Result<[Ride], Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    let caller = msg.caller;
    let result = Buffer.Buffer<Ride>(8);

    for (ride in rides.vals()) {
      let isPassenger = Principal.equal(caller, ride.passengerId);
      let isDriver = switch (ride.driverId) {
        case null { false };
        case (?dId) { Principal.equal(caller, dId) };
      };
      if (isPassenger or isDriver) {
        result.add(ride);
      };
    };

    #ok(Buffer.toArray(result))
  };

  // Total rides created.
  public query func getRideCount() : async Nat {
    rides.size()
  };

  // Health check.
  public query func status() : async Text {
    "Ride canister operational — " # Nat.toText(rides.size()) # " rides tracked"
  };
}
