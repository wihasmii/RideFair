# Product Requirements — RideFair MVP

*Extracted from PRD v1.2 — Reference for feature implementation*

---

## User Stories & Acceptance Criteria

### Feature 1: Unified Account System with Driver/Rider Modes

**User Story:**
> "As a RideFair user, I want one account that lets me drive when I want to earn and ride when I need transportation, so I don't need multiple apps."

**Functional Requirements:**
- Single unified profile (name, photo, payment method, payout method)
- Account types: Rider Only, Driver Only, or Both
- Prominent mode toggle: **[🚗 DRIVE] / [🧑 RIDE]**
- Smooth transition (<300ms)
- Mode state persists between sessions
- Color themes: Green (Driver), Blue (Rider)

**Acceptance Criteria:**
- [ ] User can sign up with just phone/email
- [ ] User can toggle between Driver and Rider modes
- [ ] Rider-only users see "Apply to Drive" option
- [ ] Driver-approved users have both modes available
- [ ] Mode state persists across app restarts
- [ ] Visual distinction between modes is clear

**Priority:** P0 (Critical)  
**Effort:** 2 weeks

---

### Feature 2: Driver Onboarding & Background Check Integration

**User Story:**
> "As a prospective driver, I want to upgrade my account to driver status and get approved quickly so I can start earning on RideFair within a week."

**Functional Requirements:**
- "Want to Drive?" banner in Rider Mode
- Profile creation: Name, photo, vehicle info
- Document upload: License, insurance, registration
- Checkr API integration for background checks
- Status dashboard with ETA
- Push notification on approval/rejection

**Acceptance Criteria:**
- [ ] Rider can apply to become driver within app
- [ ] Driver can complete signup in <5 minutes
- [ ] Background check triggers automatically after document upload
- [ ] Driver sees real-time status updates
- [ ] Approved drivers can go online within 24 hours of approval
- [ ] All PII stored off-chain
- [ ] Driver Mode automatically enabled after approval

**Priority:** P0 (Critical)  
**Effort:** 2-3 weeks

---

### Feature 3: Ride Request & Real-Time Matching

**User Story:**
> "As a passenger in Rider Mode, I want to be matched with a nearby driver in under 15 seconds so I don't switch back to Uber."

**Functional Requirements:**

**Rider Side:**
- "Where to?" with address autocomplete
- Fare estimate before confirmation
- Searching state with animation
- Match confirmation: Driver photo, name, vehicle, ETA
- Cancel option (free during beta)

**Driver Side:**
- "Go Online/Offline" toggle
- GPS location sent every 10 seconds when online
- Incoming ride ping with accept/decline (30-second timeout)
- If declined, offered to next driver

**Matching Algorithm:**
```
1. Passenger requests ride at (lat, lon)
2. Convert to geohash (precision 6 = ~1.1km grid)
3. Query drivers in same + adjacent cells
4. Filter: online=true, available=true, mode=driver
5. Calculate haversine distance to top 5
6. Sort by distance (primary), acceptance_rate (secondary)
7. Send ping to nearest driver
8. If no response in 30s, try next
9. Repeat until matched or timeout (3 min)
```

**Acceptance Criteria:**
- [ ] Rider gets match confirmation in <15 seconds (95% success rate)
- [ ] Driver sees ride request with accurate ETA and fare estimate
- [ ] Live location tracking updates smoothly
- [ ] Matching handles 5+ concurrent requests
- [ ] No race conditions (same driver offered to multiple passengers)
- [ ] System correctly filters drivers in Driver Mode and online

**Priority:** P0 (Critical)  
**Effort:** 3-4 weeks

---

### Feature 4: Live Tracking & Turn-by-Turn Navigation

**User Story:**
> "As a driver in Driver Mode, I want clear turn-by-turn directions so I can navigate to pickup and dropoff without asking for help."

**Functional Requirements:**

**Driver Side:**
- Mapbox Navigation SDK integration
- Route: current location → pickup → dropoff
- Turn-by-turn voice guidance
- Lane guidance for complex intersections
- Real-time traffic rerouting
- "Arrived at pickup" button (within 50m)
- "Start ride" button when passenger enters
- "Complete ride" button at dropoff

**Rider Side:**
- Live map showing driver location
- ETA updates every 5-10 seconds
- Driver route visualized on map
- Progress indicator: "Marcus is 2 minutes away"
- Share ride with friend (SMS link)
- Emergency button (calls 911)

**Acceptance Criteria:**
- [ ] Navigation works in DC's complex grid (circles, one-ways, diagonals)
- [ ] ETA accuracy within 2 minutes for 90% of rides
- [ ] Live tracking shows driver location accurately (no drift >100m)
- [ ] Works in tunnels/parking garages (use last known location)
- [ ] Emergency button functional

**Priority:** P0 (Critical)  
**Effort:** 2 weeks

---

### Feature 5: Ride Completion & Transparent Receipt

**User Story:**
> "As a driver, I want to see a complete breakdown of my earnings so I understand exactly how much I made and why."

**Receipt Display (Both Sides See This):**
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Ride Receipt
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
From: 123 Main St, Arlington
To: 456 Capitol Hill, DC

Distance: 4.2 miles
Duration: 18 minutes
Completed: Jan 21, 2026 3:45 PM

FARE BREAKDOWN:
Base Fare              $20.00

DEDUCTIONS:
DC Sales Tax (8%)      -$1.60
Insurance Coverage     -$1.00
RideFair Fee (10%)      -$2.00
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DRIVER EARNED:         $15.40
                       (77%)

PASSENGER PAID:        $20.00

ℹ️ On other platforms, drivers
   typically receive 35-60% of
   the total fare.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Ride ID: #ABC123
Blockchain Proof: 0x8f3a...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Fare Calculation:**
```
total = distance × $2.50/mi + time × $0.30/min + $3 base
tax = total × 8%
insurance = $1.00 (fixed)
platformFee = total × 10%
driverEarnings = total - tax - insurance - platformFee
```

**Acceptance Criteria:**
- [ ] Receipt displays correctly 100% of the time
- [ ] Breakdown math is accurate (no rounding errors)
- [ ] Both driver and passenger see identical receipt
- [ ] Receipt stored on-chain with verifiable hash
- [ ] Driver can explain the breakdown (tested via interview)
- [ ] Receipt appears in both modes' history

**Priority:** P0 (Critical — This IS the differentiator)  
**Effort:** 1-2 weeks

---

## Features Explicitly EXCLUDED (MVP)

**NOT in Closed Beta:**
- ❌ Ratings & Reputation System
- ❌ Surge/Dynamic Pricing
- ❌ Scheduled Rides
- ❌ Shared Rides / Carpooling
- ❌ In-App Chat
- ❌ Tipping System
- ❌ Ride Cancellation Fees
- ❌ Driver Referral Bonuses
- ❌ Multiple Payment Methods
- ❌ Accessibility Features (wheelchair vehicles)
- ❌ Driver Earnings Dashboard
- ❌ Governance Token / DAO Voting
- ❌ Public Blockchain Explorer
- ❌ Web App
- ❌ Advanced Matching (AI, multi-objective)
- ❌ Customer Support Chat
- ❌ Marketing Website
- ❌ Driver Training Videos
- ❌ Real Insurance Claims Processing

**Why:** Focus on 20 successful test rides. Each feature adds 1-2 weeks.

---

## Success Metrics

### Metric 1: Successful Ride Matching ⚡

**Target:** ≥95% success rate in <15 seconds over 20+ rides

**Measurement:**
```
ride_match_time = timestamp(driver_accepts) - timestamp(passenger_requests)
success = (ride_match_time < 15 seconds)
success_rate = (successful_matches / total_requests) × 100%
```

**If Fails:** Check driver availability, geohash precision, notification delivery

---

### Metric 2: Driver Navigation Success 🗺️

**Target:** ≥95% success rate over 20+ rides (no assistance needed)

**Measurement:** Post-ride survey

**Driver sees:**
```
Did you need help finding the pickup or dropoff?
[ ] No, navigation was perfect
[ ] I called/texted passenger for help
[ ] I used another app (Google Maps)
```

**If Fails:** Check Mapbox geocoding, add custom DC instructions

---

### Metric 3: Ecosystem Fertility 🌱

**Target:**
- Minimum 8 active drivers (completed ≥3 rides each)
- Minimum 15 active riders (completed ≥2 rides each)

**Why:** 8 drivers ensures 2-3 online during peak. 15 riders keeps drivers busy.

**If Fails:** Recruit more aggressively, expand beyond personal network

---

### Combined Success Criteria

```
✅ Ride Matching:      95%+ in <15 sec (20+ rides)
✅ Navigation:         95%+ no assistance (20+ rides)
✅ Ecosystem Fertility: 8 drivers (3+ rides) + 15 riders (2+ rides)
✅ Zero critical bugs:  No crashes, payment failures, data loss
✅ User confidence:     "I'd use this for real money"
```

---

## Design Requirements

### Core Vibe
"Honest, straightforward, simple, transparent, trustworthy"

*"An unobtrusive accessory to daily life"* — like Apple Calculator or Google Maps

### Color Palette
```
Driver Mode:
  Primary: #2C5F2D (Forest Green)
  Accent:  #4CAF50 (Success Green)

Rider Mode:
  Primary: #1976D2 (Blue)
  Accent:  #FF6B35 (Warm Orange)

Shared:
  Background: #F5F5F5 (Light Gray)
  Text:       #212121 (Near Black)
  Text Light: #757575 (Gray)
  Warning:    #FFC107 (Amber)
  Error:      #F44336 (Red)
```

### Typography
- Primary: System font (SF Pro on iOS, Roboto on Android)
- Large buttons: 48pt
- Readable labels: 16pt

### Spacing
- 8pt grid (8, 16, 24, 32, 48px)
- Tap targets: minimum 44x44pt

### Anti-Patterns
- ❌ Dark patterns (hidden fees, confusing pricing)
- ❌ Crypto jargon
- ❌ Gamification (badges, streaks)
- ❌ Aggressive notifications
- ❌ Cluttered screens
- ❌ Hidden mode toggle

### Accessibility
- WCAG 2.1 Level AA
- VoiceOver (iOS) and TalkBack (Android) support
- Dynamic Type (iOS) and font scaling (Android) support
- 4.5:1 contrast for text
- All buttons have accessible labels

---

## Timeline

### Phase 1: Foundation (Mar 2026)
Weeks 1-4: Learning + environment setup + basic canisters + auth

### Phase 2: Core Features (Apr-May 2026)
Weeks 5-12: GPS, matching, rides, navigation, tracking

### Phase 3: Polish & Testing (Jun-Jul 2026)
Weeks 13-20: Payments, receipts, background checks, beta testing

### Availability
- Mar-Apr: 10-15 hrs/week
- May-Jun: 20-30 hrs/week
- Jul: 20-30+ hrs/week
- **Total: 320-480 hours**
