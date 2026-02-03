# Tech Stack & Tools — CabFair MVP

## Overview

CabFair uses a **hybrid architecture**: ICP blockchain for trust/transparency, off-chain services for real-time performance.

---

## Frontend — React Native

### Core Stack
| Package | Version | Purpose |
|---------|---------|---------|
| react-native | 0.73+ | Mobile framework |
| typescript | 5.x | Type safety (strict mode) |
| expo | ~50.x | Development tooling |
| zustand | 4.x | State management |
| @react-navigation/native | 6.x | Navigation |
| react-native-maps | 1.x | Map display |
| @rnmapbox/maps | 10.x | Mapbox Navigation SDK |
| react-native-geolocation-service | 5.x | GPS tracking |
| @dfinity/agent | 0.20+ | ICP canister calls |
| @nfid/react-native | latest | Authentication |

### Project Structure
```
cabfair-app/
├── App.tsx                    # Entry point
├── app.json                   # Expo config
├── package.json
├── tsconfig.json
│
├── src/
│   ├── navigation/
│   │   ├── AppNavigator.tsx   # Root navigator
│   │   ├── DriverStack.tsx    # Driver mode screens
│   │   └── PassengerStack.tsx # Rider mode screens
│   │
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   └── SignupScreen.tsx
│   │   ├── shared/
│   │   │   ├── ProfileScreen.tsx
│   │   │   ├── SettingsScreen.tsx
│   │   │   ├── HistoryScreen.tsx
│   │   │   └── ReceiptScreen.tsx
│   │   ├── passenger/
│   │   │   ├── HomeScreen.tsx      # "Where to?"
│   │   │   ├── RequestScreen.tsx   # Confirm ride
│   │   │   ├── WaitingScreen.tsx   # Finding driver
│   │   │   └── TrackingScreen.tsx  # Live tracking
│   │   └── driver/
│   │       ├── HomeScreen.tsx      # Go Online button
│   │       ├── RequestScreen.tsx   # Incoming ride
│   │       ├── NavigationScreen.tsx # To pickup
│   │       └── ActiveRideScreen.tsx # To dropoff
│   │
│   ├── components/
│   │   ├── Map.tsx              # Mapbox wrapper
│   │   ├── DriverMarker.tsx
│   │   ├── RoutePolyline.tsx
│   │   ├── ModeToggle.tsx       # Driver/Rider switch
│   │   └── FareBreakdown.tsx    # Receipt display
│   │
│   ├── store/
│   │   ├── useStore.ts          # Main Zustand store
│   │   ├── useUserStore.ts      # User state
│   │   ├── useRideStore.ts      # Ride state
│   │   └── useDriverStore.ts    # Driver state
│   │
│   ├── services/
│   │   ├── icp.ts               # Canister calls
│   │   ├── location.ts          # GPS handling
│   │   ├── mapbox.ts            # Mapbox API
│   │   ├── websocket.ts         # GPS streaming
│   │   └── notifications.ts     # Firebase FCM
│   │
│   ├── types/
│   │   └── index.ts             # TypeScript types
│   │
│   └── utils/
│       ├── geohash.ts
│       └── distance.ts
│
└── declarations/                # Auto-generated ICP interfaces
    ├── user_canister/
    ├── driver_canister/
    ├── location_canister/
    ├── ride_canister/
    └── payment_canister/
```

### Setup Commands
```bash
# Create project
npx create-expo-app cabfair-app --template expo-template-blank-typescript

# Install core dependencies
npm install zustand @react-navigation/native @react-navigation/native-stack
npm install react-native-screens react-native-safe-area-context
npm install @rnmapbox/maps react-native-geolocation-service
npm install @dfinity/agent @dfinity/principal @dfinity/candid

# Install dev dependencies
npm install -D @types/react @types/react-native eslint prettier
```

---

## Backend — ICP Canisters (Motoko)

### Canister Architecture
```
┌─────────────────────────────────────────────────────────┐
│                    ICP Mainnet                          │
├─────────────────────────────────────────────────────────┤
│  user_canister     │  Profiles, auth, mode state       │
│  driver_canister   │  Driver data, approval, vehicles  │
│  location_canister │  Geohash index, matching algo     │
│  ride_canister     │  State machine, fare calculation  │
│  payment_canister  │  Settlement, blockchain proofs    │
└─────────────────────────────────────────────────────────┘
```

### Project Structure
```
cabfair-canisters/
├── dfx.json                 # DFX configuration
├── canister_ids.json        # Deployed canister IDs
│
├── src/
│   ├── types.mo             # Shared types (FareBreakdown, etc.)
│   │
│   ├── user_canister/
│   │   └── main.mo
│   │
│   ├── driver_canister/
│   │   └── main.mo
│   │
│   ├── location_canister/
│   │   └── main.mo
│   │
│   ├── ride_canister/
│   │   └── main.mo
│   │
│   └── payment_canister/
│       └── main.mo
│
└── test/
    └── *.test.mo            # Motoko tests
```

### DFX Configuration
```json
{
  "canisters": {
    "user_canister": {
      "main": "src/user_canister/main.mo",
      "type": "motoko"
    },
    "driver_canister": {
      "main": "src/driver_canister/main.mo",
      "type": "motoko"
    },
    "location_canister": {
      "main": "src/location_canister/main.mo",
      "type": "motoko"
    },
    "ride_canister": {
      "main": "src/ride_canister/main.mo",
      "type": "motoko"
    },
    "payment_canister": {
      "main": "src/payment_canister/main.mo",
      "type": "motoko"
    }
  },
  "defaults": {
    "build": {
      "packtool": ""
    }
  },
  "version": 1
}
```

### Setup Commands
```bash
# Install DFX
sh -ci "$(curl -fsSL https://internetcomputer.org/install.sh)"

# Create project
dfx new cabfair-canisters --type motoko

# Start local replica
dfx start --background

# Deploy locally
dfx deploy

# Deploy to mainnet
dfx deploy --network ic
```

---

## Off-Chain Service — GPS Aggregator

### Stack
| Package | Purpose |
|---------|---------|
| express | HTTP server |
| ws | WebSocket server |
| pg | PostgreSQL client |
| ngeohash | Geohash encoding |

### Project Structure
```
gps-aggregator/
├── package.json
├── server.js           # Main entry point
├── src/
│   ├── websocket.js    # WebSocket handler
│   ├── database.js     # PostgreSQL queries
│   ├── geohash.js      # Geohash utilities
│   └── icp-sync.js     # Sync to ICP canisters
└── .env.example
```

### Database Schema
```sql
CREATE TABLE driver_locations (
  driver_id TEXT PRIMARY KEY,
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  geohash TEXT NOT NULL,
  is_available BOOLEAN NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Auto-delete stale locations (30-second TTL)
CREATE INDEX idx_updated_at ON driver_locations(updated_at);
```

### Deployment
- **Platform:** Railway.app (free tier covers MVP)
- **Database:** Railway PostgreSQL add-on
- **Cost:** $0-5/month for MVP scale

---

## Third-Party Services

### Mapbox
- **Directions API:** Route calculation
- **Navigation SDK:** Turn-by-turn guidance
- **Geocoding API:** Address autocomplete
- **Pricing:** Free tier (100K requests/month)

### Stripe
- **Phase 1:** Test mode (mock payments)
- **Phase 3:** Stripe Connect (real payments)
- **Pricing:** 2.9% + $0.30 per transaction

### Checkr
- **Purpose:** Background checks for drivers
- **Checks:** SSN, criminal (7yr), MVR (7yr), sex offender
- **Cost:** $30-50 per driver
- **Timeline:** 3-7 business days

### Firebase
- **Purpose:** Push notifications
- **Pricing:** Free tier (10K notifications/month)

### NFID
- **Purpose:** ICP authentication (email-based)
- **Pricing:** Free

---

## Development Environment

### Required Tools
| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 20.x LTS | JavaScript runtime |
| npm | 10.x | Package manager |
| DFX | 0.15+ | ICP development |
| Xcode | 15+ | iOS builds |
| VS Code / Cursor | Latest | IDE |

### Recommended VS Code Extensions
- ESLint
- Prettier
- TypeScript + JavaScript
- Motoko (dfinity.vscode-motoko)
- React Native Tools

### Environment Variables
```bash
# .env.local (React Native)
EXPO_PUBLIC_ICP_HOST=https://ic0.app
EXPO_PUBLIC_MAPBOX_TOKEN=pk.xxx
EXPO_PUBLIC_GPS_WEBSOCKET_URL=wss://your-app.railway.app

# .env (GPS Aggregator)
DATABASE_URL=postgres://...
ICP_HOST=https://ic0.app
USER_CANISTER_ID=xxxxx-xxxxx-xxxxx
LOCATION_CANISTER_ID=xxxxx-xxxxx-xxxxx
```

---

## Cost Summary (5 Months)

| Item | Monthly | Total |
|------|---------|-------|
| Cursor IDE | $20 | $100 |
| Apple Developer | $8 | $40 |
| ICP Cycles | $20-100 | $200 |
| Mapbox | $0-50 | $50 |
| Railway | $0-5 | $25 |
| Contractors (optional) | — | $500-750 |
| **Total** | — | **$915-1,165** |

Budget: $1,200-1,800 ✅

---

## Learning Resources

### ICP / Motoko
- [Dacade ICP Course](https://dacade.org/communities/icp) — Free, 8 hours
- [Motoko Language Guide](https://internetcomputer.org/docs/current/motoko/main/motoko)
- [DFINITY Forum](https://forum.dfinity.org/)

### React Native
- [Official Tutorial](https://reactnative.dev/docs/tutorial)
- [React Navigation Docs](https://reactnavigation.org/)
- [Zustand GitHub](https://github.com/pmndrs/zustand)

### Mapbox
- [React Native SDK](https://github.com/rnmapbox/maps)
- [Navigation SDK](https://docs.mapbox.com/ios/navigation/)
- [Directions API](https://docs.mapbox.com/api/navigation/directions/)
