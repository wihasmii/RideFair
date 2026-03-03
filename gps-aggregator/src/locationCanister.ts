/**
 * ICP Location Canister Client
 *
 * Syncs driver locations from PostgreSQL to the location_canister for
 * on-chain transparency and matching. Uses a dedicated aggregator identity
 * (not anonymous) — the location_canister validates msg.caller.
 *
 * Setup: On first run, call setAggregatorPrincipal with this identity's
 * principal. Run: dfx canister call location_canister setAggregatorPrincipal '(principal "YOUR_PRINCIPAL")'
 * The aggregator logs its principal at startup when ICP is configured.
 */

import { Actor, HttpAgent } from '@dfinity/agent';
import { IDL } from '@dfinity/candid';
import { Ed25519KeyIdentity } from '@dfinity/identity';
import { Principal } from '@dfinity/principal';
import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// Configuration
// ============================================================================

const ICP_REPLICA_URL = process.env.ICP_REPLICA_URL ?? 'http://127.0.0.1:4943';
const LOCATION_CANISTER_ID = process.env.LOCATION_CANISTER_ID ?? '';
const IDENTITY_PATH =
  process.env.AGGREGATOR_IDENTITY_PATH ?? path.join(process.cwd(), '.aggregator-identity.json');

// ============================================================================
// Identity
// ============================================================================

function loadOrCreateIdentity(): Ed25519KeyIdentity {
  try {
    const data = fs.readFileSync(IDENTITY_PATH, 'utf-8');
    const parsed = JSON.parse(data);
    return Ed25519KeyIdentity.fromJSON(JSON.stringify(parsed));
  } catch {
    const identity = Ed25519KeyIdentity.generate();
    fs.writeFileSync(IDENTITY_PATH, JSON.stringify(identity.toJSON(), null, 2), {
      mode: 0o600,
    });
    return identity;
  }
}

// ============================================================================
// IDL
// ============================================================================

const LocationIDL = IDL.Record({
  lat: IDL.Float64,
  lon: IDL.Float64,
});

const ResultVoidIDL = IDL.Variant({
  ok: IDL.Null,
  err: IDL.Text,
});

const locationCanisterIDL: IDL.InterfaceFactory = ({ IDL: idl }) => {
  return idl.Service({
    updateDriverLocation: idl.Func(
      [idl.Principal, LocationIDL, idl.Text, idl.Bool],
      [ResultVoidIDL],
      []
    ),
    removeDriver: idl.Func([idl.Principal], [ResultVoidIDL], []),
    setAggregatorPrincipal: idl.Func([idl.Principal], [ResultVoidIDL], []),
  });
};

// ============================================================================
// Actor
// ============================================================================

let agent: HttpAgent | null = null;
let actor: {
  updateDriverLocation: (
    driverId: Principal,
    location: { lat: number; lon: number },
    geohash: string,
    isAvailable: boolean
  ) => Promise<{ ok: null } | { err: string }>;
  removeDriver: (driverId: Principal) => Promise<{ ok: null } | { err: string }>;
  setAggregatorPrincipal: (p: Principal) => Promise<{ ok: null } | { err: string }>;
} | null = null;

export function isLocationCanisterConfigured(): boolean {
  return LOCATION_CANISTER_ID.length > 0;
}

export function getAggregatorPrincipal(): Principal | null {
  if (!isLocationCanisterConfigured()) return null;
  const identity = loadOrCreateIdentity();
  return identity.getPrincipal();
}

/**
 * Initialize the location canister actor. Call once at startup.
 */
export async function initLocationCanister(): Promise<void> {
  if (!isLocationCanisterConfigured()) {
    return;
  }

  const identity = loadOrCreateIdentity();
  const principal = identity.getPrincipal();

  agent = new HttpAgent({
    host: ICP_REPLICA_URL,
    identity,
  });

  await agent.fetchRootKey();

  actor = Actor.createActor(locationCanisterIDL, {
    agent,
    canisterId: LOCATION_CANISTER_ID,
  }) as typeof actor;

  console.log(`[ICP] Location canister client ready. Aggregator principal: ${principal.toText()}`);
  console.log(`[ICP] If not yet set, run: dfx canister call location_canister setAggregatorPrincipal '(principal "${principal.toText()}")'`);
}

/**
 * Try to set this aggregator as the authorized principal (one-time, first deploy).
 */
export async function ensureAggregatorPrincipal(): Promise<void> {
  if (!actor) return;

  const principal = getAggregatorPrincipal();
  if (!principal) return;

  try {
    const result = await actor!.setAggregatorPrincipal(principal);
    if ('ok' in result) {
      console.log('[ICP] Aggregator principal registered with location_canister');
    }
    // If err "already set", we're fine — might be from a previous run
  } catch (err) {
    console.warn('[ICP] Could not set aggregator principal:', err);
  }
}

/**
 * Sync a driver's location to the location_canister.
 */
export async function syncDriverLocation(
  driverId: string,
  lat: number,
  lon: number,
  geohash: string,
  isAvailable: boolean
): Promise<{ ok: true } | { err: string }> {
  if (!actor) {
    return { err: 'Location canister not configured' };
  }

  try {
    const principal = Principal.fromText(driverId);
    const result = await actor.updateDriverLocation(
      principal,
      { lat, lon },
      geohash,
      isAvailable
    );

    if ('ok' in result) {
      return { ok: true };
    }
    return { err: result.err };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { err: msg };
  }
}

/**
 * Remove a driver from the location_canister (when they go offline).
 */
export async function removeDriverFromCanister(driverId: string): Promise<{ ok: true } | { err: string }> {
  if (!actor) {
    return { err: 'Location canister not configured' };
  }

  try {
    const principal = Principal.fromText(driverId);
    const result = await actor.removeDriver(principal);

    if ('ok' in result) {
      return { ok: true };
    }
    return { err: result.err };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { err: msg };
  }
}
