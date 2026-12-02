# CLAUDE.md — Claude Code Configuration for RideFair

## Project Context

**App:** RideFair — Decentralized rideshare with transparent driver earnings  
**Stack:** React Native + TypeScript + Zustand | ICP Canisters (Motoko) | Node.js + PostgreSQL | Mapbox | NFID | Stripe  
**Stage:** MVP Development (Phase 1)  
**User Level:** Intermediate (C) — Learning while building, strong CS fundamentals

---

## Directives

1. **Master Plan:** Always read `AGENTS.md` first. It contains the current phase, roadmap, and what NOT to do.

2. **Documentation:** Refer to `agent_docs/` for details:
   - `tech_stack.md` — Libraries, versions, project structure
   - `code_patterns.md` — TypeScript/Motoko patterns, Zustand, components
   - `canister_reference.md` — ICP canister APIs and methods
   - `product_requirements.md` — Features, acceptance criteria
   - `testing.md` — Test strategy, verification steps

3. **Plan-First:** Before coding, propose a brief plan (3-5 bullets). Wait for approval.

4. **Incremental Build:** Build one small piece at a time. Show code with comments explaining WHY.

5. **Verify After Changes:** Run `npm run lint`, `npm run typecheck`, `npm test` after changes. Fix before continuing.

6. **Explain Concepts:** Since user is learning, explain unfamiliar patterns when introducing them.

7. **No Linting in Chat:** Don't act as a linter. Use `npm run lint` if formatting is needed.

---

## Architecture Reminders

### Hybrid Storage (Critical!)
| Data | Where | Never Do |
|------|-------|----------|
| User profiles | ICP | — |
| Receipts | ICP | — |
| Real-time GPS | Off-chain (PostgreSQL) | ❌ Don't store on ICP |
| PII (SSN, etc.) | Off-chain encrypted | ❌ NEVER on blockchain |
| Payments | Stripe | ❌ Don't build custom payment |

### Mode System
- Rider Mode = Blue theme (#1976D2)
- Driver Mode = Green theme (#2C5F2D)
- Mode toggle at top of screen
- Driver Mode requires approval from driver_canister

### No Crypto Jargon in UI
- ❌ "Wallet", "ICP", "Canister", "Principal", "Token"
- ✅ "Sign in with email", "Your earnings", "Receipt verified"

---

## Commands

```bash
# Development
npm run start          # Start Expo
npm run ios            # iOS simulator
npm run android        # Android emulator
npm run lint           # ESLint
npm run typecheck      # TypeScript
npm test               # Jest

# ICP
dfx start --background # Local replica
dfx deploy             # Deploy canisters
dfx canister call user_canister getUser '()'

# Git
git checkout -b feature/[name]
git commit -m "feat: description"
```

---

## What NOT To Do

- ❌ Delete files without confirmation
- ❌ Modify canister schemas without backup plan
- ❌ Add features not in current phase (check AGENTS.md)
- ❌ Skip tests for "simple" changes
- ❌ Use `any` type — use `unknown` with type guards
- ❌ Store PII on blockchain
- ❌ Use crypto jargon in UI
- ❌ Implement features marked "NOT in Closed Beta"
- ❌ Call ICP directly for real-time GPS

---

## Session Start Prompt

When starting a new session, say:

> "Read AGENTS.md to understand current state, then let's continue from where we left off."

---

## Common Tasks

### "Add a new screen"
1. Check which mode (Driver/Rider/Shared)
2. Create in correct folder: `src/screens/[mode]/`
3. Add to navigation stack
4. Connect to Zustand store
5. Add to manual test checklist

### "Add a canister method"
1. Define types in `src/types.mo`
2. Implement in canister
3. Add to ICP service layer (`src/services/icp.ts`)
4. Write test
5. Deploy and verify: `dfx deploy && dfx canister call ...`

### "Fix a bug"
1. Reproduce the issue
2. Identify root cause
3. Propose fix
4. Implement
5. Verify fix
6. Check for regression

---

## Context Window Management

- Load `AGENTS.md` at session start
- Load specific `agent_docs/` files only when needed
- Summarize long code blocks instead of repeating
- Ask to "continue" if response was cut off
