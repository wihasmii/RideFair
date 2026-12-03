# Project Brief — RideFair MVP

## Product Vision

**One-liner:** RideFair is a decentralized rideshare platform that reduces driver take rates from 40-65% to 10-20% through radical transparency and blockchain-verified receipts.

**Core Value Proposition:**
- **Drivers:** Keep the fare minus tax and a fixed insurance line (no platform cut)
- **Passengers:** Pay less while knowing drivers are paid fairly
- **Everyone:** Complete transparency — no hidden algorithms, no surprise fees

**Launch Goal:** Validate with 100 paid test rides in Arlington, VA

---

## Non-Negotiable Principles

### 1. Radical Transparency
Every receipt shows exactly where every dollar goes:
- Taxes (shown, not hidden)
- Insurance (shown, not hidden)
- Platform fee (shown, $0 — no platform cut)
- Driver earnings (shown, fare minus tax and insurance)

### 2. No Crypto Jargon
Users should NEVER see:
- ❌ "Wallet", "ICP", "Canister", "Principal"
- ❌ "Blockchain", "Token", "Gas fees"
- ❌ "Decentralized", "Web3"

Users SHOULD see:
- ✅ "Sign in with email"
- ✅ "Your earnings"
- ✅ "Receipt verified" (with optional "View proof" link)

### 3. Unified App Experience
- Single app for both drivers and riders
- Clear mode toggle: 🚗 DRIVE / 🧑 RIDE
- Visual distinction: Green (driver) vs Blue (rider)
- Anyone can be both — like early Uber

### 4. Privacy First
- NEVER store PII on blockchain (SSN, criminal records, addresses)
- On-chain: only pseudonymous IDs, approval status, receipts
- Off-chain encrypted: sensitive documents, personal details

---

## Quality Gates

### Before Every Commit
```bash
npm run lint        # ESLint must pass
npm run typecheck   # TypeScript strict mode
npm test            # All tests must pass
```

### Before Every PR
- [ ] Feature matches acceptance criteria from PRD
- [ ] No `any` types in TypeScript
- [ ] New code has tests (or documented reason why not)
- [ ] Works in both Driver and Rider modes
- [ ] No console.log statements (use proper logging)
- [ ] Styling matches design system

### Before Release
- [ ] All success metrics tracking implemented
- [ ] Error handling for all failure modes
- [ ] Tested on physical iOS and Android devices (not just simulators)
- [ ] Canister upgrades tested (stable storage works)

---

## Architecture Rules

### Data Storage Decision Tree
```
Is it PII (SSN, criminal records, home address)?
  → YES: Off-chain encrypted (NEVER on ICP)
  → NO: Continue...

Does it need blockchain proof of fairness?
  → YES: On ICP (receipts, approval status)
  → NO: Continue...

Is it real-time data (GPS, availability)?
  → YES: Off-chain (WebSocket + PostgreSQL)
  → NO: On ICP

Is it payment data?
  → YES: Stripe (PCI compliance)
```

### Canister Communication
```
Mobile App
    ↓ HTTPS
ICP Canisters ←→ Inter-canister calls
    ↓ (every 10-30 sec)
GPS Aggregator ←→ WebSocket (every 1-2 sec)
    ↓
PostgreSQL (30-sec TTL)
```

### Mode State Flow
```
User opens app
    ↓
Check user.role
    ↓
role === 'passenger' → Rider Mode only (no toggle)
role === 'driver' or 'both' → Show toggle
    ↓
User toggles to Driver Mode
    ↓
Check driver_canister.isApproved
    ↓
isApproved === false → Show error, stay in Rider Mode
isApproved === true → Switch to Driver Mode
```

---

## Coding Conventions

### TypeScript
- Strict mode enabled
- No `any` type — use `unknown` with type guards
- All functions have return types
- Interfaces for all data structures
- Enums for finite state (RideState, UserRole)

### React Native
- Functional components only
- Zustand for state (not Redux, not Context for complex state)
- StyleSheet.create for styles (not inline)
- SafeAreaView for all screens
- Minimum 44x44pt touch targets

### Motoko
- Result type for fallible operations
- Stable vars for persistent data
- Pre/post upgrade hooks for all canisters
- Comments explaining business logic

### Git
- Feature branches: `feature/description`
- Fix branches: `fix/description`
- Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`
- PR required for merge to `develop`
- `main` is production

---

## Key Commands

### Development
```bash
# Start everything
npm run start           # React Native
dfx start --background  # ICP replica
cd gps-aggregator && npm run dev  # GPS service

# Build & Deploy
dfx deploy              # Local canisters
dfx deploy --network ic # Mainnet canisters
cd frontend && npx expo run:ios        # iOS build
cd frontend && npx expo run:android    # Android build

# Testing
npm test                # Jest tests
dfx canister call user_canister getUser '()'  # Test canister
```

### Debugging
```bash
# View canister logs
dfx canister logs user_canister

# Check canister status
dfx canister status user_canister

# Get canister ID
dfx canister id user_canister
```

---

## Update Cadence

### This Document
- Update after major architecture decisions
- Update when conventions change
- Review monthly

### AGENTS.md
- Update "Current State" after each completed task
- Update roadmap checkboxes as features complete
- Add new "What NOT To Do" items as issues are discovered

### agent_docs/
- `tech_stack.md`: When dependencies change
- `code_patterns.md`: When new patterns are established
- `testing.md`: When test strategy evolves
- `product_requirements.md`: Rarely (only if PRD changes)

---

## Team Context

### Developer Profile
- **Level:** Intermediate (strong CS fundamentals, learning practical development)
- **Background:** Java experience, new to TypeScript/React Native/Motoko
- **Learning Style:** Needs concepts explained, appreciates code examples
- **Time:** 10-30 hours/week depending on phase

### AI Assistant Role
- Explain WHY, not just WHAT
- Provide working code examples
- Point out common pitfalls
- Suggest when to get contractor help
- Keep responses focused and actionable

### Communication Style
- Be concise but thorough
- Use code examples liberally
- Explain trade-offs
- Ask clarifying questions when needed
- Celebrate wins, learn from failures

---

## Success Looks Like

### Phase 1 Complete (Jul 2026)
- [ ] 20+ test rides completed
- [ ] 95%+ matching in <15 seconds
- [ ] 95%+ navigation without assistance
- [ ] 8 active drivers (3+ rides each)
- [ ] 15 active riders (2+ rides each)
- [ ] Zero critical bugs
- [ ] Users say "I'd use this for real money"

### Then What?
- Fundraising ($500K-700K)
- TNC license application
- Real payments (Stripe Connect)
- 100-ride test in Arlington (iOS + Android)
- Expand to DC proper
