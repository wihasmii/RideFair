# Product Requirements Document: CabFair MVP
## Version: 1.2 - Unified App Architecture
**Date:** January 25, 2026  
**Status:** Draft - Ready for Technical Design  
**Owner:** CabFair Founder  
**Target Market:** Washington DC Metro Area

> **Rename note (historical doc):** The product was later renamed from **CabFair** to **RideFair**. This PRD is preserved under its original name and wording for history; current branding lives in README, AGENTS.md, and the app UI.

**REVISION NOTES (v1.2):** Corrected GPS block time explanation - ICP is fast enough, but hybrid architecture needed for cost/battery/UX reasons.

**REVISION NOTES (v1.1):** This version corrects the architecture to use a single unified app for both drivers and riders (like early Uber), rather than separate apps.

---

## 📋 Executive Summary

CabFair is a decentralized rideshare platform that reduces driver take rates from 40-65% (Uber/Lyft) to 10-20%, increasing driver earnings by 70-130% while maintaining or reducing passenger costs. Built on the Internet Computer Protocol (ICP), CabFair offers radical transparency through on-chain receipts showing exactly where every dollar goes.

**Core Value Proposition:**
- **For Drivers:** Earn $15-17 per $20 ride instead of $8-10 (70%+ increase)
- **For Passengers:** Pay less while knowing drivers are paid fairly
- **For Everyone:** Complete transparency - no hidden algorithms, no surprise fees

**Launch Goal:** Validate the concept with 100 paid test rides in Arlington, VA, proving the economics work and building toward a sustainable alternative in the DC metro market.

---

## 🎯 Product Overview

### The Problem We're Solving

Current rideshare platforms (Uber/Lyft) have dramatically increased their take rates:
- **Historical (2014-2016):** 10-25% platform commission
- **Current (2024-2026):** 40-65% platform commission on individual rides
- **Driver Impact:** On a $20 ride, drivers net only $4-6 after platform cuts and expenses
- **Passenger Impact:** Opaque pricing algorithms, surge pricing, hidden fees

**Why This Matters Now:**
- Driver frustration at all-time high (advocacy groups forming, labor organizing)
- Passengers increasingly price-sensitive post-inflation
- Blockchain technology mature enough for real-world applications
- Regulatory environment more favorable to TNC alternatives

### What CabFair Does Differently

**Transparent Economics:**

**$20 Ride Breakdown (CabFair vs. Uber)**

```
Uber/Lyft:                     CabFair:
$20.00 Passenger pays          $20.00 Passenger pays
-$8-13 Platform takes          -$1.50 Taxes (shown)
-$1.50 Taxes (hidden)          -$1.00 Insurance (shown)
-$1.00 Insurance (hidden)      -$1.50 Platform fee (shown)
= $8-10 Driver gets            = $16.00 Driver gets

Driver sees: $8                Driver sees: Full breakdown
(58% mystery)                  (100% clarity)
```

**Key Differentiators:**
1. **Radical Transparency:** Every receipt shows taxes, insurance, platform fee breakdown
2. **Fair Take Rate:** 5-10% platform fee vs. 40-65% current average
3. **No Surge Pricing:** Fixed transparent rates based on distance + time
4. **Driver Ownership:** Future governance token gives drivers platform voting rights
5. **Blockchain Proof:** On-chain receipts prove fairness (auditable, immutable)

---

## 👥 Target Users

### Primary User: The Frustrated Professional Driver

**Meet Marcus - Composite Driver Persona:**
- **Demographics:** 32 years old, drives full-time in DC metro, has 3+ years Uber/Lyft experience
- **Income:** Nets $15-18/hour after expenses (below livable wage for DC area)
- **Pain Points:**
  - "I used to get 80% of the fare, now I'm lucky to get 50%"
  - "I have no idea how Uber calculates my pay - it changes ride-to-ride"
  - "One bad rating and I'm deactivated with no appeal"
  - "I'm an independent contractor but have zero say in platform rules"
- **Tech Level:** Basic smartphone user, not crypto-savvy, wants "it just works"
- **Motivation:** Will switch for 50%+ earnings increase if app is reliable and simple

**Secondary Drivers to Recruit:**
- Part-time drivers (students, side-hustlers) - easier to recruit, more flexible schedules
- Former taxi drivers - familiar with professional standards, value fairness
- Driver advocacy group members - already organized, mission-aligned

### Secondary User: The Conscientious Passenger

**Meet Sarah - Composite Passenger Persona:**
- **Demographics:** 26 years old, policy analyst, lives in Arlington, works on Capitol Hill
- **Income:** $75K/year, price-conscious but values ethics
- **Current Behavior:** Takes 8-12 Uber/Lyft rides per month, usually short trips ($15-25)
- **Pain Points:**
  - "I feel guilty knowing drivers barely make minimum wage"
  - "Surge pricing is predatory - $40 for a $15 ride during rush hour?"
  - "I'd support an alternative but it has to actually work"
- **Tech Level:** Very comfortable with apps, early adopter, trusts beta software
- **Motivation:** Will use for 15-20% savings + ethical appeal + "support local tech"

**Target Passenger Segments for Launch:**
1. University students (GWU, Georgetown, American U) - price-sensitive, tech-savvy, mission-aligned
2. Bar/nightlife users (late-night safety rides) - predictable demand, high-value use case
3. Federal workers (commuters from Arlington/Alexandria) - stable demand, ethical motivation

---

## 🗺️ User Journey

### Unified Journey: Driver Mode vs. Rider Mode

**The CabFair app has a single codebase with TWO MODES that users can toggle between:**
- **Driver Mode:** When you want to give rides and earn money
- **Rider Mode:** When you want to request a ride

**Key Design Principle:** Like early Uber, anyone can be both a driver and a rider. The app seamlessly switches between these modes with a simple toggle.

---

### Driver Journey: From Discovery to First Payout

#### Phase 1: Discovery (Week 0)
Marcus hears about CabFair through a DC Rideshare Drivers Facebook group where another driver posted: "New app launching - they only take 10%, anyone tried it?"

#### Phase 2: Signup & Vetting (Week 1)
- Marcus downloads **CabFair** from TestFlight link (closed beta invite)
- Creates account with phone number (unified account)
- **Chooses account type:** "I want to drive" (can add rider functionality later)
- Submits background check info (SSN, driver's license, insurance docs)
- App shows: "Your background check is processing. We'll notify you in 3-7 days."
- **Behind the scenes:** Checkr API runs criminal, DMV, and sex offender registry checks

#### Phase 3: Approval & Onboarding (Week 2)
- Marcus gets push notification: "You're approved! Complete your profile to start driving."
- Uploads vehicle photos, sets availability preferences
- Watches 5-minute onboarding video (how the app works, safety features)
- **Key moment:** App explains the transparent pay breakdown with example receipt
- **App automatically enables both modes:** Marcus can now drive AND request rides

#### Phase 4: First Ride (Week 2)
- Marcus opens app, **toggles to Driver Mode**
- Taps "Go Online" - sees "Searching for riders nearby..."
- Gets ping: "Sarah requested a ride - 2 min away - $18 estimated fare"
- Accepts, follows Mapbox turn-by-turn navigation to pickup
- Picks up Sarah, completes 15-minute ride to Capitol Hill
- At dropoff, both see receipt:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Total Fare: $18.00
- DC Sales Tax (8%): -$1.44
- Insurance Coverage: -$1.00
- CabFair Platform Fee (10%): -$1.56
─────────────────────────────────
You Earned: $14.00 (78%)

Arriving in your bank account: Thursday
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

- **Aha moment:** "I just made $14 instead of $9. This is real."

#### Phase 5: Repeat & Refer (Weeks 3+)
- Marcus completes 10+ rides in first month
- Earnings consistently 60-70% higher than Uber for same routes
- **Uses Rider Mode** when he needs a ride after his shift
- Tells other drivers in airport waiting lot
- Posts screenshot of receipt breakdown in driver Facebook group

---

### Passenger Journey: From Curiosity to Advocacy

#### Phase 1: Discovery
Sarah sees a flyer at her gym in Arlington: "CabFair - Fair rides, fair pay. 20% cheaper than Uber. Beta testing now."

#### Phase 2: Download & Signup (5 minutes)
- Scans QR code, gets TestFlight invite
- Downloads **CabFair**, creates account with email (unified account)
- **Chooses account type:** "I want to ride" (can add driver functionality later if she gets a car)
- Adds credit card (Stripe, feels familiar)
- App defaults to **Rider Mode** - sees homepage with "Where to?" prompt

#### Phase 3: First Ride Request
- Enters pickup (her gym) and dropoff (Clarendon Metro)
- App shows: "Estimated $12 - Driver match in 10 seconds..."
- Matched with Marcus (sees photo, name, vehicle, ETA: 3 min)
- Live map shows Marcus approaching

#### Phase 4: Ride Experience
- Marcus arrives on time, smooth pickup
- Ride feels identical to Uber (professional, safe, tracked)
- At dropoff, sees receipt:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Your Ride Receipt
Base Fare: $12.00
- Taxes: -$0.96
- Insurance: -$0.70
- Platform: -$1.20
─────────────────────────────────
Total Charged: $12.00
Driver Received: $9.14 (76%)

ℹ️ Your driver earned 76% vs. ~50% on other platforms
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

- **Aha moment:** "I paid less AND the driver made more? This is how it should work."

#### Phase 5: Advocacy
- Sarah uses CabFair for her next 5 rides
- Tells coworkers: "There's this new app that actually pays drivers fairly"
- Posts on Twitter: "Finally, a rideshare app with transparent pricing. @CabFair shows exactly where your money goes."

---

## ✨ MVP Features (Closed Beta)

### Phase 1: Core Features (MUST HAVE - P0)

---

### 1. Unified Account System with Driver/Rider Modes

**What:** Single app with dual modes - users can be drivers, riders, or both

**User Story:** "As a CabFair user, I want one account that lets me drive when I want to earn and ride when I need transportation, so I don't need multiple apps."

**Functional Requirements:**

**Account Creation:**
- Phone number or email authentication
- Single unified profile with:
  - Name, photo
  - Payment method (for riding)
  - Payout method (for driving - if approved)
  - Account type: Rider Only, Driver Only, or Both

**Mode Toggle:**
- Prominent toggle at top of home screen: **[🚗 DRIVE] / [🧑 RIDE]**
- Smooth transition between modes (< 300ms)
- Mode state persists between app sessions
- Clear visual distinction (different color schemes):
  - Driver Mode: Green theme
  - Rider Mode: Blue theme

**Permission Handling:**
- **Rider Only accounts:** Can request rides immediately
- **Want to Drive?** → Shows "Apply to Drive" button → Triggers driver onboarding flow
- **Driver accounts:** Automatically have both Driver and Rider modes enabled after approval

**Behind the Scenes (ICP):**
- Single user canister stores:
  - `userId` (unique identifier)
  - `accountType`: `rider` | `driver` | `both`
  - `driverApprovalStatus`: `pending` | `approved` | `rejected` (if driver)
  - `currentMode`: `driver` | `rider`
- Background check status linked to userId

**Acceptance Criteria:**
- ✅ User can sign up with just phone/email
- ✅ User can toggle between Driver and Rider modes
- ✅ Rider-only users see "Apply to Drive" option
- ✅ Driver-approved users have both modes available
- ✅ Mode state persists across app restarts
- ✅ Visual distinction between modes is clear

**Priority:** P0 (Critical - Foundation of unified app)  
**Estimated Effort:** 2 weeks

---

### 2. Driver Onboarding & Background Check Integration

**What:** Complete driver signup flow with third-party background verification (within the unified app)

**User Story:** "As a prospective driver, I want to upgrade my account to driver status and get approved quickly so I can start earning on CabFair within a week."

**Functional Requirements:**

**Driver Application Flow (Accessed from Rider Mode):**
- **In Rider Mode:** Prominent "Want to Drive?" banner at top
- Taps banner → Enters Driver Onboarding flow
- Profile creation: Name, photo, vehicle info (make, model, year, color, license plate)
- Document upload: Driver's license (front/back), insurance card, vehicle registration
- Checkr API integration for background checks:
  - SSN verification
  - Multi-jurisdictional criminal database search (7 years)
  - National Sex Offender Registry check
  - Motor Vehicle Records (MVR) check (7 years)
- Status dashboard: "Background check in progress... ETA 3-5 days"
- Push notification when approved/rejected
- If rejected: Generic message (no specific reason per FCRA compliance)

**Post-Approval:**
- Account type automatically upgrades to `both`
- Driver Mode toggle appears on home screen
- User can now switch between driving and riding

**Behind the Scenes (ICP):**
- Driver profile stored in canister (name, vehicle, approval status)
- Background check status on-chain (approved: true/false, timestamp)
- **NEVER** store PII on-chain (SSN, criminal records, etc.)
- Use zero-knowledge proof pattern: `Hash(background_check_data)` stored on-chain

**Acceptance Criteria:**
- ✅ Rider can apply to become driver within app
- ✅ Driver can complete signup in <5 minutes
- ✅ Background check triggers automatically after document upload
- ✅ Driver sees real-time status updates
- ✅ Approved drivers can go online within 24 hours of approval
- ✅ All PII stored off-chain (Stripe Connect or encrypted database)
- ✅ Driver Mode automatically enabled after approval

**Priority:** P0 (Critical)  
**Estimated Effort:** 2-3 weeks

---

### 3. Ride Request & Real-Time Matching

**What:** Passenger requests ride in Rider Mode, system finds nearest available driver in <15 seconds

**User Story:** "As a passenger in Rider Mode, I want to be matched with a nearby driver in under 15 seconds so I don't switch back to Uber."

**Functional Requirements:**

**Rider Mode (Passenger Side):**
- Home screen shows: "Where to?" with address autocomplete (Mapbox Geocoding API)
- Pickup and dropoff selection
- Fare estimate shown before confirmation: "Est. $18-20"
- "Request Ride" button
- Searching state: "Finding a driver nearby..." (with animation)
- Match confirmation: Driver photo, name, vehicle, ETA, live location
- Cancel option (free during closed beta)

**Driver Mode (Driver Side):**
- Home screen shows: "Go Online/Offline" toggle
- When online, GPS location sent every 10 seconds to backend
- Incoming ride ping: "New ride request - 2 min away - $18 est."
- Accept/Decline buttons (30-second timeout)
- If accepted: Navigate to pickup
- If declined: Ride offered to next nearest driver

**Matching Algorithm (ICP Canister Logic):**

```motoko
// Simplified matching logic
1. Passenger requests ride at (lat, lon)
2. Convert to geohash (precision 6 = ~1.2km grid)
3. Query drivers in same geohash cell + adjacent cells
4. Filter: online=true, available=true, mode=driver
5. Calculate haversine distance to top 5 candidates
6. Sort by: distance (primary), acceptance_rate (secondary)
7. Send ping to nearest driver
8. If no response in 30s, try next driver
9. Repeat until matched or timeout (3 min)
```

**Geohash Implementation:**
- Use precision 6 for matching (~1.2km cells)
- Store driver location as geohash string in canister memory
- Update every 10-30 seconds (balance between accuracy and cycle costs)
- Handle edge cases: GPS drift, tunnel dropouts, geohash boundary drivers

**Success Metric:** 95% of ride requests matched in <15 seconds (20+ rides)

**Acceptance Criteria:**
- ✅ Rider gets match confirmation in <15 seconds (95% success rate)
- ✅ Driver sees ride request with accurate ETA and fare estimate
- ✅ Live location tracking updates smoothly
- ✅ Matching algorithm handles 5+ concurrent requests
- ✅ No race conditions (same driver offered to multiple passengers)
- ✅ System correctly filters drivers who are in Driver Mode and online

**Priority:** P0 (Critical)  
**Estimated Effort:** 3-4 weeks (most complex feature)

---

### 4. Live Tracking & Turn-by-Turn Navigation

**What:** Driver gets navigation to pickup/dropoff in Driver Mode, passenger sees driver approaching in Rider Mode

**User Story:** "As a driver in Driver Mode, I want clear turn-by-turn directions so I can navigate to pickup and dropoff without asking for help."

**Functional Requirements:**

**Driver Mode (Driver Side):**
- Mapbox Navigation SDK integration
- Route calculated: current location → pickup → dropoff
- Turn-by-turn voice guidance
- Lane guidance for complex intersections (DC circles!)
- Real-time traffic rerouting
- "Arrived at pickup" button when within 50m
- "Start ride" button when passenger enters vehicle
- "Complete ride" button at dropoff

**Rider Mode (Passenger Side):**
- Live map showing driver's current location
- ETA updates every 5-10 seconds
- Driver's route visualized on map
- Progress indicator: "Marcus is 2 minutes away"
- **Safety features:**
  - Share ride with friend (SMS link to live tracking)
  - Emergency button (calls 911, sends location to emergency contact)

**GPS Data Management:**
- Driver app sends GPS update every 3-5 seconds to off-chain service
- Off-chain service aggregates and sends geohash update to ICP every 10-30 seconds
- Only store current location + ride GPS trace hash on-chain
- Full GPS trace stored off-chain (IPFS or S3) for dispute resolution

**Success Metric:** 95% of rides completed without driver asking for directions (20+ rides)

**Acceptance Criteria:**
- ✅ Navigation works in DC's complex grid (circles, one-ways, diagonal streets)
- ✅ ETA accuracy within 2 minutes for 90% of rides
- ✅ Live tracking shows driver location accurately (no GPS drift >100m)
- ✅ Works reliably in tunnels/parking garages (use last known location)
- ✅ Emergency button functional (tested but not used in closed beta)

**Priority:** P0 (Critical)  
**Estimated Effort:** 2 weeks

---

### 5. Ride Completion & Transparent Receipt

**What:** The killer feature - itemized receipt showing exactly where every dollar goes (shown in both Driver and Rider modes)

**User Story:** "As a driver, I want to see a complete breakdown of my earnings so I understand exactly how much I made and why."

**Functional Requirements:**

**Receipt Display (Shown to Both Driver & Passenger):**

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
Base Fare                $20.00

DEDUCTIONS:
DC Sales Tax (8%)        -$1.60
Insurance Coverage       -$1.00
CabFair Fee (10%)        -$2.00
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DRIVER EARNED:           $15.40
                         (77%)

PASSENGER PAID:          $20.00

ℹ️ On other platforms, drivers
   typically receive 35-60% of
   the total fare.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Ride ID: #ABC123
Blockchain Proof: 0x8f3a...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Payment Flow (Closed Beta - Mock Payments):**

```
1. Driver marks "Complete Ride" in Driver Mode
2. System calculates fare: distance × $2.50/mi + time × $0.30/min + $3 base
3. Generate receipt with breakdown
4. Mock Stripe payment: Show "Processing payment..." then "Payment complete"
5. Mock payout: Show "You earned $15.40 - Arriving in your bank Thu 1/23"
6. Store receipt on-chain (ICP canister):
   • Ride ID, timestamp, fare breakdown, driver/passenger IDs (hashed)
   • Create hash proof: SHA256(receipt_data)
   • Stored immutably as "blockchain proof of fairness"
```

**Future (Phase 3 - Real Payments):**
- Replace mock payment with real Stripe Connect
- Instant split: passenger → driver's bank (80%), platform (10%), insurance reserve (7.5%), taxes (2.5%)
- Driver sees real payout in 1-2 business days

**Acceptance Criteria:**
- ✅ Receipt displays correctly 100% of the time
- ✅ Breakdown math is accurate (no rounding errors)
- ✅ Both driver and passenger see identical receipt
- ✅ Receipt stored on-chain with verifiable hash
- ✅ Driver can explain the breakdown (tested via interview)
- ✅ Receipt appears in both Driver Mode history and Rider Mode history

**Priority:** P0 (Critical) - This IS the differentiator  
**Estimated Effort:** 1-2 weeks

---

### Phase 1: Features Explicitly EXCLUDED (Out of Scope)

**NOT in Closed Beta:**
- ❌ **Ratings & Reputation System** - Add in Phase 3 when strangers are riding
- ❌ **Surge/Dynamic Pricing** - Fixed transparent rates only for MVP
- ❌ **Scheduled Rides** - Real-time requests only
- ❌ **Shared Rides / Carpooling** - 1 passenger per ride for simplicity
- ❌ **In-App Chat** - Drivers/passengers use phone calls
- ❌ **Tipping System** - Keep pay structure simple and transparent
- ❌ **Ride Cancellation Fees** - Free cancellations during beta
- ❌ **Driver Referral Bonuses** - Add when scaling
- ❌ **Multiple Payment Methods** - One card per passenger for now
- ❌ **Accessibility Features** - Wheelchair vehicles in Phase 4
- ❌ **Driver Earnings Dashboard** - Just receipt history for now
- ❌ **Governance Token / DAO Voting** - Phase 3 (Year 2)
- ❌ **Public Blockchain Explorer** - Internal only for closed beta
- ❌ **Android App** - iOS TestFlight only for closed beta
- ❌ **Web App** - Mobile-only for simplicity
- ❌ **Advanced Matching (AI, multi-objective optimization)** - Simple nearest-driver works for 20 rides
- ❌ **Customer Support Chat** - Manual email/text during beta
- ❌ **Marketing Website** - Simple landing page only
- ❌ **Driver Training Videos** - In-person onboarding for beta
- ❌ **Real Insurance Claims Processing** - N/A (no real money in closed beta)

**Why We're Waiting:**
- **Focus:** 20 successful test rides only requires core ride flow
- **Speed:** Each feature adds 1-2 weeks of development
- **Learning:** We'll discover what features are actually needed based on user feedback
- **Safety:** Adding complexity increases bugs - keep it simple until validated

---

## 📊 Success Metrics (Closed Beta)

### Definition of Success

The closed beta is successful when **all three metrics** are met over minimum **20 completed rides**:

---

### Metric 1: Successful Ride Matching ⚡

**What We're Measuring:** Percentage of ride requests that are successfully matched with a driver in under 15 seconds

**Target:** ≥ 95% success rate over minimum 20 ride requests

**Why 15 Seconds:**
- Uber/Lyft average matching time: 5-10 seconds in dense urban areas
- Our geohash algorithm should be competitive
- 15 seconds allows for cold start (first request after driver goes online)
- If consistently slower, passengers will abandon and open Uber

**How We'll Measure:**

```
ride_match_time = timestamp(driver_accepts) - timestamp(passenger_requests)
success = (ride_match_time < 15 seconds)
success_rate = (successful_matches / total_requests) × 100%
```

**Data Collection:**
- Log every ride request timestamp
- Log driver accept timestamp
- Log match time for each request
- Track failures: timeout (no driver available), GPS issues, driver declined

**What Good Looks Like:**
- 20 ride requests over 3-4 weeks
- 19+ matched in <15 seconds (95%+)
- 1 failure acceptable (driver availability issue, edge case)

**If We Fail (<95%):**

**Root Cause Analysis:**
- Too few drivers online (solve: recruit more drivers)
- Geohash precision wrong (tune precision 5-7)
- Drivers not accepting pings (solve: improve UX, test notifications)
- GPS location stale (solve: increase update frequency)

---

### Metric 2: Driver Navigation Success 🗺️

**What We're Measuring:** Percentage of completed rides where the driver successfully navigated to both pickup and dropoff locations without needing assistance (no phone calls asking "where are you?")

**Target:** ≥ 95% success rate over minimum 20 completed rides

**Why It Matters:**
- Poor navigation = frustrated drivers = churn
- Poor navigation = late pickups = passenger churn
- DC has complex streets (circles, diagonals, one-ways) - ultimate stress test
- If Mapbox integration fails, drivers won't trust the app

**How We'll Measure:**

**Post-Ride Survey (Driver & Passenger):**

**Driver sees:**
```
Did you need help finding the pickup or dropoff?
[ ] No, navigation was perfect
[ ] I called/texted passenger for help
[ ] I used another app (Google Maps)
```

**Passenger sees:**
```
Did your driver find you easily?
[ ] Yes, arrived smoothly
[ ] No, they called me for directions
[ ] No, they went to wrong location
```

**Success = Both driver AND passenger select "No help needed"**

**Data Collection:**
- In-app survey after each ride (mandatory to complete ride)
- Log GPS trace for manual review if disputed
- Track common failure locations (addresses with geocoding issues)

**What Good Looks Like:**
- 20 completed rides
- 19+ rides with zero navigation assistance needed
- 1 failure acceptable (address typo, new construction, GPS glitch)

**If We Fail (<95%):**

**Root Cause Analysis:**
- Mapbox geocoding inaccurate (solve: use Google Maps Geocoding API instead)
- Turn-by-turn unclear in DC circles (solve: add custom voice instructions)
- Pickup pin dropping in wrong location (solve: improve address autocomplete)
- Driver UI confusing (solve: simplify navigation screen)

---

### Metric 3: Ecosystem Fertility 🌱

**What We're Measuring:** Sufficient supply (drivers) and demand (passengers) to sustain the marketplace

**Target:**
- **Minimum 8 active drivers** (completed ≥3 rides each)
- **Minimum 15 active riders** (completed ≥2 rides each)

**Why These Numbers:**
- **8 drivers:** Ensures at least 2-3 online during peak hours (critical mass for matching)
- **15 riders:** Enough demand to keep drivers busy (each driver needs ~2-3 rides/week minimum)
- **Repeat usage (3+ and 2+):** Proves users find value, not just trying once out of curiosity

**How We'll Measure:**

```motoko
active_driver = driver who has completed ≥3 rides
active_rider = rider who has completed ≥2 rides
ecosystem_fertile = (active_drivers ≥ 8) AND (active_riders ≥ 15)
```

**Data Collection:**
- Track ride completion count per user
- Weekly active users (WAU): drivers who went online, riders who requested
- Retention: % of Week 1 users still active in Week 4
- Activation rate: % of signups who complete first ride

**What Good Looks Like:**

**Week 1-2: Recruit and onboard**
- 10 driver signups → 8 approved (80% approval rate)
- 20 rider signups

**Week 3-4: Achieve activation**
- 8 drivers complete 3+ rides each (24 total rides from drivers)
- 15 riders complete 2+ rides each (30 total rides from riders)
- Overlap: Some rides counted for both driver and rider (target: 20-30 total unique rides)

**Week 5: Validate retention**
- At least 5 drivers still going online weekly
- At least 10 riders still requesting weekly
- Network is self-sustaining (not dropping off)

**If We Fail:**

**Scenario A: Not Enough Drivers**
- Root cause: Recruitment too slow, background checks rejecting too many
- Solution: Recruit more aggressively, partner with driver advocacy group, lower approval bar (within safety limits)

**Scenario B: Not Enough Riders**
- Root cause: No demand, friends/family used app once out of politeness
- Solution: Expand recruitment beyond personal network, offer incentive (free first ride), target specific use cases (late-night bar rides)

**Scenario C: Poor Retention (Users Try Once, Never Return)**
- Root cause: App bugs, poor UX, not enough value vs. Uber
- Solution: User interviews, fix critical bugs, improve matching speed

---

### Combined Success Criteria

**The closed beta is READY FOR PHASE 2 when:**

```
✅ Ride Matching:      95%+ in <15 sec (20+ rides)
✅ Navigation:         95%+ no assistance (20+ rides)
✅ Ecosystem Fertility: 8 drivers (3+ rides) + 15 riders (2+ rides)
✅ Zero critical bugs:  No app crashes, payment failures, or data loss
✅ User confidence:     Drivers/riders say "I'd use this for real money"
```

**Timeline Estimate:**
- Week 1-2: Build and test internally
- Week 3-4: Recruit and onboard users
- Week 5-8: Execute 20+ test rides, iterate on feedback
- Week 9: Evaluate metrics, prepare for Phase 2

**If all metrics pass:** Proceed to fundraising and TNC licensing  
**If any metric fails:** Iterate for 2-4 more weeks, re-test, then decide pivot/persevere

---

## 🎨 Design & User Experience

### Design Principles

**Core Vibe:** "Honest, straightforward, simple, transparent, trustworthy"

**Guiding Principle:** *"An unobtrusive accessory to daily life"*

CabFair should feel like a well-designed tool - not flashy, not trying to impress, just reliably functional. Think: Apple's Calculator app or Google Maps - you don't notice the UI, you just use it.

---

### Visual Design System

**Typography:**
- **Primary Font:** SF Pro (iOS system font) - familiar, readable, professional
- **Sizes:** Large buttons (48pt), readable labels (16pt), clear hierarchy

**Color Palette:**

```
Driver Mode:
  Primary: #2C5F2D (Forest Green) - trust, fairness, growth
  Accent:  #4CAF50 (Success Green) - earnings, confirmations

Rider Mode:
  Primary: #1976D2 (Blue) - calm, professional
  Accent:  #FF6B35 (Warm Orange) - CTAs, active states

Shared:
  Background: #F5F5F5 (Light Gray) - clean backgrounds
  Text:       #212121 (Near Black) - primary text
  Text Light: #757575 (Gray) - secondary text
  Warning:    #FFC107 (Amber) - cautions
  Error:      #F44336 (Red) - errors, critical alerts
```

**Why These Colors:**
- Green = fairness, sustainability, growth (Driver Mode)
- Blue = trust, professionalism (Rider Mode)
- High contrast for accessibility (WCAG AA minimum)
- Avoid: Uber black, Lyft pink (differentiation)

**Spacing & Layout:**
- 8pt grid system (8, 16, 24, 32, 48px spacing)
- Generous tap targets (minimum 44x44pt per iOS HIG)
- Clear visual hierarchy (important info larger/bolder)

**Iconography:**
- SF Symbols (iOS native) for consistency
- Custom icons only for CabFair-specific actions
- Always pair icons with text labels (accessibility)

---

### Key Screens (Wireframes)

#### Home Screen - Rider Mode

```
┌─────────────────────────────────────┐
│ CabFair          [🚗 DRIVE / 🧑 RIDE]│  ← Mode toggle
├─────────────────────────────────────┤
│                                     │
│  Where to? 🔍                       │
│  ┌──────────────────────────────┐  │
│  │ 📍 Enter destination          │  │
│  └──────────────────────────────┘  │
│                                     │
│  📍 Current Location                │
│  123 Main St, Arlington VA          │
│                                     │
│  ─────────────────────────────────  │
│                                     │
│  Recent Destinations:               │
│  🏢 Capitol Hill Metro              │
│  🍺 Clarendon Bar District          │
│  ✈️ Reagan National Airport         │
│                                     │
│  ─────────────────────────────────  │
│                                     │
│  Recent Rides:                      │
│  • Jan 21, 3:45 PM - $20.00        │
│  • Jan 20, 6:30 PM - $18.00        │
│                                     │
│                                     │
│  [Want to Drive? Apply here →]     │  ← Only if not driver
│                                     │
└─────────────────────────────────────┘
```

#### Home Screen - Driver Mode (Offline)

```
┌─────────────────────────────────────┐
│ CabFair          [🚗 DRIVE / 🧑 RIDE]│  ← Mode toggle
│                                  ☰  │
├─────────────────────────────────────┤
│                                     │
│  [Driver Profile Pic]               │
│                                     │
│  Hi, Marcus! 👋                     │
│                                     │
│  ┌────────────────────────────────┐│
│  │                                ││
│  │      [GO ONLINE]               ││
│  │   Large Toggle Button          ││
│  │                                ││
│  └────────────────────────────────┘│
│                                     │
│  Your Earnings This Week            │
│  $247.50 (18 rides)                │
│                                     │
│  ─────────────────────────────────  │
│                                     │
│  Recent Rides:                      │
│  • Jan 21, 3:45 PM - $15.40        │
│  • Jan 21, 2:10 PM - $12.80        │
│  • Jan 20, 6:30 PM - $18.20        │
│                                     │
│                                     │
│  [Need a ride? Switch to Rider →]  │
│                                     │
└─────────────────────────────────────┘
```

#### Active Ride - Driver Mode

```
┌─────────────────────────────────────┐
│ ← Back              ACTIVE          │
├─────────────────────────────────────┤
│ ┌───────────────────────────────┐  │
│ │                               │  │
│ │   [Live Map with Route]       │  │
│ │                               │  │
│ │ • Your location (blue dot)    │  │
│ │ • Route line (green)          │  │
│ │ • Dropoff pin (orange)        │  │
│ │                               │  │
│ └───────────────────────────────┘  │
│                                     │
│ Passenger: Sarah K.                 │
│ Pickup: 123 Main St, Arlington      │
│ Dropoff: 456 Capitol Hill, DC       │
│                                     │
│ ⏱ ETA: 12 minutes                   │
│ 📍 2.8 miles remaining              │
│                                     │
│ ┌────────────────────────────┐     │
│ │   [COMPLETE RIDE]          │     │
│ │   Green Button             │     │
│ └────────────────────────────┘     │
│                                     │
│ [🚨 Emergency]  [📞 Call Rider]     │
│                                     │
└─────────────────────────────────────┘
```

#### Receipt Screen (Both Modes See This)

```
┌─────────────────────────────────────┐
│ Ride Receipt            [Share 📤]  │
├─────────────────────────────────────┤
│                                     │
│ From: 123 Main St, Arlington        │
│ To:   456 Capitol Hill, DC          │
│                                     │
│ Distance: 4.2 miles                 │
│ Duration: 18 minutes                │
│ Jan 21, 2026 • 3:45 PM              │
│                                     │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │
│                                     │
│ FARE BREAKDOWN                      │
│                                     │
│ Base Fare              $20.00       │
│                                     │
│ Deductions:                         │
│ DC Sales Tax (8%)      -$1.60       │
│ Insurance Coverage     -$1.00       │
│ CabFair Fee (10%)      -$2.00       │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │
│ Driver Earned          $15.40       │
│                        (77%)        │
│                                     │
│ Passenger Paid         $20.00       │
│                                     │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │
│                                     │
│ ℹ️ On other platforms, drivers      │
│   typically receive 35-60% of       │
│   the total fare.                   │
│                                     │
│ Ride ID: #ABC123                    │
│ Blockchain Proof: 0x8f3a...         │
│                                     │
│ [View Full Details]                 │
│                                     │
└─────────────────────────────────────┘
```

---

### Design Anti-Patterns to Avoid

**DON'T:**
- ❌ Use dark patterns (hidden fees, confusing pricing)
- ❌ Use crypto jargon ("Send ICP to your wallet")
- ❌ Gamification (badges, streaks, etc.) - feels manipulative
- ❌ Aggressive notifications - respect user attention
- ❌ Cluttered screens - one primary action per screen
- ❌ Tiny text or low contrast - accessibility matters
- ❌ Hide the mode toggle - users need to know which mode they're in

**DO:**
- ✅ Show prices upfront, always
- ✅ Use plain language ("You earned $15" not "15 ICP credited")
- ✅ Calm, professional tone throughout
- ✅ Minimal notifications - only critical info
- ✅ One clear CTA per screen
- ✅ WCAG AA contrast minimum, large readable fonts
- ✅ Make mode switching obvious and easy

---

### Accessibility Requirements

**Minimum Standards:**
- ✅ WCAG 2.1 Level AA compliance
- ✅ VoiceOver support (iOS screen reader)
- ✅ Dynamic Type support (user can increase font size)
- ✅ Sufficient color contrast (4.5:1 for text, 3:1 for UI elements)
- ✅ All buttons have accessible labels
- ✅ Touch targets minimum 44x44pt
- ✅ Mode toggle clearly announced to screen readers

**Why:** Rideshare is essential transportation - must be accessible to drivers/riders with disabilities

---

## 🛠️ Technical Architecture

### Tech Stack Summary

**Frontend (Single Unified Mobile App):**
- **Framework:** React Native 0.73+
- **Language:** TypeScript (strict mode)
- **Distribution:** TestFlight (iOS 14+)
- **State Management:** React Context + useReducer (keep it simple for MVP)
- **Navigation:** React Navigation 6.x
- **Maps:** Mapbox Navigation SDK for iOS
- **Geolocation:** react-native-geolocation-service
- **Mode Management:** React Context for driver/rider mode state

**Backend (ICP):**
- **Primary Language:** Motoko (business logic canisters)
- **Performance Language:** Rust (GPS processing, payment settlement - future)
- **Canisters:**
  - User Management (unified accounts, mode state, Internet Identity/NFID)
  - Driver Management (profiles, background check status, vehicle info)
  - Location Service (geohash index, matching algorithm)
  - Ride Coordinator (state machine, fare calculation)
  - Receipt Storage (blockchain proofs)

**Third-Party Services:**
- **Payments:** Stripe (test mode for closed beta, Connect for Phase 3)
- **Background Checks:** Checkr API
- **Maps/Navigation:** Mapbox Directions API, Navigation SDK, Geocoding API
- **Analytics:** Custom canister (no third-party tracking for privacy)

**Infrastructure:**
- **Version Control:** Git + GitHub
- **CI/CD:** GitHub Actions (deploy to ICP on merge to main)
- **Testing:** Jest (React Native), Motoko test framework
- **Monitoring:** Sentry (error tracking), custom ICP canister analytics

---

### Unified App Architecture Diagram

```
┌─────────────────────────────────────────────────┐
│  CabFair Unified App (React Native)             │
│                                                 │
│  ┌──────────────┐        ┌──────────────┐      │
│  │  Rider Mode  │◄──────►│ Driver Mode  │      │
│  │  (Blue UI)   │ Toggle │ (Green UI)   │      │
│  └──────┬───────┘        └──────┬───────┘      │
│         │                        │              │
│         └────────┬───────────────┘              │
│                  │                              │
│         ┌────────▼────────┐                     │
│         │  Mode Manager   │                     │
│         │ (React Context) │                     │
│         └────────┬────────┘                     │
│                  │                              │
└──────────────────┼──────────────────────────────┘
                   │
                   │ HTTPS
                   │
┌──────────────────▼──────────────────────────────┐
│         ICP Canister Backend                    │
│                                                 │
│  ┌─────────────┐  ┌──────────────┐            │
│  │   User      │  │   Driver     │            │
│  │ Management  │  │  Management  │            │
│  │             │  │              │            │
│  │• Unified    │  │• Approval    │            │
│  │  accounts   │  │• Vehicle     │            │
│  │• Mode state │  │• Background  │            │
│  │• NFID auth  │  │  checks      │            │
│  └──────┬──────┘  └──────┬───────┘            │
│         │                 │                     │
│  ┌──────▼─────────────────▼───────┐            │
│  │     Location Service            │            │
│  │                                 │            │
│  │ • Geohash index                 │            │
│  │ • Driver availability           │            │
│  │ • Mode-aware matching           │            │
│  └──────┬──────────────────────────┘            │
│         │                                        │
│  ┌──────▼──────────┐  ┌──────────────┐         │
│  │ Ride Coordinator│  │   Receipt    │         │
│  │                 │  │   Storage    │         │
│  │ • State machine │  │              │         │
│  │ • Fare calc     │  │ • On-chain   │         │
│  │ • Matching      │  │   proofs     │         │
│  └─────────────────┘  └──────────────┘         │
│                                                 │
└─────────────────────────────────────────────────┘
           │                    │
           │                    │
┌──────────▼────────┐  ┌────────▼─────────┐
│  Stripe           │  │  Checkr API      │
│  (Payments)       │  │  (Background)    │
└───────────────────┘  └──────────────────┘
```

---

### Data Flow: Complete Ride Lifecycle

#### 1. User Opens App

```
User opens CabFair
    ↓
App loads unified account
    ↓
Check mode preference (last used mode)
    ↓
Display appropriate home screen (Driver or Rider)
    ↓
User can toggle modes at any time
```

#### 2. Switching to Driver Mode

```
User toggles to Driver Mode
    ↓
App checks driver approval status
    ↓
IF not approved:
    Show "Apply to Drive" onboarding
ELSE:
    Show Driver Mode home screen
    User taps "Go Online"
        ↓
    Location Service Canister
        ├─ Send: GPS coordinates every 10 seconds
        ├─ Convert to geohash (precision 6)
        ├─ Store: {userId, geohash, timestamp, mode: "driver", available: true}
        └─ Keep location fresh (30-second TTL)
```

#### 3. Passenger Requests Ride (in Rider Mode)

```
Passenger App → Ride Coordinator Canister
    ├─ Send: pickup (lat/lon), dropoff (lat/lon)
    ├─ Call Mapbox API: Get route, distance, duration, fare estimate
    ├─ Create ride request: {requestId, passengerId, pickup, dropoff, fare, timestamp}
    └─ Trigger matching algorithm

Ride Coordinator → Location Service
    ├─ Get passenger pickup geohash
    ├─ Query drivers: same cell + 8 adjacent cells
    ├─ Filter: available=true, online=true, mode="driver"
    ├─ Calculate haversine distance to top 5
    ├─ Sort by distance ASC
    ├─ Send ping to nearest driver
    └─ Wait 30s for accept/decline
```

#### 4. Driver Accepts (in Driver Mode)

```
Driver App → Ride Coordinator
    ├─ Driver sees: "New ride - 2 min away - $18 est"
    ├─ Clicks "Accept"
    ├─ Ride state: MATCHED
    ├─ Notify passenger: "Marcus accepted - ETA 2 min"
    ├─ Update driver availability: false
    └─ Start navigation: driver_location → pickup

Driver App (in Driver Mode)
    ├─ GPS updates every 3 seconds (live tracking)
    ├─ Passenger app polls every 5 seconds for driver location
    ├─ Driver arrives, clicks "Start Ride"
    ├─ Ride state: IN_PROGRESS
    ├─ Navigation updates: pickup → dropoff
    └─ Passenger sees live ETA
```

#### 5. Ride Complete

```
Driver App → Ride Coordinator
    ├─ Driver clicks "Complete Ride"
    ├─ Ride state: COMPLETED
    ├─ Calculate final fare (actual distance/time vs. estimate)
    ├─ Generate receipt breakdown
    ├─ Create blockchain proof: SHA256(receipt_data)
    └─ Store in Receipt Storage Canister

Ride Coordinator → Both Apps
    ├─ Display itemized receipt
    ├─ Mock Stripe payment (closed beta)
    └─ Log ride in history

Driver can now:
    - Go back online (Driver Mode)
    - Switch to Rider Mode if they need a ride
```

---

### GPS Management Strategy

**Challenge:** While ICP's 1-2 second block time is technically fast enough for 3-second GPS updates, there are practical reasons to use a hybrid approach:

1. **Cost Efficiency:** Updating GPS every 3 seconds = ~1,200 canister calls/hour/driver. For 100 drivers online, that's 120,000 calls/hour = high cycle costs
2. **Smoother Tracking:** Passengers expect smooth, live tracking (1-2 second updates), not jumpy 3-second intervals
3. **Battery Life:** Constant HTTPS requests from mobile app drain battery faster than WebSocket connections
4. **Bandwidth:** ICP doesn't need exact GPS coordinates every 3 seconds - just approximate location (geohash) for matching

**Solution: Hybrid Architecture**

**Real-Time GPS (Off-Chain):**

```
Driver App (sends every 1-2 seconds via WebSocket)
    ↓ 
[GPS Aggregation Service] ← Lightweight WebSocket server
    ↓ (Aggregates to geohash every 10-30 seconds)
[ICP Location Service Canister]
    └─ Store: {userId, geohash, timestamp, mode: "driver"}
```

**Benefits:**
- Passenger sees smooth tracking (1-2 second updates via WebSocket) - better UX
- ICP only stores geohash snapshots every 10-30 seconds - low cost
- Real-time matching still works (30-second geohash updates sufficient for finding nearby drivers)
- Better battery life on driver's phone

**Data Stored On-Chain:**
- Current driver geohash (ephemeral, deleted when offline)
- Ride start/end GPS coordinates (proof of pickup/dropoff)
- GPS trace hash (full trace stored off-chain for disputes)

**Data Stored Off-Chain:**
- Full GPS trace (S3 or IPFS)
- Real-time driver locations (Redis cache, 30-second TTL)

---

### Payment Architecture (Crypto-Ready Design)

**Phase 1 (Closed Beta): Mock Payments**

```
Passenger clicks "Request Ride"
    ↓
Ride Coordinator calculates fare
    ↓
Mock Stripe: "Processing payment... ✓ Paid"
    ↓
Driver sees: "You earned $15.40 - Mock payout"
```

**Phase 3 (Real Payments): Stripe Connect**

```
Passenger card charged via Stripe
    ↓
Stripe Connect splits payment instantly:
    ├─ 77% → Driver's bank account (ACH, 1-2 days)
    ├─ 10% → Platform operating account
    ├─ 8%  → Insurance reserve account
    └─ 5%  → Taxes/fees account
    ↓
Receipt stored on-chain with proof
```

**Future (Phase 4): Crypto Migration Path**

```
Driver profile includes:
    ├─ stripeConnectId (for fiat payouts)
    └─ icpWallet (hidden, generated automatically)

Driver settings:
    "Get paid in: [💵 Bank Account] or [₿ Crypto Wallet]"

If driver chooses crypto:
    ├─ Reveal ICP wallet address
    ├─ Earnings sent as ICP tokens
    ├─ Driver can cash out to exchange or hold
    └─ Platform fee used to buy governance tokens (FAIR)
```

**Key Design Decision:**
- Store all earnings in USD equivalent (universal unit)
- Payment method is just a "cash-out preference"
- Allows gradual migration (some drivers fiat, some crypto)
- Abstract payment interface in canisters NOW for easy future swap

---

### Security & Privacy

**Data Classification:**

**Never Store On-Chain (PII):**
- SSN, driver's license numbers, criminal records
- Full GPS traces (just hashes)
- Credit card details (Stripe handles)
- Passenger/driver personal addresses

**Store On-Chain (Non-PII):**
- User IDs (hashed or pseudonymous)
- Background check status (approved: true/false, timestamp)
- Ride receipts (with PII removed)
- GPS coordinate hashes
- Payment amounts and breakdowns
- Current mode state (driver/rider)

**Encryption:**
- All API calls use HTTPS/TLS
- Sensitive data encrypted at rest (Stripe, Checkr)
- ICP canister storage uses secure enclave

**Authentication:**
- Use Internet Identity or NFID (decentralized auth)
- No passwords stored
- Session tokens expire after 24 hours
- Single session across both modes

**FCRA Compliance:**
- Background check data never disclosed to drivers
- Adverse action notices sent if rejected
- No specific rejection reason (just "not approved")

---

## 🛡️ Quality Standards

### Code Quality Requirements

**TypeScript Standards:**
- ✅ Strict mode enabled (`"strict": true` in tsconfig)
- ✅ No `any` types (use `unknown` and type guards)
- ✅ All functions have explicit return types
- ✅ Props interfaces defined for all components

**Architecture Patterns:**
- ✅ Thin controllers - logic in services/canisters only
- ✅ No business logic in React components (keep them presentational)
- ✅ Single responsibility - one function does one thing
- ✅ DRY principle - no copy-paste code
- ✅ Mode state managed centrally (React Context)

**Error Handling:**
- ✅ Explicit error types (no generic `Error`)
- ✅ All canister calls wrapped in try-catch
- ✅ User-friendly error messages ("Couldn't connect to server" not "Network error 500")
- ✅ Errors logged to Sentry for debugging

**Testing Requirements:**
- ✅ 80% coverage minimum on critical paths:
  - Matching algorithm
  - Fare calculation
  - Payment flow
  - Receipt generation
  - Mode switching logic
- ✅ Unit tests for all utility functions
- ✅ Integration tests for canister→canister calls
- ✅ Manual testing checklist before each TestFlight build

---

### Design Quality Requirements

**No Placeholder Content:**
- ❌ "Lorem ipsum" text
- ❌ Stock photos (use real driver/passenger photos from team)
- ❌ Fake data in production (test mode clearly labeled)

**Accessibility Verified:**
- ✅ VoiceOver tested on all screens
- ✅ Color contrast checked (use tool: Stark or Color Oracle)
- ✅ Touch targets minimum 44x44pt
- ✅ All images have alt text
- ✅ Mode toggle clearly announced to screen readers

**Performance Benchmarks:**
- ✅ App launch time: <3 seconds
- ✅ Screen transitions: <300ms
- ✅ Map rendering: <1 second
- ✅ Canister calls: <2 seconds (p95)
- ✅ Mode switching: <300ms

---

### What This Project Will NOT Accept

**Banned Practices:**
- ❌ Skipping TypeScript types ("I'll add them later")
- ❌ Commented-out code ("might need this")
- ❌ Console.log() in production code (use proper logging)
- ❌ Hardcoded values (API keys, addresses in code)
- ❌ Copy-paste from Stack Overflow without understanding
- ❌ "Works on my phone" (must test on real iOS 14 device)
- ❌ Deploying with known bugs ("we'll fix in next release")
- ❌ Confusing mode states (users must always know which mode they're in)

**Quality Gates:**
- 🚫 No merge to main without code review (even solo dev - use AI review)
- 🚫 No TestFlight build without manual testing checklist complete
- 🚫 No "beta" tag as excuse for poor UX
- 🚫 No launching Phase 2 without all 3 metrics validated

---

## 💰 Budget & Constraints

### Phase 1: Closed Beta Budget (Mar-Jul 2026)

**Development Tools & Services:**

| Item | Cost | Notes |
|------|------|-------|
| Apple Developer Account | $99/year | Required for TestFlight |
| ICP Cycles | ~$100/month × 5 months = $500 | Canister compute/storage |
| Mapbox API | $0/month | Free tier: 50K map loads, 100K tiles |
| Checkr Test Account | $0/month | Sandbox mode for testing |
| Stripe Test Mode | $0/month | No fees in test mode |
| Sentry (Error Tracking) | $0/month | Free tier: 5K events/month |
| Domain Name | $12/year | cabfair.com or similar |
| **Subtotal (Bootstrap)** | **~$611** | **Bare minimum** |

**Optional Contractor Help:**

| Scenario | Cost | When Needed |
|----------|------|-------------|
| React Native consultant | $75/hour × 20 hours = $1,500 | If stuck on Mapbox integration or mode switching |
| Motoko/ICP consultant | $100/hour × 10 hours = $1,000 | If canister architecture needs review |
| UI/UX designer | $500 flat | If design needs professional polish |
| **Subtotal (With Help)** | **~$3,000** | **Budget for getting unstuck** |

**Total Phase 1 Budget:**
- **Minimum:** $611 (bootstrap, DIY everything)
- **Realistic:** $1,500-2,500 (hire help when stuck)
- **Maximum:** $4,000 (contractor-heavy)

**Your Approach:** Start with $611, hire contractors as needed (max $4K)

---

### Phase 2: Fundraising & Licensing Budget (Aug 2026-Feb 2027)

**Capital Needed for Arlington, VA Launch:**

| Category | Amount | Notes |
|----------|--------|-------|
| TNC Insurance | $300K-450K/year | Commercial TNC master policy |
| Legal & Regulatory | $50K-75K | Attorney, VA TNC license, entity setup |
| Background Checks | $30 × 100 drivers = $3K | Checkr at scale |
| Operating Reserve | $50K | 3 months runway (salaries, servers) |
| Marketing | $20K-30K | Driver/passenger acquisition |
| Platform Development | $25K-50K | Contractors for scaling features |
| Contingency | $50K | Unexpected costs |
| **Total Fundraise Target** | **$500K-700K** | **Seed round** |

**Use of Funds:**
- Year 1: Insurance ($350K) + Legal ($60K) + Operations ($90K)
- Burn rate: ~$40K-50K/month
- Runway: 12-15 months to profitability

---

### Phase 3: 100-Ride Test Budget (Apr-Jun 2027)

**Ongoing Monthly Costs:**

| Item | Amount | Notes |
|------|--------|-------|
| Insurance (prorated) | ~$30K/month | $350K/year ÷ 12 |
| ICP Cycles | $500-1K/month | Higher usage with real rides |
| Mapbox API | $200-500/month | 1,000-5,000 rides/month |
| Stripe Fees | 2.9% + $0.30 per ride | Passed through to riders |
| Customer Support | $2K/month | Part-time support person |
| **Total Monthly Burn** | **~$33K-35K/month** | |

**For 100-ride test (3 months):**
- Total cost: ~$100K-110K
- Revenue (if 10% take on $20 avg ride): 100 rides × $2 = $200 (negligible)
- **Net burn: $100K for validation**

---

### Timeline Summary with Budget

| Phase | Duration | Budget | Outcome |
|-------|----------|--------|---------|
| Phase 1: Closed Beta | Mar-Jul 2026 (5 months) | $600-4K | Tech validated, 3 metrics proven |
| Phase 2: Fundraising | Aug-Oct 2026 (3 months) | $0 (your time) | $500K-700K raised |
| Phase 2: Licensing | Nov 2026-Feb 2027 (4 months) | $75K (legal/setup) | TNC license approved |
| Phase 3: Launch Prep | Mar 2027 (1 month) | $35K | Drivers onboarded, go-live |
| Phase 3: 100-Ride Test | Apr-Jun 2027 (3 months) | $100K | Economics validated |
| **TOTAL TO 100 RIDES** | **15 months** | **$600K-780K** | **Ready to scale** |

---

## 🚨 Risk Assessment

### Critical Risks

| Risk | Probability | Impact | Mitigation Strategy |
|------|------------|--------|---------------------|
| Insurance denial for Phase 3 | Medium | Fatal | Pre-vet brokers in Phase 2, have backup options |
| Regulatory shutdown | Low (if licensed) | Fatal | Hire TNC attorney before Phase 3, don't operate without license |
| Can't raise $500K-700K | Medium | Pivot | Use Phase 1 data to de-risk, consider smaller market |
| Poor user retention (<50%) | Medium | High | User interviews, rapid iteration, focus on UX |
| Mapbox API failure | Low | High | Build fallback to Google Maps, cache map tiles |
| Driver background check rejections | Low | Medium | Over-recruit (20 signups for 10 approved) |
| Geohash matching too slow | Medium | High | Optimize canister, use Rust for performance |
| React Native performance issues | Low | Medium | Profile early, optimize map rendering |
| Data breach / privacy violation | Low | Fatal | Security audit, never store PII on-chain |
| **Mode confusion (users lost)** | **Medium** | **High** | **Clear visual design, persistent mode indicator** |

---

### Technical Risks

**ICP-Specific Risks:**
- Block time too slow for matching: Mitigate with off-chain GPS aggregation
- Cycle costs higher than expected: Monitor usage, optimize canister calls
- Canister upgrade failure: Test upgrades on testnet, have rollback plan
- Agent-js bugs in React Native: Use latest stable version, have fallback HTTP calls

**Mobile-Specific Risks:**
- iOS version fragmentation: Test on iOS 14, 15, 16, 17
- GPS accuracy issues: Require "always allow location" permission, handle drift
- Background location drain battery: Optimize update frequency, warn users
- TestFlight 90-day limit: Plan upgrade cadence, move to App Store before expiry

**Unified App Risks:**
- Mode confusion: Users unsure if in Driver or Rider mode
  - **Mitigation:** Persistent mode indicator, color-coded UI
- Accidental mode switching: User taps toggle by mistake
  - **Mitigation:** Confirmation dialog if switching while ride in progress
- State management complexity: Mode state getting out of sync
  - **Mitigation:** Single source of truth (React Context), comprehensive testing

---

### Market Risks

**Competition:**
- Uber/Lyft price matching: Our advantage is transparency, not just price
- Regulatory lobbying against us: Partner with driver advocacy groups for political support
- Driver loyalty to incumbents: Emphasize 70% earnings increase, recruit frustrated drivers first

**Network Effects:**
- Cold start problem: Solve with closed beta (known network), then incentivize early adopters
- Chicken-and-egg (no drivers without riders): Launch in high-density area (DC/Arlington), focus on nightlife use case

---

## ✅ MVP Definition of Done

**The closed beta is COMPLETE and ready for Phase 2 when:**

### Technical Validation:
- ✅ All 5 core features are functional (unified account, onboarding, matching, navigation, receipt)
- ✅ Mode switching works flawlessly (<300ms, no state loss)
- ✅ Zero critical bugs (no crashes, payment failures, data loss, mode confusion)
- ✅ App works reliably on iPhone (iOS 14+)
- ✅ Canisters deployed to ICP mainnet (not just testnet)
- ✅ All 3 metrics validated:
  - ✅ 95%+ ride matching in <15 seconds (20+ rides)
  - ✅ 95%+ navigation success without assistance (20+ rides)
  - ✅ 8+ active drivers (3+ rides each) + 15+ active riders (2+ rides each)

### User Validation:
- ✅ Drivers say: "I would use this with real money" (80%+ positive)
- ✅ Riders say: "I would use this instead of Uber" (70%+ positive)
- ✅ At least 3 drivers request: "When can I start earning for real?"
- ✅ Users understand mode switching: "I know when I'm driving vs. riding" (100%)

### Documentation:
- ✅ Technical architecture documented
- ✅ Deployment runbook created
- ✅ Known issues log maintained
- ✅ User feedback synthesized

### Business Validation:
- ✅ Pitch deck created with closed beta data
- ✅ Financial model updated with actual costs
- ✅ TNC attorney consulted (know licensing path)
- ✅ Insurance broker contacted (know coverage options)

### Go/No-Go Decision:
- ✅ Founder confidence: "This is worth $500K+ investment"
- ✅ Data proves: Matching works, drivers want it, riders will use it, mode switching is intuitive
- ✅ Path to Phase 3 is clear (fundraising plan, city choice, timeline)

---

## 📋 Next Steps

### After PRD Approval

**Immediate (Week 1):**
1. **Review and approve this PRD** - Make any final adjustments
2. **Create Technical Design Document (Part III)** - Detailed architecture, API specs, database schemas, mode management
3. **Set up development environment:**
   - Install dfx (ICP CLI)
   - Set up React Native environment
   - Create GitHub repo
   - Configure CI/CD

**Phase 1 Kickoff (Week 2-3):**
4. **Build Week 1-2:** Unified account system, mode toggle, basic canisters
5. **Build Week 3-4:** Driver/passenger profiles, mode-aware features, Checkr integration
6. **Build Week 5-6:** Matching algorithm (mode filtering), geohash indexing
7. **Build Week 7-8:** Mapbox navigation, receipt generation

**Testing & Launch (Week 9-17):**
8. **Internal testing** (you + 1-2 tech friends)
9. **Recruit beta users** (8 drivers, 15 riders from DC network)
10. **Onboard users** (background checks, training on mode switching)
11. **Execute 20+ test rides** over 4-6 weeks
12. **Collect feedback**, iterate rapidly
13. **Evaluate metrics**, prepare pitch deck

**Transition to Phase 2 (Week 18+):**
14. **If metrics pass:** Start fundraising (Aug-Oct 2026)
15. **If metrics fail:** Iterate 2-4 more weeks, then reassess

---

## 📞 Support & Questions

### During Development:
- ICP Developer Forum: https://forum.dfinity.org/
- React Native Discord: Active community for troubleshooting
- Mapbox Support: Excellent documentation + support tickets

### For PRD Questions:
- This is a living document - update as you learn
- Version control PRD changes in Git
- Review quarterly with any advisors/mentors

---

## 🎉 Vision: Beyond the MVP

### If Phase 1-3 succeed, CabFair becomes:

**Short-Term (Year 1):**
- Validated model in Arlington/DC metro
- 50-100 active drivers earning 70%+ more
- 500-1,000 riders saving 20-30% on rides
- Proof that transparent, fair rideshare works
- Proof that unified app (driver + rider) works

**Medium-Term (Year 2):**
- Governance token launch (FAIR)
- Drivers become platform stakeholders
- Expand to 3-5 cities (Denver, Austin, Phoenix)
- DAO for platform decisions (fee structure, policies)
- Some users exclusively drive, some exclusively ride, many do both

**Long-Term (Year 3-5):**
- 10-20 cities nationwide
- Driver-owned cooperative model
- Full crypto payment option (optional)
- Industry standard for transparency
- Force Uber/Lyft to increase driver pay (even if they don't switch)

### Ultimate Impact:
- Prove that gig workers deserve fair pay + ownership
- Demonstrate blockchain's real-world utility (not just speculation)
- Create a template for other platform cooperatives (food delivery, task services)
- **Show that a unified app can serve both sides of the marketplace efficiently**

**The Mission:** *"Make rideshare fair for everyone - drivers earn more, passengers pay less, and everyone knows exactly where their money goes."*

---

## 📚 Appendices

### Appendix A: Key Research Findings

**Economic Data:**
- Current platform take rates: 40-65% (up from 10-25% historically)
- Driver net earnings: $4-6 per $20 ride after expenses
- Opportunity: 30-35% savings possible with transparent model

**Insurance Requirements:**
- Period 1 (App On): $50K/$100K/$30K + $200K excess
- Periods 2&3 (En Route/In Vehicle): $1M liability + $1M UM/UIM
- Estimated cost: $300K-450K/year for Arlington, VA

**Background Checks:**
- Industry standard: Checkr, HireRight
- Required checks: SSN, criminal (7 years), MVR (7 years), sex offender registry
- Timeline: 3-7 business days
- Cost: $30-50 per driver

**Technical Benchmarks:**
- GPS update frequency: Every 3-5 seconds (off-chain)
- Geohash precision: Level 6 (~1.2km cells)
- Matching target: <15 seconds (competitive with Uber/Lyft)
- ICP block time: ~1-2 seconds (too slow for real-time, hence hybrid architecture)

---

### Appendix B: Competitive Landscape

**Current Players:**
- **Uber:** Dominant market share, 40-65% take rate, opaque pricing
- **Lyft:** Secondary player, "70% guarantee" (misleading - calculated after fees)
- **Traditional Taxis:** Regulated, declining market share, high costs
- **Other TNCs:** Alto (employee drivers), Wingz (scheduled only) - niche players

**CabFair's Differentiation:**
1. **Transparency:** Only platform showing full fare breakdown
2. **Fair Economics:** 10% take vs. 40-65%
3. **Blockchain Proof:** Immutable receipts prove fairness
4. **Future Governance:** Drivers will own/govern platform (Phase 3)
5. **Unified Experience:** Single app for both driving and riding (like early Uber)

---

### Appendix C: Regulatory Summary

**Federal Requirements:**
- FCRA compliance for background checks
- ADA compliance (future accessibility features)
- Data privacy: CCPA (California), GDPR (if international)

**Virginia (Arlington) Requirements:**
- TNC registration with state
- Commercial insurance certificates filed
- Background check standards met
- Annual renewals and reporting

**Washington DC (Adjacent Market):**
- DFHV (Department For-Hire Vehicles) registration
- Stricter enforcement than VA
- Higher insurance costs
- Airport-specific permits (DCA/IAD)

**Recommended Approach:**
- Launch in Arlington (lighter regulation)
- Serve DC passengers via VA-based drivers
- Expand to DC proper once validated

---

### Appendix D: Technology Learning Resources

**ICP Development:**
- Official Docs: https://internetcomputer.org/docs
- Motoko Language Guide: https://internetcomputer.org/docs/current/motoko/main/motoko
- Developer Forum: https://forum.dfinity.org/
- Dacade Free Course: https://dacade.org/communities/icp

**React Native + ICP:**
- @dfinity/agent docs: https://agent-js.icp.xyz/
- ICP Mobile Examples: https://github.com/dfinity/examples
- React Native Docs: https://reactnative.dev/

**Mapbox Integration:**
- Navigation SDK: https://docs.mapbox.com/ios/navigation/
- Directions API: https://docs.mapbox.com/api/navigation/directions/
- Geocoding API: https://docs.mapbox.com/api/search/geocoding/

**Background Checks:**
- Checkr API Docs: https://docs.checkr.com/
- FCRA Compliance Guide: https://www.ftc.gov/business-guidance/resources/using-consumer-reports-what-employers-need-know

---

## 📝 Document History

### Version 1.2 - January 25, 2026

**CORRECTION: GPS Block Time Explanation**
- ✅ Fixed incorrect statement that ICP block time (1-2s) is "too slow" for GPS updates (3s)
- ✅ Clarified that hybrid architecture is needed for cost efficiency, battery life, and UX - not speed
- ✅ Updated GPS update frequency from 3 seconds to 1-2 seconds for smoother tracking
- ✅ Corrected geohash update interval explanation (10-30 seconds instead of 10 seconds)

### Version 1.1 - January 23, 2026

**MAJOR REVISION: Unified App Architecture**
- ✅ Corrected from two separate apps to single unified app
- ✅ Added mode toggle (Driver Mode / Rider Mode)
- ✅ Updated all wireframes to show unified interface
- ✅ Revised technical architecture for mode management
- ✅ Added mode-specific risks and mitigations
- ✅ Updated user journeys to reflect mode switching
- ✅ Clarified that users can be both drivers and riders
- ✅ Added mode state to success criteria

### Version 1.0 - January 21, 2026
- Initial PRD created based on comprehensive Q&A
- Closed beta scope defined (DC → Arlington launch path)
- 3-phase timeline established (15 months to 100 rides)
- Budget: $600K-780K total, $600-4K for Phase 1
- Success metrics defined (matching, navigation, ecosystem fertility)
- Technical architecture: React Native + ICP hybrid model
- Payment strategy: Fiat (Stripe) with crypto migration path
- Governance token planned for Phase 3 (Year 2)

**Next Review:** After closed beta completion (July 2026)

---

## ✍️ Approval Signatures

**Created By:** CabFair Founder  
**Date:** January 25, 2026  
**Status:** ✅ **Ready for Technical Design Document (Part III)**

**Approvals Required:**
- ☐ Founder Review & Approval
- ☐ Technical Advisor Review (if applicable)
- ☐ Legal Counsel Consultation (before Phase 2)

---

## 🔑 Quick Reference

### Key Contacts:
- **TNC Insurance Brokers:** American Business Insurance (ABI), Risk Placement Services (RPS)
- **Background Checks:** Checkr (https://checkr.com)
- **Legal (TNC):** [To be identified in Phase 2]
- **ICP Development:** DFINITY Developer Forum

### Critical Dates:
- **Mar 2026:** Phase 1 kickoff (closed beta development)
- **Jul 2026:** Phase 1 complete, metrics evaluation
- **Aug-Oct 2026:** Fundraising ($500K-700K)
- **Nov 2026:** TNC license application, travel begins
- **Mar 2027:** Return from travel, driver recruitment
- **Apr-Jun 2027:** 100-ride test in Arlington, VA

### Emergency Contacts:
- **Founder:** [Your contact]
- **Technical Support:** ICP Discord, React Native Discord
- **Legal Issues:** [TNC attorney - TBD]

---

**This PRD is a living document. Update it as you learn from users, technical discoveries, and market feedback. Version control all changes in Git.**

---

## 🚀 You're ready to build!

**Next step: Create the Technical Design Document (Part III) with unified app architecture.**

**Key focus areas for TDD:**
- Mode state management (React Context)
- Mode-aware canister logic
- Unified UI component library
- Mode switching animations and transitions
- Testing strategy for dual-mode functionality
