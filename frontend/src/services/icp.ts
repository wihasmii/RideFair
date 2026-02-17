/**
 * ICP Service Layer
 *
 * Provides authenticated access to ICP canisters.
 * Handles both dev mode (local identity) and native mode (NFID delegation).
 */

import { Actor, HttpAgent, Identity } from '@dfinity/agent';
import { IDL } from '@dfinity/candid';
import { Ed25519KeyIdentity } from '@dfinity/identity';
import { Principal } from '@dfinity/principal';
import { Platform } from 'react-native';

import { getStoredIdentity } from './auth';
import type { User, UserRole } from '../types';

// ============================================================================
// Configuration
// ============================================================================

// Local replica URL (dfx start runs on 4943)
const LOCAL_HOST = 'http://127.0.0.1:4943';

// Canister IDs - these are assigned by dfx on first deploy
// Run `dfx canister id user_canister` to get the actual ID
const CANISTER_IDS = {
  user_canister: 'ulvla-h7777-77774-qaacq-cai', // Default local canister ID
};

// Use local replica in development
const IS_LOCAL = __DEV__ || Platform.OS === 'web';

// ============================================================================
// IDL Definitions (matching Motoko types)
// ============================================================================

// UserRole variant type
const UserRoleIDL = IDL.Variant({
  passenger: IDL.Null,
  driver: IDL.Null,
  both: IDL.Null,
});

// User record type
const UserIDL = IDL.Record({
  id: IDL.Principal,
  role: UserRoleIDL,
  name: IDL.Text,
  phone: IDL.Text,
  email: IDL.Text,
  photoUrl: IDL.Opt(IDL.Text),
  createdAt: IDL.Int,
  isDriverMode: IDL.Bool,
});

// Result type for User operations
const UserResultIDL = IDL.Variant({
  ok: UserIDL,
  err: IDL.Text,
});

// IDL factory for user_canister
const userCanisterIDL: IDL.InterfaceFactory = ({ IDL: idl }) => {
  return idl.Service({
    createUser: idl.Func(
      [UserRoleIDL, idl.Text, idl.Text, idl.Text], // role, name, phone, email
      [UserResultIDL],
      []
    ),
    getUser: idl.Func([], [UserResultIDL], []),
    updateUser: idl.Func(
      [idl.Opt(idl.Text), idl.Opt(idl.Text), idl.Opt(idl.Text), idl.Opt(idl.Text)],
      [UserResultIDL],
      []
    ),
    toggleDriverMode: idl.Func([idl.Bool], [UserResultIDL], []),
    getUserCount: idl.Func([], [idl.Nat], ['query']),
  });
};

// ============================================================================
// Type Definitions for Actor
// ============================================================================

// Motoko Result type mapped to TypeScript
type CanisterResult<T> = { ok: T } | { err: string };

// Raw user from canister (Principal as object, bigint timestamps)
interface CanisterUser {
  id: Principal;
  role: { passenger: null } | { driver: null } | { both: null };
  name: string;
  phone: string;
  email: string;
  photoUrl: [] | [string];
  createdAt: bigint;
  isDriverMode: boolean;
}

// Actor interface for user_canister (underscore prefix = param names for docs only)
interface UserCanisterActor {
  createUser: (
    _role: { passenger: null } | { driver: null } | { both: null },
    _name: string,
    _phone: string,
    _email: string
  ) => Promise<CanisterResult<CanisterUser>>;
  getUser: () => Promise<CanisterResult<CanisterUser>>;
  updateUser: (
    _name: [] | [string],
    _phone: [] | [string],
    _email: [] | [string],
    _photoUrl: [] | [string]
  ) => Promise<CanisterResult<CanisterUser>>;
  toggleDriverMode: (_enable: boolean) => Promise<CanisterResult<CanisterUser>>;
  getUserCount: () => Promise<bigint>;
}

// ============================================================================
// Identity & Agent Management
// ============================================================================

// Storage key for dev identity
const DEV_IDENTITY_KEY = 'cabfair_session_key';

/**
 * Get the current identity for canister calls.
 * In dev mode: uses locally stored Ed25519 identity
 * In native mode: uses NFID DelegationIdentity
 */
async function getIdentity(): Promise<Identity | null> {
  const isDevMode = Platform.OS === 'web';

  if (isDevMode) {
    // Dev mode: recreate identity from stored key
    try {
      const stored = localStorage.getItem(DEV_IDENTITY_KEY);
      if (stored) {
        const keyData = JSON.parse(stored);
        return Ed25519KeyIdentity.fromJSON(JSON.stringify(keyData));
      }
    } catch (error) {
      console.error('[ICP] Failed to load dev identity:', error);
    }
    return null;
  }

  // Native mode: get delegation identity
  return getStoredIdentity();
}

/**
 * Create an HttpAgent with the user's identity.
 */
async function createAgent(): Promise<HttpAgent | null> {
  const identity = await getIdentity();

  if (!identity) {
    console.error('[ICP] No identity available');
    return null;
  }

  const agent = await HttpAgent.create({
    host: IS_LOCAL ? LOCAL_HOST : 'https://icp0.io',
    identity,
  });

  // Fetch root key for local replica (required for local development)
  if (IS_LOCAL) {
    try {
      await agent.fetchRootKey();
    } catch (error) {
      console.error('[ICP] Failed to fetch root key:', error);
      // This is expected if the replica isn't running
    }
  }

  return agent;
}

/**
 * Create a typed actor for user_canister.
 */
async function getUserCanisterActor(): Promise<UserCanisterActor | null> {
  const agent = await createAgent();
  if (!agent) return null;

  return Actor.createActor<UserCanisterActor>(userCanisterIDL, {
    agent,
    canisterId: CANISTER_IDS.user_canister,
  });
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Convert canister UserRole variant to frontend string type.
 */
function parseUserRole(role: { passenger: null } | { driver: null } | { both: null }): UserRole {
  if ('passenger' in role) return 'passenger';
  if ('driver' in role) return 'driver';
  return 'both';
}

/**
 * Convert frontend role string to canister variant.
 */
function toCanisterRole(role: UserRole): { passenger: null } | { driver: null } | { both: null } {
  switch (role) {
    case 'passenger':
      return { passenger: null };
    case 'driver':
      return { driver: null };
    case 'both':
      return { both: null };
  }
}

/**
 * Convert canister User to frontend User type.
 */
function parseCanisterUser(canisterUser: CanisterUser): User {
  return {
    id: canisterUser.id.toText(),
    role: parseUserRole(canisterUser.role),
    name: canisterUser.name,
    phone: canisterUser.phone,
    email: canisterUser.email,
    isDriverMode: canisterUser.isDriverMode,
    createdAt: Number(canisterUser.createdAt / BigInt(1000000)), // nanoseconds to ms
  };
}

/**
 * Unwrap a canister Result, throwing on error.
 */
function unwrapResult<T>(result: CanisterResult<T>, operation: string): T {
  if ('ok' in result) {
    return result.ok;
  }
  throw new Error(`${operation} failed: ${result.err}`);
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Fetch the current user's profile from the canister.
 * Returns null if user doesn't exist (needs onboarding).
 */
export async function fetchUser(): Promise<User | null> {
  const actor = await getUserCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.getUser();

  if ('err' in result) {
    if (result.err === 'User not found') {
      return null; // User needs to complete onboarding
    }
    throw new Error(result.err);
  }

  return parseCanisterUser(result.ok);
}

/**
 * Create a new user profile on the canister.
 */
export async function createUser(
  role: UserRole,
  name: string,
  phone: string,
  email: string
): Promise<User> {
  const actor = await getUserCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.createUser(toCanisterRole(role), name, phone, email);
  const canisterUser = unwrapResult(result, 'Create user');

  return parseCanisterUser(canisterUser);
}

/**
 * Update the current user's profile.
 */
export async function updateUser(updates: {
  name?: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
}): Promise<User> {
  const actor = await getUserCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.updateUser(
    updates.name ? [updates.name] : [],
    updates.phone ? [updates.phone] : [],
    updates.email ? [updates.email] : [],
    updates.photoUrl ? [updates.photoUrl] : []
  );

  const canisterUser = unwrapResult(result, 'Update user');
  return parseCanisterUser(canisterUser);
}

/**
 * Toggle driver mode for the current user.
 */
export async function toggleDriverMode(enable: boolean): Promise<User> {
  const actor = await getUserCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.toggleDriverMode(enable);
  const canisterUser = unwrapResult(result, 'Toggle driver mode');

  return parseCanisterUser(canisterUser);
}

/**
 * Check if the ICP service is ready (identity available).
 */
export async function isICPReady(): Promise<boolean> {
  const identity = await getIdentity();
  return identity !== null;
}

/**
 * Get the current principal (for debugging).
 */
export async function getCurrentPrincipal(): Promise<string | null> {
  const identity = await getIdentity();
  return identity?.getPrincipal().toText() ?? null;
}
