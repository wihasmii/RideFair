/**
 * ICP Service Layer
 *
 * Provides authenticated access to ICP canisters.
 * Handles both dev mode (local identity) and native mode (NFID delegation).
 *
 * Web + local replica: The dfx replica does not send CORS headers. Use
 * `npm run web:dev` — proxy on :8081 forwards /api to the replica.
 * Expo may open :8082; ICP host auto-targets the proxy.
 */

import { Actor, HttpAgent, Identity } from '@dfinity/agent';
import { IDL } from '@dfinity/candid';
import { Ed25519KeyIdentity } from '@dfinity/identity';
import { Principal } from '@dfinity/principal';
import { Platform } from 'react-native';

import { getStoredIdentity } from './auth';
import type {
  DriverProfile,
  FareBreakdown,
  PaymentRail,
  PaymentRecord,
  PaymentStatus,
  Ride,
  RideState,
  User,
  UserRole,
} from '../types';
import { getLocalHost } from '../utils/devHost';

// ============================================================================
// Configuration
// ============================================================================

// On web: use same origin so requests go through dev proxy (avoids CORS).
// web:dev runs Expo on 8082 and the CORS proxy on 8081 — /api/* must hit the proxy.
function getIcpHost(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location;
    if (port === '8082') {
      return `${protocol}//${hostname}:8081`;
    }
    return window.location.origin;
  }
  return `http://${getLocalHost()}:4943`;
}

// Canister IDs — assigned by dfx on first deploy
// Run `dfx canister id <canister_name>` from ridefair-canisters/ to get IDs
const CANISTER_IDS = {
  user_canister: 'ulvla-h7777-77774-qaacq-cai',
  driver_canister: 'uxrrr-q7777-77774-qaaaq-cai',
  location_canister: 'u6s2n-gx777-77774-qaaba-cai',
  ride_canister: 'umunu-kh777-77774-qaaca-cai',
  payment_canister: 'uzt4z-lp777-77774-qaabq-cai',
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
    updateRole: idl.Func([UserRoleIDL], [UserResultIDL], []),
    toggleDriverMode: idl.Func([idl.Bool], [UserResultIDL], []),
    getUserCount: idl.Func([], [idl.Nat], ['query']),
  });
};

// --- driver_canister IDL ---

// BackgroundCheckStatus variant
const BackgroundCheckStatusIDL = IDL.Variant({
  pending: IDL.Null,
  approved: IDL.Null,
  rejected: IDL.Null,
});

// Vehicle record
const VehicleIDL = IDL.Record({
  make: IDL.Text,
  model: IDL.Text,
  year: IDL.Nat,
  color: IDL.Text,
  licensePlate: IDL.Text,
  photoUrls: IDL.Vec(IDL.Text),
});

// DriverProfile record
const DriverProfileIDL = IDL.Record({
  userId: IDL.Principal,
  vehicle: VehicleIDL,
  backgroundCheckStatus: BackgroundCheckStatusIDL,
  backgroundCheckDate: IDL.Opt(IDL.Int),
  isApproved: IDL.Bool,
  isOnline: IDL.Bool,
  totalRides: IDL.Nat,
  rating: IDL.Float64,
  acceptanceRate: IDL.Float64,
  createdAt: IDL.Int,
});

// Result type for DriverProfile operations
const DriverProfileResultIDL = IDL.Variant({
  ok: DriverProfileIDL,
  err: IDL.Text,
});

// IDL factory for driver_canister
const driverCanisterIDL: IDL.InterfaceFactory = ({ IDL: idl }) => {
  return idl.Service({
    getMyDriverProfile: idl.Func([], [DriverProfileResultIDL], []),
    setOnlineStatus: idl.Func([idl.Bool], [DriverProfileResultIDL], []),
    createDriverProfile: idl.Func([VehicleIDL], [DriverProfileResultIDL], []),
  });
};

// --- ride_canister IDL ---

// Location (lat, lon only — no address on canister)
const LocationIDL = IDL.Record({
  lat: IDL.Float64,
  lon: IDL.Float64,
});

// FareBreakdown record
const FareBreakdownIDL = IDL.Record({
  baseFare: IDL.Float64,
  distanceFare: IDL.Float64,
  timeFare: IDL.Float64,
  tax: IDL.Float64,
  insurance: IDL.Float64,
  platformFee: IDL.Float64,
  total: IDL.Float64,
  driverEarnings: IDL.Float64,
});

// RideState variant
const RideStateIDL = IDL.Variant({
  requested: IDL.Null,
  noDriversAvailable: IDL.Null,
  matched: IDL.Null,
  driverEnRoute: IDL.Null,
  inProgress: IDL.Null,
  completed: IDL.Null,
  cancelled: IDL.Null,
});

// Ride record
const RideIDL = IDL.Record({
  id: IDL.Text,
  passengerId: IDL.Principal,
  driverId: IDL.Opt(IDL.Principal),
  pickup: LocationIDL,
  dropoff: LocationIDL,
  state: RideStateIDL,
  estimatedFare: FareBreakdownIDL,
  actualFare: IDL.Opt(FareBreakdownIDL),
  requestedAt: IDL.Int,
  matchedAt: IDL.Opt(IDL.Int),
  startedAt: IDL.Opt(IDL.Int),
  completedAt: IDL.Opt(IDL.Int),
  cancelledAt: IDL.Opt(IDL.Int),
  cancellationReason: IDL.Opt(IDL.Text),
  distance: IDL.Opt(IDL.Float64),
  duration: IDL.Opt(IDL.Int),
});

// Result type for Ride operations
const RideResultIDL = IDL.Variant({
  ok: RideIDL,
  err: IDL.Text,
});

// Result type for [Ride] (getMyRides)
const RideArrayResultIDL = IDL.Variant({
  ok: IDL.Vec(RideIDL),
  err: IDL.Text,
});

// Result type for [Principal] (findNearestDriver)
const PrincipalArrayResultIDL = IDL.Variant({
  ok: IDL.Vec(IDL.Principal),
  err: IDL.Text,
});

// DriverLocation record (location_canister)
const DriverLocationIDL = IDL.Record({
  driverId: IDL.Principal,
  location: LocationIDL,
  geohash: IDL.Text,
  timestamp: IDL.Int,
  isAvailable: IDL.Bool,
});

const DriverLocationResultIDL = IDL.Variant({
  ok: DriverLocationIDL,
  err: IDL.Text,
});

// IDL factory for location_canister
const locationCanisterIDL: IDL.InterfaceFactory = ({ IDL: idl }) => {
  return idl.Service({
    findNearestDriver: idl.Func(
      [LocationIDL, idl.Vec(idl.Principal)],
      [PrincipalArrayResultIDL],
      []
    ),
    getDriverLocation: idl.Func([idl.Principal], [DriverLocationResultIDL], []),
  });
};

// IDL factory for ride_canister
const rideCanisterIDL: IDL.InterfaceFactory = ({ IDL: idl }) => {
  return idl.Service({
    requestRide: idl.Func([LocationIDL, LocationIDL, idl.Float64, idl.Int], [RideResultIDL], []),
    getRide: idl.Func([idl.Text], [RideResultIDL], []),
    getMyRides: idl.Func([], [RideArrayResultIDL], []),
    cancelRide: idl.Func([idl.Text, idl.Text], [RideResultIDL], []),
    matchDriver: idl.Func([idl.Text, idl.Principal], [RideResultIDL], []),
    setNoDriversAvailable: idl.Func([idl.Text], [RideResultIDL], []),
    acceptRide: idl.Func([idl.Text], [RideResultIDL], []),
    startRide: idl.Func([idl.Text], [RideResultIDL], []),
    completeRide: idl.Func([idl.Text, idl.Float64, idl.Int], [RideResultIDL], []),
  });
};

// --- payment_canister IDL ---

const PaymentRailIDL = IDL.Variant({
  mock: IDL.Null,
  stripe: IDL.Null,
  icpLedger: IDL.Null,
});

const PaymentStatusIDL = IDL.Variant({
  authorized: IDL.Null,
  captured: IDL.Null,
  released: IDL.Null,
  failed: IDL.Null,
});

const PaymentRecordIDL = IDL.Record({
  id: IDL.Text,
  rideId: IDL.Text,
  passengerId: IDL.Principal,
  driverId: IDL.Opt(IDL.Principal),
  rail: PaymentRailIDL,
  authorizedAmount: IDL.Float64,
  capturedAmount: IDL.Opt(IDL.Float64),
  fareBreakdown: IDL.Opt(FareBreakdownIDL),
  status: PaymentStatusIDL,
  externalRef: IDL.Opt(IDL.Text),
  createdAt: IDL.Int,
  authorizedAt: IDL.Int,
  capturedAt: IDL.Opt(IDL.Int),
  releasedAt: IDL.Opt(IDL.Int),
  blockchainProof: IDL.Opt(IDL.Text),
});

const PaymentResultIDL = IDL.Variant({
  ok: PaymentRecordIDL,
  err: IDL.Text,
});

const paymentCanisterIDL: IDL.InterfaceFactory = ({ IDL: idl }) => {
  return idl.Service({
    authorizePayment: idl.Func(
      [idl.Text, FareBreakdownIDL, PaymentRailIDL],
      [PaymentResultIDL],
      []
    ),
    getPaymentByRideId: idl.Func([idl.Text], [PaymentResultIDL], []),
    getPayment: idl.Func([idl.Text], [PaymentResultIDL], []),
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
  updateRole: (
    _role: { passenger: null } | { driver: null } | { both: null }
  ) => Promise<CanisterResult<CanisterUser>>;
  toggleDriverMode: (_enable: boolean) => Promise<CanisterResult<CanisterUser>>;
  getUserCount: () => Promise<bigint>;
}

// Raw driver profile from canister
interface CanisterDriverProfile {
  userId: Principal;
  vehicle: {
    make: string;
    model: string;
    year: bigint;
    color: string;
    licensePlate: string;
    photoUrls: string[];
  };
  backgroundCheckStatus: { pending: null } | { approved: null } | { rejected: null };
  backgroundCheckDate: [] | [bigint];
  isApproved: boolean;
  isOnline: boolean;
  totalRides: bigint;
  rating: number;
  acceptanceRate: number;
  createdAt: bigint;
}

interface DriverCanisterActor {
  getMyDriverProfile: () => Promise<CanisterResult<CanisterDriverProfile>>;
  setOnlineStatus: (_isOnline: boolean) => Promise<CanisterResult<CanisterDriverProfile>>;
  createDriverProfile: (_vehicle: {
    make: string;
    model: string;
    year: bigint;
    color: string;
    licensePlate: string;
    photoUrls: string[];
  }) => Promise<CanisterResult<CanisterDriverProfile>>;
}

// Raw ride from canister (Principal as object, bigint timestamps)
interface CanisterRide {
  id: string;
  passengerId: Principal;
  driverId: [] | [Principal];
  pickup: { lat: number; lon: number };
  dropoff: { lat: number; lon: number };
  state:
    | { requested: null }
    | { noDriversAvailable: null }
    | { matched: null }
    | { driverEnRoute: null }
    | { inProgress: null }
    | { completed: null }
    | { cancelled: null };
  estimatedFare: {
    baseFare: number;
    distanceFare: number;
    timeFare: number;
    tax: number;
    insurance: number;
    platformFee: number;
    total: number;
    driverEarnings: number;
  };
  actualFare: [] | [CanisterRide['estimatedFare']];
  requestedAt: bigint;
  matchedAt: [] | [bigint];
  startedAt: [] | [bigint];
  completedAt: [] | [bigint];
  cancelledAt: [] | [bigint];
  cancellationReason: [] | [string];
  distance: [] | [number];
  duration: [] | [bigint];
}

interface CanisterDriverLocation {
  driverId: Principal;
  location: { lat: number; lon: number };
  geohash: string;
  timestamp: bigint;
  isAvailable: boolean;
}

interface LocationCanisterActor {
  findNearestDriver: (
    pickup: { lat: number; lon: number },
    candidateDriverIds: Principal[]
  ) => Promise<{ ok: Principal[] } | { err: string }>;
  getDriverLocation: (
    driverId: Principal
  ) => Promise<{ ok: CanisterDriverLocation } | { err: string }>;
}

interface RideCanisterActor {
  requestRide: (
    pickup: { lat: number; lon: number },
    dropoff: { lat: number; lon: number },
    estimatedRouteDistanceKm: number,
    estimatedRouteDurationSec: number
  ) => Promise<CanisterResult<CanisterRide>>;
  getRide: (rideId: string) => Promise<CanisterResult<CanisterRide>>;
  getMyRides: () => Promise<CanisterResult<CanisterRide[]>>;
  cancelRide: (rideId: string, reason: string) => Promise<CanisterResult<CanisterRide>>;
  matchDriver: (rideId: string, driverId: Principal) => Promise<CanisterResult<CanisterRide>>;
  setNoDriversAvailable: (rideId: string) => Promise<CanisterResult<CanisterRide>>;
  acceptRide: (rideId: string) => Promise<CanisterResult<CanisterRide>>;
  startRide: (rideId: string) => Promise<CanisterResult<CanisterRide>>;
  completeRide: (
    rideId: string,
    distanceKm: number,
    durationSec: number
  ) => Promise<CanisterResult<CanisterRide>>;
}

type CanisterPaymentRail = { mock: null } | { stripe: null } | { icpLedger: null };

type CanisterPaymentStatus =
  | { authorized: null }
  | { captured: null }
  | { released: null }
  | { failed: null };

interface CanisterPaymentRecord {
  id: string;
  rideId: string;
  passengerId: Principal;
  driverId: [] | [Principal];
  rail: CanisterPaymentRail;
  authorizedAmount: number;
  capturedAmount: [] | [number];
  fareBreakdown: [] | [CanisterRide['estimatedFare']];
  status: CanisterPaymentStatus;
  externalRef: [] | [string];
  createdAt: bigint;
  authorizedAt: bigint;
  capturedAt: [] | [bigint];
  releasedAt: [] | [bigint];
  blockchainProof: [] | [string];
}

interface PaymentCanisterActor {
  authorizePayment: (
    rideId: string,
    estimatedFare: CanisterRide['estimatedFare'],
    rail: CanisterPaymentRail
  ) => Promise<CanisterResult<CanisterPaymentRecord>>;
  getPaymentByRideId: (rideId: string) => Promise<CanisterResult<CanisterPaymentRecord>>;
  getPayment: (paymentId: string) => Promise<CanisterResult<CanisterPaymentRecord>>;
}

// ============================================================================
// Identity & Agent Management
// ============================================================================

// Storage key for dev identity
const DEV_IDENTITY_KEY = 'ridefair_session_key';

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
    host: IS_LOCAL ? getIcpHost() : 'https://icp0.io',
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

/**
 * Create a typed actor for driver_canister.
 */
async function getDriverCanisterActor(): Promise<DriverCanisterActor | null> {
  const agent = await createAgent();
  if (!agent) return null;

  return Actor.createActor<DriverCanisterActor>(driverCanisterIDL, {
    agent,
    canisterId: CANISTER_IDS.driver_canister,
  });
}

/**
 * Create a typed actor for location_canister.
 */
async function getLocationCanisterActor(): Promise<LocationCanisterActor | null> {
  const agent = await createAgent();
  if (!agent) return null;

  return Actor.createActor<LocationCanisterActor>(locationCanisterIDL, {
    agent,
    canisterId: CANISTER_IDS.location_canister,
  });
}

/**
 * Create a typed actor for ride_canister.
 */
async function getRideCanisterActor(): Promise<RideCanisterActor | null> {
  const agent = await createAgent();
  if (!agent) return null;

  return Actor.createActor<RideCanisterActor>(rideCanisterIDL, {
    agent,
    canisterId: CANISTER_IDS.ride_canister,
  });
}

/**
 * Create a typed actor for payment_canister.
 */
async function getPaymentCanisterActor(): Promise<PaymentCanisterActor | null> {
  const agent = await createAgent();
  if (!agent) return null;

  return Actor.createActor<PaymentCanisterActor>(paymentCanisterIDL, {
    agent,
    canisterId: CANISTER_IDS.payment_canister,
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
 * Parse canister BackgroundCheckStatus variant to frontend string.
 */
function parseBackgroundCheckStatus(
  status: { pending: null } | { approved: null } | { rejected: null }
): 'pending' | 'approved' | 'rejected' {
  if ('pending' in status) return 'pending';
  if ('approved' in status) return 'approved';
  return 'rejected';
}

/**
 * Convert canister DriverProfile to frontend DriverProfile type.
 */
function parseCanisterDriverProfile(profile: CanisterDriverProfile): DriverProfile {
  const optDate = profile.backgroundCheckDate[0];
  return {
    userId: profile.userId.toText(),
    vehicle: {
      make: profile.vehicle.make,
      model: profile.vehicle.model,
      year: Number(profile.vehicle.year),
      color: profile.vehicle.color,
      licensePlate: profile.vehicle.licensePlate,
      photoUrls: profile.vehicle.photoUrls,
    },
    backgroundCheckStatus: parseBackgroundCheckStatus(profile.backgroundCheckStatus),
    backgroundCheckDate: optDate !== undefined ? Number(optDate / BigInt(1000000)) : null,
    isApproved: profile.isApproved,
    isOnline: profile.isOnline,
    totalRides: Number(profile.totalRides),
    rating: profile.rating,
    acceptanceRate: profile.acceptanceRate,
    createdAt: Number(profile.createdAt / BigInt(1000000)), // nanoseconds to ms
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

/**
 * Parse canister RideState variant to frontend string type.
 */
function parseRideState(state: CanisterRide['state']): RideState {
  if ('requested' in state) return 'requested';
  if ('noDriversAvailable' in state) return 'noDriversAvailable';
  if ('matched' in state) return 'matched';
  if ('driverEnRoute' in state) return 'driverEnRoute';
  if ('inProgress' in state) return 'inProgress';
  if ('completed' in state) return 'completed';
  return 'cancelled';
}

/**
 * Convert canister FareBreakdown to frontend FareBreakdown.
 */
function parseCanisterFareBreakdown(fb: CanisterRide['estimatedFare']): FareBreakdown {
  return {
    baseFare: fb.baseFare,
    distanceFare: fb.distanceFare,
    timeFare: fb.timeFare,
    tax: fb.tax,
    insurance: fb.insurance,
    platformFee: fb.platformFee,
    total: fb.total,
    driverEarnings: fb.driverEarnings,
  };
}

/**
 * Convert canister Location to frontend Location (address empty for canister data).
 */
function toLocationWithAddress(
  loc: { lat: number; lon: number },
  address = ''
): { lat: number; lon: number; address: string } {
  return { lat: loc.lat, lon: loc.lon, address };
}

/**
 * Convert canister Ride to frontend Ride type.
 */
function parseCanisterRide(canisterRide: CanisterRide): Ride {
  const optActualFare = canisterRide.actualFare[0];
  const actualFare: FareBreakdown | undefined =
    optActualFare !== undefined ? parseCanisterFareBreakdown(optActualFare) : undefined;

  const optDriverId = canisterRide.driverId[0];
  const driverId = optDriverId !== undefined ? optDriverId.toText() : undefined;

  const nsToMs = (n: bigint) => Number(n / BigInt(1000000));
  const optMatchedAt = canisterRide.matchedAt[0];
  const optStartedAt = canisterRide.startedAt[0];
  const optCompletedAt = canisterRide.completedAt[0];
  const optDistance = canisterRide.distance[0];
  const optDuration = canisterRide.duration[0];

  return {
    id: canisterRide.id,
    passengerId: canisterRide.passengerId.toText(),
    driverId,
    pickup: toLocationWithAddress(canisterRide.pickup),
    dropoff: toLocationWithAddress(canisterRide.dropoff),
    state: parseRideState(canisterRide.state),
    estimatedFare: parseCanisterFareBreakdown(canisterRide.estimatedFare),
    actualFare,
    requestedAt: nsToMs(canisterRide.requestedAt),
    matchedAt: optMatchedAt !== undefined ? nsToMs(optMatchedAt) : undefined,
    startedAt: optStartedAt !== undefined ? nsToMs(optStartedAt) : undefined,
    completedAt: optCompletedAt !== undefined ? nsToMs(optCompletedAt) : undefined,
    distance: optDistance !== undefined ? optDistance : undefined,
    duration: optDuration !== undefined ? Number(optDuration) : undefined,
  };
}

function toCanisterFareBreakdown(fb: FareBreakdown): CanisterRide['estimatedFare'] {
  return {
    baseFare: fb.baseFare,
    distanceFare: fb.distanceFare,
    timeFare: fb.timeFare,
    tax: fb.tax,
    insurance: fb.insurance,
    platformFee: fb.platformFee,
    total: fb.total,
    driverEarnings: fb.driverEarnings,
  };
}

function toCanisterPaymentRail(rail: PaymentRail): CanisterPaymentRail {
  switch (rail) {
    case 'mock':
      return { mock: null };
    case 'stripe':
      return { stripe: null };
    case 'icpLedger':
      return { icpLedger: null };
  }
}

function parsePaymentRail(rail: CanisterPaymentRail): PaymentRail {
  if ('mock' in rail) return 'mock';
  if ('stripe' in rail) return 'stripe';
  return 'icpLedger';
}

function parsePaymentStatus(status: CanisterPaymentStatus): PaymentStatus {
  if ('authorized' in status) return 'authorized';
  if ('captured' in status) return 'captured';
  if ('released' in status) return 'released';
  return 'failed';
}

function parseCanisterPaymentRecord(record: CanisterPaymentRecord): PaymentRecord {
  const nsToMs = (n: bigint) => Number(n / BigInt(1000000));
  const optDriverId = record.driverId[0];
  const optCaptured = record.capturedAmount[0];
  const optFare = record.fareBreakdown[0];
  const optExternal = record.externalRef[0];
  const optCapturedAt = record.capturedAt[0];
  const optReleasedAt = record.releasedAt[0];
  const optProof = record.blockchainProof[0];

  return {
    id: record.id,
    rideId: record.rideId,
    passengerId: record.passengerId.toText(),
    driverId: optDriverId !== undefined ? optDriverId.toText() : undefined,
    rail: parsePaymentRail(record.rail),
    authorizedAmount: record.authorizedAmount,
    capturedAmount: optCaptured !== undefined ? optCaptured : undefined,
    fareBreakdown: optFare !== undefined ? parseCanisterFareBreakdown(optFare) : undefined,
    status: parsePaymentStatus(record.status),
    externalRef: optExternal !== undefined ? optExternal : undefined,
    createdAt: nsToMs(record.createdAt),
    authorizedAt: nsToMs(record.authorizedAt),
    capturedAt: optCapturedAt !== undefined ? nsToMs(optCapturedAt) : undefined,
    releasedAt: optReleasedAt !== undefined ? nsToMs(optReleasedAt) : undefined,
    blockchainProof: optProof !== undefined ? optProof : undefined,
  };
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
 * Update the current user's role (e.g. passenger -> both when applying to drive).
 */
export async function updateRole(role: UserRole): Promise<User> {
  const actor = await getUserCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.updateRole(toCanisterRole(role));
  const canisterUser = unwrapResult(result, 'Update role');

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
 * Fetch the current user's driver profile from driver_canister.
 * Returns null if no driver profile exists (user has not applied to drive).
 */
export async function fetchDriverProfile(): Promise<DriverProfile | null> {
  const actor = await getDriverCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.getMyDriverProfile();

  if ('err' in result) {
    if (result.err === 'Driver profile not found') {
      return null;
    }
    throw new Error(result.err);
  }

  return parseCanisterDriverProfile(result.ok);
}

/**
 * Set driver online/offline status.
 * Requires an approved driver profile. Throws if not approved.
 */
export async function setDriverOnlineStatus(isOnline: boolean): Promise<DriverProfile> {
  const actor = await getDriverCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.setOnlineStatus(isOnline);
  const profile = unwrapResult(result, 'Set online status');

  return parseCanisterDriverProfile(profile);
}

/**
 * Create a driver profile. Auto-approved for internal testing.
 */
export async function createDriverProfile(vehicle: {
  make: string;
  model: string;
  year: number;
  color: string;
  licensePlate: string;
  photoUrls?: string[];
}): Promise<DriverProfile> {
  const actor = await getDriverCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const vehicleArg = {
    make: vehicle.make,
    model: vehicle.model,
    year: BigInt(vehicle.year),
    color: vehicle.color,
    licensePlate: vehicle.licensePlate,
    photoUrls: vehicle.photoUrls ?? [],
  };

  const result = await actor.createDriverProfile(vehicleArg);
  const profile = unwrapResult(result, 'Create driver profile');

  return parseCanisterDriverProfile(profile);
}

/**
 * Request a ride. Creates ride in #requested state.
 * Pickup and dropoff use { lat, lon } — address is optional for display.
 */
export async function requestRide(
  pickup: { lat: number; lon: number },
  dropoff: { lat: number; lon: number },
  estimatedRouteDistanceKm: number,
  estimatedRouteDurationSec: number
): Promise<Ride> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.requestRide(
    pickup,
    dropoff,
    estimatedRouteDistanceKm,
    estimatedRouteDurationSec
  );
  const canisterRide = unwrapResult(result, 'Request ride');

  return parseCanisterRide(canisterRide);
}

/**
 * Fetch a ride by ID.
 * Returns null if ride not found.
 */
export async function getRide(rideId: string): Promise<Ride | null> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.getRide(rideId);

  if ('err' in result) {
    if (result.err === 'Ride not found') {
      return null;
    }
    throw new Error(result.err);
  }

  return parseCanisterRide(result.ok);
}

/**
 * Fetch all rides where the caller is passenger or driver.
 */
export async function getMyRides(): Promise<Ride[]> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.getMyRides();
  const rides = unwrapResult(result, 'Get my rides');

  return rides.map(parseCanisterRide);
}

/**
 * Cancel a ride. Caller must be passenger or assigned driver.
 */
export async function cancelRide(rideId: string, reason: string): Promise<Ride> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.cancelRide(rideId, reason);
  const canisterRide = unwrapResult(result, 'Cancel ride');

  return parseCanisterRide(canisterRide);
}

/**
 * Find nearest available drivers from candidate list.
 * Used by the matching orchestrator.
 */
export async function findNearestDriver(
  pickup: { lat: number; lon: number },
  candidateDriverIds: string[]
): Promise<string[]> {
  const actor = await getLocationCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const principals = candidateDriverIds.map(id => Principal.fromText(id));
  const result = await actor.findNearestDriver(pickup, principals);

  if ('err' in result) {
    throw new Error(result.err);
  }

  return result.ok.map(p => p.toText());
}

/**
 * Get a driver's last known location from the location canister.
 * Returns null if driver not found or not authenticated.
 */
export async function getDriverLocation(driverId: string): Promise<{
  lat: number;
  lon: number;
} | null> {
  const actor = await getLocationCanisterActor();
  if (!actor) {
    return null;
  }

  const result = await actor.getDriverLocation(Principal.fromText(driverId));
  if ('err' in result) {
    return null;
  }

  return {
    lat: result.ok.location.lat,
    lon: result.ok.location.lon,
  };
}

/**
 * Match a driver to a ride. Called by orchestrator after findNearestDriver.
 */
export async function matchDriver(rideId: string, driverId: string): Promise<Ride> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.matchDriver(rideId, Principal.fromText(driverId));
  const canisterRide = unwrapResult(result, 'Match driver');

  return parseCanisterRide(canisterRide);
}

/**
 * Driver accepts a matched ride. Only the assigned driver can call.
 */
export async function acceptRide(rideId: string): Promise<Ride> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.acceptRide(rideId);
  const canisterRide = unwrapResult(result, 'Accept ride');

  return parseCanisterRide(canisterRide);
}

/**
 * Driver picks up passenger. Transitions ride from #driverEnRoute to #inProgress.
 */
export async function startRide(rideId: string): Promise<Ride> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.startRide(rideId);
  const canisterRide = unwrapResult(result, 'Start ride');

  return parseCanisterRide(canisterRide);
}

/**
 * Driver completes ride at dropoff. Transitions ride to #completed.
 * Uses Mapbox Directions API for distance/duration if not provided.
 */
export async function completeRide(
  rideId: string,
  distanceKm: number,
  durationSec: number
): Promise<Ride> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.completeRide(rideId, distanceKm, durationSec);
  const canisterRide = unwrapResult(result, 'Complete ride');

  return parseCanisterRide(canisterRide);
}

/**
 * Mark ride as no drivers available. Called by orchestrator when no drivers found.
 */
export async function setNoDriversAvailable(rideId: string): Promise<Ride> {
  const actor = await getRideCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.setNoDriversAvailable(rideId);
  const canisterRide = unwrapResult(result, 'Set no drivers available');

  return parseCanisterRide(canisterRide);
}

/**
 * Authorize payment hold for a ride (passenger only). Call after requestRide.
 */
export async function authorizePayment(
  rideId: string,
  estimatedFare: FareBreakdown,
  rail: PaymentRail = 'mock'
): Promise<PaymentRecord> {
  const actor = await getPaymentCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.authorizePayment(
    rideId,
    toCanisterFareBreakdown(estimatedFare),
    toCanisterPaymentRail(rail)
  );
  const record = unwrapResult(result, 'Authorize payment');
  return parseCanisterPaymentRecord(record);
}

/**
 * Fetch payment record for a ride (participants only).
 */
export async function getPaymentByRideId(rideId: string): Promise<PaymentRecord | null> {
  const actor = await getPaymentCanisterActor();
  if (!actor) {
    throw new Error('Not authenticated');
  }

  const result = await actor.getPaymentByRideId(rideId);
  if ('err' in result) {
    if (result.err === 'Payment not found for ride') {
      return null;
    }
    throw new Error(result.err);
  }

  return parseCanisterPaymentRecord(result.ok);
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
