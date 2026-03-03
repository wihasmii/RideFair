import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";
import Text "mo:base/Text";
import Types "../types";

// User canister: handles authentication, profiles, and mode state
persistent actor UserCanister {

  // Import shared types
  type UserId = Types.UserId;
  type UserRole = Types.UserRole;
  type DriverProfile = Types.DriverProfile;

  // Reference to driver_canister for approval checks
  let driver_canister : actor {
    getDriverProfile : (UserId) -> async Result.Result<DriverProfile, Text>;
  } = actor "uxrrr-q7777-77774-qaaaq-cai"; // Local canister ID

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

  // Storage for canister upgrades (implicitly stable in persistent actor)
  var usersEntries: [(UserId, User)] = [];

  // Runtime HashMap for fast access (transient = not persisted across upgrades)
  transient var users = HashMap.HashMap<UserId, User>(
    0,
    Principal.equal,
    Principal.hash
  );

  // Upgrade hooks - preserve data across canister upgrades
  system func preupgrade() {
    usersEntries := Iter.toArray(users.entries());
  };

  system func postupgrade() {
    users := HashMap.fromIter<UserId, User>(
      usersEntries.vals(),
      usersEntries.size(),
      Principal.equal,
      Principal.hash
    );
    usersEntries := []; // Free memory
  };

  // Creates a new user account
  // Returns error if user already exists or caller is anonymous
  public shared(msg) func createUser(
    role: UserRole,
    name: Text,
    phone: Text,
    email: Text
  ) : async Result.Result<User, Text> {
    let caller = msg.caller;

    // Validate caller is not anonymous
    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers cannot create accounts");
    };

    // Check if user already exists
    switch (users.get(caller)) {
      case (?_existingUser) {
        return #err("User already exists");
      };
      case null {};
    };

    // Validate required fields
    if (Text.size(name) == 0) {
      return #err("Name is required");
    };
    if (Text.size(email) == 0) {
      return #err("Email is required");
    };

    // Create new user
    let newUser: User = {
      id = caller;
      role = role;
      name = name;
      phone = phone;
      email = email;
      photoUrl = null;
      createdAt = Time.now();
      isDriverMode = false; // Default to passenger mode
    };

    users.put(caller, newUser);
    #ok(newUser)
  };

  // Gets the current user's profile
  public shared(msg) func getUser() : async Result.Result<User, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers not allowed");
    };

    switch (users.get(caller)) {
      case (?user) {
        #ok(user)
      };
      case null {
        #err("User not found")
      };
    }
  };

  // Gets any user's profile by ID (for inter-canister calls)
  public query func getUserById(userId: UserId) : async Result.Result<User, Text> {
    switch (users.get(userId)) {
      case (?user) {
        #ok(user)
      };
      case null {
        #err("User not found")
      };
    }
  };

  // Toggle between driver and rider mode
  // Enabling driver mode requires: role != #passenger AND driver approval (checked externally for now)
  public shared(msg) func toggleDriverMode(enableDriverMode: Bool) : async Result.Result<User, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers not allowed");
    };

    switch (users.get(caller)) {
      case (?user) {
        // Disabling driver mode is always allowed
        if (not enableDriverMode) {
          let updatedUser: User = { user with isDriverMode = false };
          users.put(caller, updatedUser);
          return #ok(updatedUser);
        };

        // Enabling driver mode requires role to allow driving
        switch (user.role) {
          case (#passenger) {
            return #err("Passengers cannot enable driver mode. Apply to become a driver first.");
          };
          case (#driver or #both) {
            // Check if driver is approved via inter-canister call
            let driverProfileResult = await driver_canister.getDriverProfile(caller);

            switch (driverProfileResult) {
              case (#err(_)) {
                return #err("No driver profile found. Complete driver registration first.");
              };
              case (#ok(profile)) {
                if (not profile.isApproved) {
                  return #err("Driver mode unavailable: background check pending or not approved.");
                };

                let updatedUser: User = { user with isDriverMode = true };
                users.put(caller, updatedUser);
                return #ok(updatedUser);
              };
            };
          };
        };
      };
      case null {
        #err("User not found")
      };
    }
  };

  // Update role (e.g. passenger -> both when applying to drive)
  public shared(msg) func updateRole(newRole: UserRole) : async Result.Result<User, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers not allowed");
    };

    switch (users.get(caller)) {
      case (?user) {
        let allowed = switch (user.role, newRole) {
          case (#passenger, #both) { true };
          case (#passenger, #driver) { true };
          case (#driver, #both) { true };
          case (#both, #driver) { true };
          case _ { false };
        };
        if (not allowed) {
          return #err("Role change not allowed");
        };
        let updatedUser: User = { user with role = newRole };
        users.put(caller, updatedUser);
        #ok(updatedUser)
      };
      case null {
        #err("User not found")
      };
    }
  };

  // Update user profile
  public shared(msg) func updateUser(
    name: ?Text,
    phone: ?Text,
    email: ?Text,
    photoUrl: ?Text
  ) : async Result.Result<User, Text> {
    let caller = msg.caller;

    if (Principal.isAnonymous(caller)) {
      return #err("Anonymous callers not allowed");
    };

    switch (users.get(caller)) {
      case (?user) {
        let updatedUser: User = {
          user with
          name = switch (name) { case (?n) n; case null user.name };
          phone = switch (phone) { case (?p) p; case null user.phone };
          email = switch (email) { case (?e) e; case null user.email };
          photoUrl = switch (photoUrl) { case (?p) ?p; case null user.photoUrl };
        };
        users.put(caller, updatedUser);
        #ok(updatedUser)
      };
      case null {
        #err("User not found")
      };
    }
  };

  // Get total number of users (for admin/stats)
  public query func getUserCount() : async Nat {
    users.size()
  };
}
