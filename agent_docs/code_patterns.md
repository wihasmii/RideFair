# Code Patterns & Standards — RideFair MVP

## TypeScript Conventions

### Type Safety Rules
```typescript
// ❌ NEVER use 'any'
const data: any = response;

// ✅ Use 'unknown' with type guards
const data: unknown = response;
if (isUser(data)) {
  console.log(data.name); // TypeScript knows it's a User
}

// Type guard example
function isUser(obj: unknown): obj is User {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'name' in obj
  );
}
```

### Interface Definitions
```typescript
// All interfaces in src/types/index.ts

// User types
interface User {
  id: string;           // ICP Principal ID
  name: string;
  email: string;
  phone: string;
  role: 'passenger' | 'driver' | 'both';
  isDriverMode: boolean;
  createdAt: number;
}

// Ride types
type RideState = 
  | 'requested'
  | 'noDriversAvailable'
  | 'matched'
  | 'driverEnRoute'
  | 'inProgress'
  | 'completed'
  | 'cancelled';

interface Ride {
  id: string;
  passengerId: string;
  driverId?: string;
  pickup: Location;
  dropoff: Location;
  state: RideState;
  estimatedFare: number;
  actualFare?: FareBreakdown;
  requestedAt: number;
  matchedAt?: number;
  startedAt?: number;
  completedAt?: number;
}

interface Location {
  lat: number;
  lon: number;
  address: string;
}

interface FareBreakdown {
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  tax: number;
  insurance: number;
  platformFee: number;
  total: number;
  driverEarnings: number;
}

// Driver types
interface DriverProfile {
  userId: string;
  vehicle: Vehicle;
  isApproved: boolean;
  isOnline: boolean;
  totalRides: number;
  rating: number;
}

interface Vehicle {
  make: string;
  model: string;
  year: number;
  color: string;
  licensePlate: string;
}
```

---

## Zustand Store Patterns

### Store Structure
```typescript
// src/store/useStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface AppState {
  // User
  user: User | null;
  setUser: (user: User | null) => void;
  toggleDriverMode: () => Promise<void>;
  
  // Ride
  currentRide: Ride | null;
  setRide: (ride: Ride | null) => void;
  
  // Location
  currentLocation: Location | null;
  setLocation: (loc: Location) => void;
  
  // Driver
  isOnline: boolean;
  setOnline: (online: boolean) => void;
  
  // UI
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // User
      user: null,
      setUser: (user) => set({ user }),
      
      toggleDriverMode: async () => {
        const { user } = get();
        if (!user) return;
        
        set({ isLoading: true, error: null });
        
        try {
          // Call canister to validate mode switch
          const result = await userCanister.toggleDriverMode(!user.isDriverMode);
          
          if ('ok' in result) {
            set({ 
              user: { ...user, isDriverMode: !user.isDriverMode },
              isLoading: false 
            });
          } else {
            set({ error: result.err, isLoading: false });
          }
        } catch (e) {
          set({ error: 'Failed to toggle mode', isLoading: false });
        }
      },
      
      // Ride
      currentRide: null,
      setRide: (ride) => set({ currentRide: ride }),
      
      // Location
      currentLocation: null,
      setLocation: (loc) => set({ currentLocation: loc }),
      
      // Driver
      isOnline: false,
      setOnline: (online) => set({ isOnline: online }),
      
      // UI
      isLoading: false,
      setLoading: (loading) => set({ isLoading: loading }),
      error: null,
      setError: (error) => set({ error }),
    }),
    {
      name: 'ridefair-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        // Only persist these fields
        user: state.user,
      }),
    }
  )
);
```

### Using the Store
```typescript
// In components - select only what you need
function HomeScreen() {
  const user = useStore((state) => state.user);
  const isLoading = useStore((state) => state.isLoading);
  const toggleDriverMode = useStore((state) => state.toggleDriverMode);
  
  // Component logic...
}

// ❌ DON'T destructure the whole store (causes unnecessary re-renders)
const { user, isLoading, toggleDriverMode } = useStore();

// ✅ DO select individual fields
const user = useStore((s) => s.user);
```

---

## React Native Component Patterns

### Screen Component Template
```typescript
// src/screens/passenger/HomeScreen.tsx
import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../store/useStore';
import { ModeToggle } from '../../components/ModeToggle';

export function PassengerHomeScreen() {
  const user = useStore((s) => s.user);
  const currentLocation = useStore((s) => s.currentLocation);
  const setLocation = useStore((s) => s.setLocation);
  
  useEffect(() => {
    // Get current location on mount
    getCurrentLocation().then(setLocation);
  }, []);
  
  if (!user) return null;
  
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>RideFair</Text>
        <ModeToggle />
      </View>
      
      <View style={styles.content}>
        <Text style={styles.greeting}>Hi, {user.name}!</Text>
        <Text style={styles.prompt}>Where to?</Text>
        {/* Address input, recent destinations, etc. */}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1976D2', // Rider mode blue
  },
  content: {
    flex: 1,
    padding: 16,
  },
  greeting: {
    fontSize: 18,
    color: '#212121',
  },
  prompt: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#212121',
    marginTop: 24,
  },
});
```

### Reusable Component Template
```typescript
// src/components/ModeToggle.tsx
import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useStore } from '../store/useStore';

export function ModeToggle() {
  const user = useStore((s) => s.user);
  const isLoading = useStore((s) => s.isLoading);
  const toggleDriverMode = useStore((s) => s.toggleDriverMode);
  
  if (!user || user.role === 'passenger') {
    // Passenger-only users can't toggle
    return null;
  }
  
  const isDriverMode = user.isDriverMode;
  
  return (
    <TouchableOpacity
      style={[
        styles.toggle,
        isDriverMode ? styles.driverMode : styles.riderMode,
      ]}
      onPress={toggleDriverMode}
      disabled={isLoading}
    >
      {isLoading ? (
        <ActivityIndicator color="#FFF" size="small" />
      ) : (
        <Text style={styles.text}>
          {isDriverMode ? '🚗 DRIVE' : '🧑 RIDE'}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  toggle: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  driverMode: {
    backgroundColor: '#2C5F2D', // Forest green
  },
  riderMode: {
    backgroundColor: '#1976D2', // Blue
  },
  text: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
});
```

---

## ICP Service Layer Pattern

### Canister Service
```typescript
// src/services/icp.ts
import { Actor, HttpAgent } from '@dfinity/agent';
import { Principal } from '@dfinity/principal';

// Import generated declarations
import { 
  canisterId as userCanisterId, 
  idlFactory as userIdlFactory 
} from '../declarations/user_canister';
import { 
  canisterId as rideCanisterId, 
  idlFactory as rideIdlFactory 
} from '../declarations/ride_canister';

// Types from declarations
import type { _SERVICE as UserService } from '../declarations/user_canister/user_canister.did';
import type { _SERVICE as RideService } from '../declarations/ride_canister/ride_canister.did';

let agent: HttpAgent;
let userActor: UserService;
let rideActor: RideService;

export async function initializeICP(identity?: any) {
  agent = new HttpAgent({
    host: process.env.EXPO_PUBLIC_ICP_HOST || 'https://ic0.app',
    identity,
  });
  
  // Fetch root key in development (NOT in production!)
  if (__DEV__) {
    await agent.fetchRootKey();
  }
  
  // Create typed actors
  userActor = Actor.createActor(userIdlFactory, {
    agent,
    canisterId: userCanisterId,
  });
  
  rideActor = Actor.createActor(rideIdlFactory, {
    agent,
    canisterId: rideCanisterId,
  });
}

// Wrapper functions with error handling
export async function getUser(): Promise<User> {
  const result = await userActor.getUser();
  
  if ('ok' in result) {
    return mapCanisterUser(result.ok);
  } else {
    throw new Error(result.err);
  }
}

export async function requestRide(
  pickup: Location,
  dropoff: Location
): Promise<Ride> {
  const result = await rideActor.requestRide(
    { lat: pickup.lat, lon: pickup.lon },
    { lat: dropoff.lat, lon: dropoff.lon }
  );
  
  if ('ok' in result) {
    return mapCanisterRide(result.ok);
  } else {
    throw new Error(result.err);
  }
}

// Map canister types to app types
function mapCanisterUser(canisterUser: any): User {
  return {
    id: Principal.from(canisterUser.id).toString(),
    name: canisterUser.name,
    email: canisterUser.email,
    phone: canisterUser.phone,
    role: Object.keys(canisterUser.role)[0] as User['role'],
    isDriverMode: canisterUser.isDriverMode,
    createdAt: Number(canisterUser.createdAt),
  };
}
```

---

## Motoko Patterns

### Canister Template
```motoko
// src/user_canister/main.mo
import Principal "mo:base/Principal";
import HashMap "mo:base/HashMap";
import Time "mo:base/Time";
import Result "mo:base/Result";
import Iter "mo:base/Iter";

actor UserCanister {
  
  // ===== TYPES =====
  type UserId = Principal;
  type UserRole = { #passenger; #driver; #both };
  
  type User = {
    id: UserId;
    role: UserRole;
    name: Text;
    phone: Text;
    email: Text;
    isDriverMode: Bool;
    createdAt: Time.Time;
  };
  
  // ===== STABLE STORAGE =====
  // Survives canister upgrades
  stable var usersEntries: [(UserId, User)] = [];
  
  // ===== RUNTIME STORAGE =====
  // Fast HashMap for queries
  var users = HashMap.HashMap<UserId, User>(
    0,
    Principal.equal,
    Principal.hash
  );
  
  // ===== UPGRADE HOOKS =====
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
  
  // ===== PUBLIC API =====
  
  /// Create a new user
  public shared(msg) func createUser(
    role: UserRole,
    name: Text,
    phone: Text,
    email: Text
  ): async Result.Result<User, Text> {
    let caller = msg.caller;
    
    // Check if user already exists
    switch (users.get(caller)) {
      case (?_existing) {
        #err("User already exists")
      };
      case null {
        let user: User = {
          id = caller;
          role = role;
          name = name;
          phone = phone;
          email = email;
          isDriverMode = false;
          createdAt = Time.now();
        };
        
        users.put(caller, user);
        #ok(user)
      };
    };
  };
  
  /// Get current user
  public shared(msg) func getUser(): async Result.Result<User, Text> {
    switch (users.get(msg.caller)) {
      case (?user) { #ok(user) };
      case null { #err("User not found") };
    };
  };
  
  /// Toggle driver mode (with validation)
  public shared(msg) func toggleDriverMode(enableDriverMode: Bool): async Result.Result<User, Text> {
    switch (users.get(msg.caller)) {
      case null { #err("User not found") };
      case (?user) {
        // Disabling is always allowed
        if (not enableDriverMode) {
          let updated = { user with isDriverMode = false };
          users.put(msg.caller, updated);
          return #ok(updated);
        };
        
        // Enabling requires driver role and approval
        if (user.role == #passenger) {
          return #err("Apply to become a driver first");
        };
        
        // TODO: Check driver_canister for approval status
        let updated = { user with isDriverMode = true };
        users.put(msg.caller, updated);
        #ok(updated)
      };
    };
  };
};
```

### Result Type Pattern
```motoko
// Always use Result for operations that can fail
public func doSomething(): async Result.Result<SuccessType, Text> {
  // Validation
  if (not isValid) {
    return #err("Validation failed: reason");
  };
  
  // Success
  #ok(successValue)
};

// Calling code
let result = await canister.doSomething();
switch (result) {
  case (#ok(value)) { /* handle success */ };
  case (#err(message)) { /* handle error */ };
};
```

---

## Error Handling

### React Native
```typescript
// Wrap async operations in try-catch
async function handleRideRequest() {
  setLoading(true);
  setError(null);
  
  try {
    const ride = await requestRide(pickup, dropoff);
    setRide(ride);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unknown error';
    setError(message);
    
    // Log to Sentry in production
    if (!__DEV__) {
      Sentry.captureException(e);
    }
  } finally {
    setLoading(false);
  }
}
```

### Show Errors to Users
```typescript
// In component
function RideRequestScreen() {
  const error = useStore((s) => s.error);
  
  return (
    <View>
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => setError(null)}>
            <Text>Dismiss</Text>
          </TouchableOpacity>
        </View>
      )}
      {/* Rest of screen */}
    </View>
  );
}
```

---

## Naming Conventions

### Files & Folders
- Components: `PascalCase.tsx` (e.g., `ModeToggle.tsx`)
- Screens: `PascalCase.tsx` with `Screen` suffix (e.g., `HomeScreen.tsx`)
- Hooks: `camelCase.ts` with `use` prefix (e.g., `useStore.ts`)
- Services: `camelCase.ts` (e.g., `icp.ts`, `mapbox.ts`)
- Types: `index.ts` in `types/` folder

### Variables & Functions
- Variables: `camelCase`
- Functions: `camelCase`
- Constants: `SCREAMING_SNAKE_CASE`
- Types/Interfaces: `PascalCase`
- Enums: `PascalCase` with `PascalCase` values

### Motoko
- Actors: `PascalCase` (e.g., `UserCanister`)
- Types: `PascalCase` (e.g., `User`, `RideState`)
- Functions: `camelCase` (e.g., `createUser`, `toggleDriverMode`)
- Variables: `camelCase`
- Stable vars: `camelCase` with descriptive names (e.g., `usersEntries`)

---

## Git Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: Add driver online toggle
fix: Resolve GPS drift in tracking
refactor: Simplify matching algorithm
test: Add unit tests for fare calculation
docs: Update README with deployment steps
chore: Update dependencies
```

Examples:
```
feat(auth): Add NFID authentication flow
fix(ride): Handle no drivers available state
refactor(store): Split Zustand store into modules
test(canister): Add user_canister unit tests
```
