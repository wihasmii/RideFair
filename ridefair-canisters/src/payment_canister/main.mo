import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";
import Float "mo:base/Float";
import Int "mo:base/Int";
import Nat "mo:base/Nat";
import Text "mo:base/Text";
import Types "../types";
import Sha256 "../lib/Sha256";

// Payment canister: authorize → capture → release settlement layer.
// Rail-agnostic (#mock now; Stripe / ICP ledger later). Receipt proofs on capture.
persistent actor PaymentCanister {

  type UserId = Types.UserId;
  type FareBreakdown = Types.FareBreakdown;
  type PaymentRail = Types.PaymentRail;
  type PaymentStatus = Types.PaymentStatus;
  type PaymentRecord = Types.PaymentRecord;

  // Hold estimated fare + 20% buffer for route variance at capture time.
  let AUTHORIZATION_BUFFER : Float = 1.20;

  // Only ride_canister may verify, capture, release (from ride lifecycle), or set driver.
  // postupgrade overwrites when ride_canister id changes (e.g. after dfx start --clean).
  var ride_canister_id : Principal = Principal.fromText("umunu-kh777-77774-qaaca-cai");

  var paymentEntries : [(Text, PaymentRecord)] = [];
  transient var payments = HashMap.HashMap<Text, PaymentRecord>(
    0, Text.equal, Text.hash
  );
  transient var rideToPaymentId = HashMap.HashMap<Text, Text>(
    0, Text.equal, Text.hash
  );

  var paymentCounter : Nat = 0;

  system func preupgrade() {
    paymentEntries := Iter.toArray(payments.entries());
  };

  system func postupgrade() {
    // Overwrite stale id when ride_canister is redeployed (local ids change after dfx start --clean).
    ride_canister_id := Principal.fromText("umunu-kh777-77774-qaaca-cai");
    payments := HashMap.fromIter<Text, PaymentRecord>(
      paymentEntries.vals(),
      paymentEntries.size(),
      Text.equal,
      Text.hash
    );
    paymentEntries := [];
    rebuildRideIndex();
  };

  func rebuildRideIndex() {
    rideToPaymentId := HashMap.HashMap<Text, Text>(
      0, Text.equal, Text.hash
    );
    for ((paymentId, payment) in payments.entries()) {
      rideToPaymentId.put(payment.rideId, paymentId);
    };
  };

  func generatePaymentId() : Text {
    paymentCounter += 1;
    "pay_" # Int.toText(Time.now()) # "_" # Nat.toText(paymentCounter)
  };

  func requireAuth(caller : Principal) : Result.Result<(), Text> {
    if (Principal.isAnonymous(caller)) {
      #err("Anonymous callers not allowed")
    } else { #ok(()) }
  };

  func requireRideCanister(caller : Principal) : Result.Result<(), Text> {
    if (Principal.equal(caller, ride_canister_id)) {
      #ok(())
    } else {
      #err("Only ride_canister may perform this action")
    }
  };

  func requireParticipant(caller : Principal, payment : PaymentRecord) : Result.Result<(), Text> {
    let isPassenger = Principal.equal(caller, payment.passengerId);
    let isDriver = switch (payment.driverId) {
      case null { false };
      case (?dId) { Principal.equal(caller, dId) };
    };
    if (isPassenger or isDriver) { #ok(()) }
    else { #err("Not authorized to view this payment") }
  };

  func generateBlockchainProof(payment : PaymentRecord) : Text {
    let receiptData =
      payment.id # "|" #
      payment.rideId # "|" #
      Principal.toText(payment.passengerId) # "|" #
      (switch (payment.driverId) {
        case null { "none" };
        case (?dId) { Principal.toText(dId) };
      }) # "|" #
      Float.toText(payment.authorizedAmount) # "|" #
      (switch (payment.capturedAmount) {
        case null { "none" };
        case (?a) { Float.toText(a) };
      }) # "|" #
      (switch (payment.fareBreakdown) {
        case null { "none" };
        case (?fb) { Float.toText(fb.total) # "|" # Float.toText(fb.driverEarnings) };
      }) # "|" #
      Int.toText(payment.authorizedAt);
    Sha256.hashText(receiptData)
  };

  func storePayment(payment : PaymentRecord) {
    payments.put(payment.id, payment);
    rideToPaymentId.put(payment.rideId, payment.id);
  };

  func getByRideId(rideId : Text) : ?PaymentRecord {
    switch (rideToPaymentId.get(rideId)) {
      case null { null };
      case (?paymentId) { payments.get(paymentId) };
    }
  };

  // Passenger authorizes a hold after requestRide (estimated fare + 20% buffer).
  public shared(msg) func authorizePayment(
    rideId : Text,
    estimatedFare : FareBreakdown,
    rail : PaymentRail
  ) : async Result.Result<PaymentRecord, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    if (estimatedFare.total <= 0.0) {
      return #err("Estimated fare must be positive");
    };

    switch (getByRideId(rideId)) {
      case (?existing) {
        if (existing.status == #authorized and Principal.equal(existing.passengerId, msg.caller)) {
          return #ok(existing)
        };
        return #err("Payment already exists for this ride");
      };
      case null {};
    };

    let now = Time.now();
    let authorizedAmount = estimatedFare.total * AUTHORIZATION_BUFFER;
    let paymentId = generatePaymentId();

    // Mock rail: always authorizes for valid passenger. Stripe/ledger plug in here later.
    switch (rail) {
      case (#mock) {};
      case (#stripe) { return #err("Stripe rail not enabled yet") };
      case (#icpLedger) { return #err("ICP ledger rail not enabled yet") };
    };

    let payment : PaymentRecord = {
      id = paymentId;
      rideId = rideId;
      passengerId = msg.caller;
      driverId = null;
      rail = rail;
      authorizedAmount = authorizedAmount;
      capturedAmount = null;
      fareBreakdown = null;
      status = #authorized;
      externalRef = null;
      createdAt = now;
      authorizedAt = now;
      capturedAt = null;
      releasedAt = null;
      blockchainProof = null;
    };

    storePayment(payment);
    #ok(payment)
  };

  // Called by ride_canister before match/start.
  public shared(msg) func verifyAuthorization(rideId : Text) : async Result.Result<Float, Text> {
    switch (requireRideCanister(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (getByRideId(rideId)) {
      case null { #err("No payment authorization for this ride") };
      case (?payment) {
        switch (payment.status) {
          case (#authorized) { #ok(payment.authorizedAmount) };
          case (#captured) { #err("Payment already captured") };
          case (#released) { #err("Payment authorization was released") };
          case (#failed) { #err("Payment authorization failed") };
        };
      };
    }
  };

  // Called by ride_canister when a driver is matched.
  public shared(msg) func setDriverForPayment(
    rideId : Text,
    driverId : UserId
  ) : async Result.Result<PaymentRecord, Text> {
    switch (requireRideCanister(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (getByRideId(rideId)) {
      case null { #err("Payment not found for ride") };
      case (?payment) {
        let updated = { payment with driverId = ?driverId };
        storePayment(updated);
        #ok(updated)
      };
    }
  };

  // Called by ride_canister on completeRide. Ride completes even if capture fails (#failed).
  public shared(msg) func capturePayment(
    rideId : Text,
    actualFare : FareBreakdown
  ) : async Result.Result<PaymentRecord, Text> {
    switch (requireRideCanister(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (getByRideId(rideId)) {
      case null { #err("Payment not found for ride") };
      case (?payment) {
        switch (payment.status) {
          case (#captured) { return #ok(payment) };
          case (#authorized) {};
          case _ { return #err("Payment is not in authorized state") };
        };

        let now = Time.now();
        let captureOk = actualFare.total <= payment.authorizedAmount and actualFare.total > 0.0;

        if (captureOk) {
          let withCapture : PaymentRecord = {
            payment with
            status = #captured;
            capturedAmount = ?actualFare.total;
            fareBreakdown = ?actualFare;
            capturedAt = ?now;
            blockchainProof = ?generateBlockchainProof({
              payment with
              status = #captured;
              capturedAmount = ?actualFare.total;
              fareBreakdown = ?actualFare;
              capturedAt = ?now;
              blockchainProof = null;
            });
          };
          storePayment(withCapture);
          #ok(withCapture)
        } else {
          let failed : PaymentRecord = {
            payment with
            status = #failed;
            capturedAmount = ?actualFare.total;
            fareBreakdown = ?actualFare;
            capturedAt = ?now;
            blockchainProof = null;
          };
          storePayment(failed);
          #ok(failed)
        };
      };
    }
  };

  // Called on cancel or no drivers. Idempotent if already released/captured.
  public shared(msg) func releasePayment(rideId : Text, _reason : Text) : async Result.Result<PaymentRecord, Text> {
    let fromRideCanister = switch (requireRideCanister(msg.caller)) {
      case (#ok(())) { true };
      case (#err(_)) { false };
    };

    switch (getByRideId(rideId)) {
      case null { #err("Payment not found for ride") };
      case (?payment) {
        if (not fromRideCanister and not Principal.equal(msg.caller, payment.passengerId)) {
          return #err("Only passenger or ride_canister may release payment");
        };

        switch (payment.status) {
          case (#released) { return #ok(payment) };
          case (#captured) { return #err("Cannot release a captured payment") };
          case (#failed) { return #ok(payment) };
          case (#authorized) {
            let updated = { payment with status = #released; releasedAt = ?Time.now() };
            storePayment(updated);
            #ok(updated)
          };
        };
      };
    }
  };

  public shared(msg) func getPayment(paymentId : Text) : async Result.Result<PaymentRecord, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (payments.get(paymentId)) {
      case null { #err("Payment not found") };
      case (?payment) {
        switch (requireParticipant(msg.caller, payment)) {
          case (#err(e)) { #err(e) };
          case (#ok(())) { #ok(payment) };
        };
      };
    }
  };

  public shared(msg) func getPaymentByRideId(rideId : Text) : async Result.Result<PaymentRecord, Text> {
    switch (requireAuth(msg.caller)) {
      case (#err(e)) { return #err(e) };
      case (#ok(())) {};
    };

    switch (getByRideId(rideId)) {
      case null { #err("Payment not found for ride") };
      case (?payment) {
        switch (requireParticipant(msg.caller, payment)) {
          case (#err(e)) { #err(e) };
          case (#ok(())) { #ok(payment) };
        };
      };
    }
  };

  public query func status() : async Text {
    "Payment canister operational — " # Nat.toText(payments.size()) # " payments tracked"
  };
};

