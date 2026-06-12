# Testing Strategy — CabFair MVP

## Testing Philosophy

**For MVP:** Pragmatic testing — cover critical paths, don't aim for 100% coverage.

**Priority Order:**
1. Manual testing of core flows (most important for MVP)
2. Unit tests for business logic (fare calculation, matching)
3. Integration tests for canister APIs
4. E2E tests for critical user journeys (later phases)

---

## Test Commands

```bash
# Run all tests
npm test

# Watch mode (re-run on changes)
npm run test:watch

# Coverage report
npm run test:coverage

# Run specific test file
npm test -- src/utils/fare.test.ts

# Motoko tests (in canister directory)
dfx test
```

---

## Unit Tests

### What to Test
- Fare calculation logic
- Geohash encoding/decoding
- Distance calculations
- State transitions (ride state machine)
- Input validation

### Jest Setup
```typescript
// jest.config.js
module.exports = {
  preset: 'react-native',
  setupFilesAfterEnv: ['@testing-library/jest-native/extend-expect'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/declarations/'],
};
```

### Example: Fare Calculation Test
```typescript
// src/utils/__tests__/fare.test.ts
import { calculateFare } from '../fare';

describe('calculateFare', () => {
  it('calculates fare correctly for a typical ride', () => {
    const result = calculateFare({
      distanceMiles: 4.2,
      durationMinutes: 18,
    });
    
    // Base: $3 + Distance: 4.2 * $2.50 + Time: 18 * $0.30
    // = $3 + $10.50 + $5.40 = $18.90
    expect(result.total).toBeCloseTo(18.90, 2);
    
    // Tax: 8%
    expect(result.tax).toBeCloseTo(1.51, 2);
    
    // Insurance: flat $1
    expect(result.insurance).toBe(1.00);
    
    // Platform: 10%
    expect(result.platformFee).toBeCloseTo(1.89, 2);
    
    // Driver: total - tax - insurance - platform
    expect(result.driverEarnings).toBeCloseTo(14.50, 2);
  });
  
  it('handles minimum fare', () => {
    const result = calculateFare({
      distanceMiles: 0.5,
      durationMinutes: 2,
    });
    
    // Should have minimum base fare
    expect(result.total).toBeGreaterThanOrEqual(5);
  });
  
  it('handles zero values gracefully', () => {
    const result = calculateFare({
      distanceMiles: 0,
      durationMinutes: 0,
    });
    
    // Should return base fare only
    expect(result.total).toBe(3);
  });
});
```

### Example: Geohash Test
```typescript
// src/utils/__tests__/geohash.test.ts
import { encodeGeohash, getAdjacentGeohashes } from '../geohash';

describe('encodeGeohash', () => {
  it('encodes DC coordinates correctly', () => {
    // Washington Monument
    const hash = encodeGeohash(38.8895, -77.0353, 6);
    expect(hash).toBe('dqcjqc');
  });
  
  it('nearby locations share geohash prefix', () => {
    // Two nearby points in Arlington
    const hash1 = encodeGeohash(38.8816, -77.0910, 5);
    const hash2 = encodeGeohash(38.8820, -77.0905, 5);
    
    // Should have same 5-char prefix
    expect(hash1).toBe(hash2);
  });
});

describe('getAdjacentGeohashes', () => {
  it('returns 8 adjacent cells', () => {
    const center = 'dqcjq';
    const adjacent = getAdjacentGeohashes(center);
    
    expect(adjacent).toHaveLength(8);
    expect(adjacent).not.toContain(center); // Should not include center
  });
});
```

---

## Component Tests

### Example: ModeToggle Component
```typescript
// src/components/__tests__/ModeToggle.test.tsx
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { ModeToggle } from '../ModeToggle';
import { useStore } from '../../store/useStore';

// Mock the store
jest.mock('../../store/useStore');

describe('ModeToggle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  it('renders nothing for passenger-only users', () => {
    (useStore as jest.Mock).mockImplementation((selector) => {
      const state = {
        user: { role: 'passenger', isDriverMode: false },
        isLoading: false,
        toggleDriverMode: jest.fn(),
      };
      return selector(state);
    });
    
    const { queryByText } = render(<ModeToggle />);
    expect(queryByText(/DRIVE|RIDE/)).toBeNull();
  });
  
  it('shows RIDE when in rider mode', () => {
    (useStore as jest.Mock).mockImplementation((selector) => {
      const state = {
        user: { role: 'both', isDriverMode: false },
        isLoading: false,
        toggleDriverMode: jest.fn(),
      };
      return selector(state);
    });
    
    const { getByText } = render(<ModeToggle />);
    expect(getByText('🧑 RIDE')).toBeTruthy();
  });
  
  it('calls toggleDriverMode when pressed', async () => {
    const mockToggle = jest.fn();
    (useStore as jest.Mock).mockImplementation((selector) => {
      const state = {
        user: { role: 'both', isDriverMode: false },
        isLoading: false,
        toggleDriverMode: mockToggle,
      };
      return selector(state);
    });
    
    const { getByText } = render(<ModeToggle />);
    fireEvent.press(getByText('🧑 RIDE'));
    
    expect(mockToggle).toHaveBeenCalled();
  });
  
  it('shows loading state', () => {
    (useStore as jest.Mock).mockImplementation((selector) => {
      const state = {
        user: { role: 'both', isDriverMode: false },
        isLoading: true,
        toggleDriverMode: jest.fn(),
      };
      return selector(state);
    });
    
    const { getByTestId } = render(<ModeToggle />);
    expect(getByTestId('loading-indicator')).toBeTruthy();
  });
});
```

---

## Canister Tests (Motoko)

### Example: user_canister Test
```motoko
// test/user_canister.test.mo
import Debug "mo:base/Debug";
import Principal "mo:base/Principal";

import UserCanister "canister:user_canister";

actor Test {
  
  public func testCreateUser() : async () {
    let result = await UserCanister.createUser(
      #both,
      "Test User",
      "555-1234",
      "test@example.com"
    );
    
    switch (result) {
      case (#ok(user)) {
        assert(user.name == "Test User");
        assert(user.role == #both);
        assert(user.isDriverMode == false);
        Debug.print("✅ testCreateUser passed");
      };
      case (#err(msg)) {
        Debug.print("❌ testCreateUser failed: " # msg);
        assert(false);
      };
    };
  };
  
  public func testToggleDriverMode() : async () {
    // First create a user
    let _ = await UserCanister.createUser(#both, "Test", "555", "t@t.com");
    
    // Toggle to driver mode
    let result = await UserCanister.toggleDriverMode(true);
    
    switch (result) {
      case (#ok(user)) {
        assert(user.isDriverMode == true);
        Debug.print("✅ testToggleDriverMode passed");
      };
      case (#err(msg)) {
        // Expected to fail if driver not approved
        Debug.print("⚠️ testToggleDriverMode: " # msg # " (expected for unapproved)");
      };
    };
  };
  
  public func runAllTests() : async () {
    await testCreateUser();
    await testToggleDriverMode();
    Debug.print("All tests completed");
  };
};
```

---

## Canister smoke tests (dfx)

Manual **`dfx canister call`** procedures for **`ride_canister`** ↔ **`payment_canister`** live in:

**[`cabfair-canisters/docs/smoke_tests.md`](../cabfair-canisters/docs/smoke_tests.md)**

Run after canister changes or `dfx start --clean`. Covers payment gate, capture, release, and over-hold failure.

---

## Manual Testing Checklists

### Pre-Release Checklist

#### Cross-Platform
- [ ] All flows tested on iOS simulator/device
- [ ] All flows tested on Android emulator/device
- [ ] Platform-specific UI differences reviewed (navigation bars, status bar, back gestures)
- [ ] Push notifications work on both platforms

#### Driver Flow
- [ ] Sign up with NFID
- [ ] Create driver profile
- [ ] Upload vehicle photos
- [ ] Submit for background check
- [ ] Get approved → Go online
- [ ] Receive ride request notification
- [ ] Accept ride
- [ ] Navigate to pickup (test DC circles!)
- [ ] Pick up passenger (start ride)
- [ ] Navigate to dropoff
- [ ] Complete ride
- [ ] View receipt (verify breakdown math)

#### Passenger Flow
- [ ] Sign up with NFID
- [ ] Enter destination (autocomplete works)
- [ ] Request ride
- [ ] See driver matched (photo, name, vehicle)
- [ ] Track driver live (no drift)
- [ ] Ride starts
- [ ] Arrive at destination
- [ ] View receipt (verify breakdown)
- [ ] View blockchain proof

#### Edge Cases
- [ ] No drivers available → Show message, offer retry
- [ ] Driver declines → Offer to next driver
- [ ] Passenger cancels → Ride cancelled
- [ ] Driver cancels → Ride cancelled
- [ ] GPS signal lost → Use last known location
- [ ] App backgrounded during ride → Continues
- [ ] Payment fails → Show error, retry

#### Mode Switching
- [ ] Passenger-only can't toggle to Driver Mode
- [ ] "Apply to Drive" banner visible
- [ ] Toggle animation smooth (<300ms)
- [ ] Mode persists after app restart
- [ ] Color theme changes correctly
- [ ] History shows correct mode's rides

---

## Integration Test Scenarios

### Scenario 1: Complete Ride Flow
```
1. Passenger requests ride at (38.88, -77.09)
2. System finds driver within 15 seconds
3. Driver accepts
4. Driver navigates to pickup
5. Driver arrives, starts ride
6. Driver navigates to dropoff
7. Driver completes ride
8. Both see correct receipt
9. Receipt stored on ICP with proof
```

### Scenario 2: No Drivers Available
```
1. Passenger requests ride
2. No drivers online in area
3. System returns "noDriversAvailable" within 30 seconds
4. Passenger sees retry/cancel options
5. Passenger retries
6. (Repeat until match or cancel)
```

### Scenario 3: Driver Mode Toggle
```
1. User has role "both", approved driver
2. User in Rider Mode
3. User taps toggle
4. System checks driver_canister.isApproved
5. Returns true
6. UI switches to Driver Mode (green theme)
7. Home screen shows "Go Online" toggle
```

---

## Pre-Commit Hooks

### Setup with Husky
```bash
npm install -D husky lint-staged
npx husky install
npx husky add .husky/pre-commit "npx lint-staged"
```

### lint-staged.config.js
```javascript
module.exports = {
  '*.{ts,tsx}': [
    'eslint --fix',
    'prettier --write',
    'jest --bail --findRelatedTests',
  ],
  '*.{json,md}': ['prettier --write'],
};
```

### What Runs Before Every Commit
1. ESLint (fix auto-fixable issues)
2. Prettier (format code)
3. Jest (run related tests)

**If any fail → commit blocked**

---

## Verification Loop

After implementing any feature:

```
1. Does it compile? (npm run typecheck)
2. Does it lint? (npm run lint)
3. Do tests pass? (npm test)
4. Does it work manually? (test on iOS + Android)
5. Does it work in BOTH modes? (driver + rider)
```

**Only proceed to next feature when ALL pass.**

---

## Test Data

### Sample Locations (Arlington/DC)
```typescript
const testLocations = {
  arlingtonGym: { lat: 38.8816, lon: -77.0910, address: '123 Main St, Arlington' },
  clarendonMetro: { lat: 38.8867, lon: -77.0963, address: 'Clarendon Metro Station' },
  capitolHill: { lat: 38.8899, lon: -77.0091, address: '456 Capitol Hill, DC' },
  reaganAirport: { lat: 38.8512, lon: -77.0402, address: 'Reagan National Airport' },
  dcCircle: { lat: 38.9072, lon: -77.0369, address: 'Dupont Circle' },
};
```

### Sample Users
```typescript
const testUsers = {
  driver: {
    name: 'Marcus Driver',
    email: 'marcus@test.com',
    role: 'both',
    isApproved: true,
  },
  passenger: {
    name: 'Sarah Rider',
    email: 'sarah@test.com',
    role: 'passenger',
  },
};
```

---

## Success Metrics Testing

### How to Verify 95% Matching Rate
```typescript
// Log every request
console.log(`[MATCH] Request ${rideId} at ${Date.now()}`);

// Log every accept
console.log(`[MATCH] Accept ${rideId} at ${Date.now()}`);

// Calculate
const matchTime = acceptTime - requestTime;
const success = matchTime < 15000; // 15 seconds

// After 20 rides, calculate:
const successRate = successfulMatches / totalRequests;
console.log(`Match success rate: ${successRate * 100}%`);
```

### How to Verify Navigation Success
Post-ride survey in app (mandatory):
```
Did you need help finding the pickup or dropoff?
[ ] No, navigation was perfect ← COUNT AS SUCCESS
[ ] I called/texted for help
[ ] I used another app
```

Success rate = "perfect" responses / total rides
