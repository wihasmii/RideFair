/**
 * Rewrite local canister IDs after dfx deploy.
 *
 * dfx assigns IDs when the replica is created. The frontend and the Motoko
 * cross-canister calls both hardcode those IDs, so a clean replica would
 * otherwise need a manual edit in several files.
 */

export const CANISTER_NAMES = [
  'user_canister',
  'driver_canister',
  'location_canister',
  'ride_canister',
  'payment_canister',
];

const PRINCIPAL = /^[a-z0-9-]+$/;

/**
 * @param {Record<string, string>} ids
 */
export function assertCanisterIds(ids) {
  for (const name of CANISTER_NAMES) {
    const id = ids[name];
    if (typeof id !== 'string' || !PRINCIPAL.test(id)) {
      throw new Error(`Missing or invalid canister id for ${name}`);
    }
  }
}

/**
 * @param {string} source
 * @param {Record<string, string>} ids
 * @returns {string}
 */
export function syncIcpTs(source, ids) {
  assertCanisterIds(ids);
  const block = `const CANISTER_IDS = {
  user_canister: '${ids.user_canister}',
  driver_canister: '${ids.driver_canister}',
  location_canister: '${ids.location_canister}',
  ride_canister: '${ids.ride_canister}',
  payment_canister: '${ids.payment_canister}',
};`;
  if (!/const CANISTER_IDS = \{[\s\S]*?\};/.test(source)) {
    throw new Error('CANISTER_IDS block not found in frontend/src/services/icp.ts');
  }
  return source.replace(/const CANISTER_IDS = \{[\s\S]*?\};/, block);
}

/**
 * @param {string} source
 * @param {string} canisterId
 * @returns {string}
 */
export function syncActorId(source, canisterId) {
  if (!PRINCIPAL.test(canisterId)) {
    throw new Error(`Invalid actor canister id: ${canisterId}`);
  }
  const pattern = /actor "[a-z0-9-]+"/g;
  const matches = source.match(pattern);
  if (!matches || matches.length !== 1) {
    throw new Error(`Expected exactly one actor id, found ${matches ? matches.length : 0}`);
  }
  return source.replace(pattern, `actor "${canisterId}"`);
}

/**
 * @param {string} source
 * @param {string} rideCanisterId
 * @returns {string}
 */
export function syncPaymentRideId(source, rideCanisterId) {
  if (!PRINCIPAL.test(rideCanisterId)) {
    throw new Error(`Invalid ride canister id: ${rideCanisterId}`);
  }
  const pattern = /Principal\.fromText\("[a-z0-9-]+"\)/g;
  const matches = source.match(pattern);
  if (!matches || matches.length !== 2) {
    throw new Error(
      `Expected two ride canister ids in payment_canister, found ${matches ? matches.length : 0}`
    );
  }
  return source.replace(pattern, `Principal.fromText("${rideCanisterId}")`);
}

/**
 * @param {{
 *   icpTs: string,
 *   userMo: string,
 *   locationMo: string,
 *   rideMo: string,
 *   paymentMo: string,
 * }} files
 * @param {Record<string, string>} ids
 */
export function syncCanisterSources(files, ids) {
  assertCanisterIds(ids);
  return {
    icpTs: syncIcpTs(files.icpTs, ids),
    userMo: syncActorId(files.userMo, ids.driver_canister),
    locationMo: syncActorId(files.locationMo, ids.driver_canister),
    rideMo: syncActorId(files.rideMo, ids.payment_canister),
    paymentMo: syncPaymentRideId(files.paymentMo, ids.ride_canister),
  };
}

/**
 * Motoko files whose cross-canister id changed and must be redeployed.
 *
 * @param {ReturnType<typeof syncCanisterSources>} before
 * @param {ReturnType<typeof syncCanisterSources>} after
 * @returns {string[]}
 */
export function canistersToRedeploy(before, after) {
  /** @type {string[]} */
  const changed = [];
  if (before.userMo !== after.userMo) changed.push('user_canister');
  if (before.locationMo !== after.locationMo) changed.push('location_canister');
  if (before.rideMo !== after.rideMo) changed.push('ride_canister');
  if (before.paymentMo !== after.paymentMo) changed.push('payment_canister');
  return changed;
}
