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
import Array "mo:base/Array";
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

  // Payment settlement — authorize/capture/release coordinated with ride lifecycle.
  let payment_canister : actor {
    verifyAuthorization : (Text) -> async Result.Result<Float, Text>;
    setDriverForPayment : (Text, UserId) -> async Result.Result<Types.PaymentRecord, Text>;
    capturePayment : (Text, FareBreakdown) -> async Result.Result<Types.PaymentRecord, Text>;
    releasePayment : (Text, Text) -> async Result.Result<Types.PaymentRecord, Text>;
  } = actor "uzt4z-lp777-77774-qaabq-cai";

  // --- Fare constants ---
  // Transparent, fixed rates — no surge pricing (per CLAUDE.md)
  let BASE_FARE : Float = 3.0;
  let DISTANCE_RATE : Float = 2.50;  // per mile
  let TIME_RATE : Float = 0.30;      // per minute
  let TAX_RATE : Float = 0.08;       // DC sales tax 8%
  let PLATFORM_FEE_RATE : Float = 0.10; // RideFair's 10% cut
  let INSURANCE_FIXED : Float = 1.0; // fixed per ride
  let KM_TO_MILES : Float = 0.621371;

  // --- Storage ---

  var rideEntries : [(Text, Ride)] = [];
  transient var rides = HashMap.HashMap<Text, Ride>(
    0, Text.equal, Text.hash
  );

  // Secondary index: UserId → ride IDs for O(participant rides) getMyRides lookups.
  // Rebuilt from rides on upgrade — rides HashMap remains source of truth.
  transient var userRideIds = HashMap.HashMap<UserId, [Text]>(
    0, Principal.equal, Principal.hash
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
    rebuildUserRideIndex();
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

  // Verify msg.caller is the passenger or assigned driver.
  func requireParticipant(caller : Principal, ride : Ride) : Result.Result<(), Text> {
    let isPassenger = Principal.equal(caller, ride.passengerId);
    let isDriver = switch (ride.driverId) {
      case null { false };
      case (?dId) { Principal.equal(caller, dId) };
    };
    if (isPassenger or isDriver) {
      #ok(())
    } else {
      #err("Not authorized to view this ride")
    }
  };

  func addRideToUserIndex(userId : UserId, rideId : Text) {
    switch (userRideIds.get(userId)) {
      case null { userRideIds.put(userId, [rideId]) };
      case (?ids) {
        if (Array.indexOf<Text>(rideId, ids, Text.equal) == null) {
          userRideIds.put(userId, Array.append(ids, [rideId]));
        };
      };
    };
  };

  func rebuildUserRideIndex() {
    userRideIds := HashMap.HashMap<UserId, [Text]>(
      0, Principal.equal, Principal.hash
    );
    for (ride in rides.vals()) {
      addRideToUserIndex(ride.passengerId, ride.id);
      switch (ride.driverId) {
        case (?dId) { addRideToUserIndex(dId, ride.id) };
        case null {};
      };
    };
  };

  func requirePaymentAuthorized(rideId : Text) : async Result.Result<(), Text> {
    switch (await payment_canister.verifyAuthorization(rideId)) {
      case (#err(e)) { #err("Payment not authorized: " # e) };
      case (#ok(_)) { #ok(()) };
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
    addRideToUserIndex(msg.caller, rideId);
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
            switch (await requirePaymentAuthorized(rideId)) {
              case (#err(e)) { return #err(e) };
              case (#ok(())) {};
            };

            let updated = { ride with driverId = ?driverId; state = #matched; matchedAt = ?Time.now() };
            rides.put(rideId, updated);
            addRideToUserIndex(driverId, rideId);

            switch (await payment_canister.setDriverForPayment(rideId, driverId)) {
              case (#err(e)) { return #err("Failed to link driver to payment: " # e) };
              case (#ok(_)) {};
            };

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
            ignore await payment_canister.releasePayment(rideId, "No drivers available");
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
                switch (await requirePaymentAuthorized(rideId)) {
                  case (#err(e)) { return #err(e) };
                  case (#ok(())) {};
                };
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
                // Capture payment inside completeRide; ride still completes if capture fails (#failed).
                ignore await payment_canister.capturePayment(rideId, finalFare);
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

        ignore await payment_canister.releasePayment(rideId, reason);

        let updated = { ride with state = #cancelled; cancelledAt = ?Time.now(); cancellationReason = ?reason };
        rides.put(rideId, updated);
        #ok(updated)
      };
    }
  };

  // Look up a specific ride by ID. Only the passenger or assigned driver may read.
  public shared(msg) func getRide(rideId : Text) : async Result.Result<Ride, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (rides.get(rideId)) {
      case null { #err("Ride not found") };
      case (?ride) {
        switch (requireParticipant(msg.caller, ride)) {
          case (#err(e)) { #err(e) };
          case (#ok(())) { #ok(ride) };
        };
      };
    }
  };

  // Get all rides where the caller is either the passenger or the driver.
  public shared(msg) func getMyRides() : async Result.Result<[Ride], Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (userRideIds.get(msg.caller)) {
      case null { #ok([]) };
      case (?rideIds) {
        let result = Buffer.Buffer<Ride>(rideIds.size());
        for (rideId in rideIds.vals()) {
          switch (rides.get(rideId)) {
            case (?ride) { result.add(ride) };
            case null {};
          };
        };
        #ok(Buffer.toArray(result))
      };
    }
  };

  // Total rides created.
  public query func getRideCount() : async Nat {
    rides.size()
  };

  // Health check.
  public query func status() : async Text {
    "Ride canister operational — " # Nat.toText(rides.size()) # " rides tracked"
  };

  // Dev helper: confirm this canister's principal matches payment_canister's configured ride id.
  public query func getCanisterPrincipal() : async Principal {
    Principal.fromActor(RideCanister)
  };
}
