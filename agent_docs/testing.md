# Testing Strategy — RideFair MVP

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
# From frontend/
cd frontend

# Run all unit tests
npm test

# Watch mode (re-run on changes)
npm run test:watch

# Run fare tests only
npm test -- src/utils/__tests__/fare.test.ts

# Typecheck + lint (also run by pre-commit hook)
npm run typecheck
npm run lint

# Motoko / canister smoke tests (see ridefair-canisters/docs/smoke_tests.md)
cd ../ridefair-canisters && dfx deploy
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

Configured in `frontend/jest.config.js` — `ts-jest`, Node environment (no React Native preset needed for pure util tests).

```javascript
/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
```

### Example: Fare Calculation Test
```typescript
// src/utils/__tests__/fare.test.ts
import { calculateFare } from '../fare';

const KM_TO_MILES = 0.621371;
const milesToKm = (miles: number): number => miles / KM_TO_MILES;

describe('calculateFare', () => {
  it('calculates fare correctly for a typical ride', () => {
    // ~4.2 road miles, 18 minutes — inputs are km and seconds (Mapbox values)
    const result = calculateFare(milesToKm(4.2), 18 * 60);

    // Base: $3 + Distance: 4.2 × $2.50 + Time: 18 × $0.30 = $18.90
    expect(result.total).toBeCloseTo(18.90, 2);
    expect(result.tax).toBeCloseTo(1.512, 2);
    expect(result.insurance).toBe(1.00);
    expect(result.platformFee).toBeCloseTo(1.89, 2);
    expect(result.driverEarnings).toBeCloseTo(14.498, 2);
  });

  it('returns base fare when distance and duration are zero', () => {
    const result = calculateFare(0, 0);
    expect(result.total).toBe(3);
  });

  it('keeps breakdown math internally consistent', () => {
    const result = calculateFare(12.5, 25 * 60);
    expect(result.tax).toBeCloseTo(result.total * 0.08, 6);
    expect(result.platformFee).toBeCloseTo(result.total * 0.1, 6);
    expect(result.driverEarnings).toBeCloseTo(
      result.total - result.tax - result.insurance - result.platformFee,
      6
    );
  });
});
```

**Run:** `cd frontend && npm test -- src/utils/__tests__/fare.test.ts`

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

**[`ridefair-canisters/docs/smoke_tests.md`](../ridefair-canisters/docs/smoke_tests.md)**

Run after canister changes or `dfx start --clean`. Covers payment gate, capture, release, and over-hold failure.

---

## Manual Testing Checklists

### Phase 3c — Receipt, history & share (local dev)

Use after implementing or changing receipt/history UI. Full ride loop prerequisites: local `dfx`, GPS aggregator, `npm run web:dev` (or native dev build), two signed-in accounts (rider + driver).

#### Automated gates

- [ ] `cd frontend && npm test` — fare unit tests pass
- [ ] `npm run typecheck && npm run lint`

#### Post-ride receipt (complete one ride first)

**Rider mode**

- [ ] Auto-navigate to **Ride receipt** after `#completed`
- [ ] Route, completed time, and fare breakdown visible
- [ ] **You paid** total matches estimate/actual from the ride
- [ ] **Receipt verified** label + proof hash when payment is `#captured`
- [ ] **Share receipt** opens share sheet (or copies on web without Web Share API)
- [ ] **Copy verification code** — pasted text matches on-screen hash
- [ ] Tap proof hash — expands to full code; tap again collapses
- [ ] **Done** returns to rider home

**Driver mode**

- [ ] Auto-navigate to **Ride receipt** after complete
- [ ] **You earned** and **Passenger paid** match rider receipt totals
- [ ] Industry callout visible: *"On other platforms, drivers typically receive 35–60% of the fare."*
- [ ] Share + copy verification work the same as rider
- [ ] **Done** returns to driver home

**Cross-party**

- [ ] Rider **You paid** = driver **Passenger paid**
- [ ] Rider **Driver earned** = driver **You earned**
- [ ] RideFair fee (10%) identical on both receipts
- [ ] Same ride ID and verification code on both sides

#### Ride history

- [ ] Rider home → **Past rides** → completed ride listed (date, route, fare, status badge)
- [ ] Driver home → **Ride history** → same ride listed
- [ ] Tap row → receipt matches post-ride view (same totals and proof)
- [ ] Pull-to-refresh updates the list

#### Payment failed (optional)

Trigger via canister smoke test or a failed capture scenario if available.

- [ ] Receipt shows **Payment could not be completed** banner
- [ ] Ride still appears in history with **Payment issue** badge
- [ ] Share text notes payment issue (no false "verified" claim)

---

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
- [ ] **Receipt totals match rider view** (same passenger paid / driver earned / RideFair fee)
- [ ] Open same receipt from **Ride history**
- [ ] Share receipt / copy verification code

#### Passenger Flow
- [ ] Sign up with NFID
- [ ] Enter destination (autocomplete works)
- [ ] Request ride
- [ ] See driver matched (photo, name, vehicle)
- [ ] Track driver live (no drift)
- [ ] Ride starts
- [ ] Arrive at destination
- [ ] View receipt (verify breakdown)
- [ ] **Receipt totals match driver view** (same numbers as rider receipt)
- [ ] View receipt verified proof (tap to expand, copy code)
- [ ] Open same receipt from **Past rides**
- [ ] Share receipt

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
2. Payment authorized (mock hold) before matching
3. System finds driver within 15 seconds
4. Driver accepts
5. Driver navigates to pickup (external maps)
6. Driver arrives, starts ride
7. Driver navigates to dropoff
8. Driver completes ride — payment captured on-chain
9. Both see ReceiptScreen (identical fare totals)
10. Both can Share receipt and Copy verification code
11. Both open Past rides / Ride history → same receipt from list
12. Receipt stored on-chain with SHA256 proof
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

### lint-staged.config.js (actual)

```javascript
// frontend/lint-staged.config.js — staged files only
module.exports = {
  '*.{ts,tsx}': ['eslint --fix', 'prettier --write'],
  '*.{json,md}': ['prettier --write'],
};
```

### What Runs Before Every Commit

1. **Full-project** `npm run typecheck` (`.husky/pre-commit`)
2. ESLint + Prettier on **staged** files via lint-staged

Run `npm test` manually after changing fare logic or before merging receipt work.


---

## Verification Loop

After implementing any feature:

```
1. Does it compile? (npm run typecheck)
2. Does it lint? (npm run lint)
3. Do tests pass? (npm test) — required for fare/receipt changes
4. Does it work manually? (Phase 3c checklist above for receipt/history)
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
