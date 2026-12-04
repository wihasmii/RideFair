import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { canistersToRedeploy, syncCanisterSources } from './sync-canister-ids.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const currentIds = {
  user_canister: 'ulvla-h7777-77774-qaacq-cai',
  driver_canister: 'uxrrr-q7777-77774-qaaaq-cai',
  location_canister: 'u6s2n-gx777-77774-qaaba-cai',
  ride_canister: 'umunu-kh777-77774-qaaca-cai',
  payment_canister: 'uzt4z-lp777-77774-qaabq-cai',
};

function readSources() {
  return {
    icpTs: fs.readFileSync(path.join(root, 'frontend/src/services/icp.ts'), 'utf8'),
    userMo: fs.readFileSync(path.join(root, 'ridefair-canisters/src/user_canister/main.mo'), 'utf8'),
    locationMo: fs.readFileSync(
      path.join(root, 'ridefair-canisters/src/location_canister/main.mo'),
      'utf8'
    ),
    rideMo: fs.readFileSync(path.join(root, 'ridefair-canisters/src/ride_canister/main.mo'), 'utf8'),
    paymentMo: fs.readFileSync(
      path.join(root, 'ridefair-canisters/src/payment_canister/main.mo'),
      'utf8'
    ),
  };
}

test('committed canister ids match the source files', () => {
  const files = readSources();
  const next = syncCanisterSources(files, currentIds);
  assert.deepEqual(next, files);
  assert.deepEqual(canistersToRedeploy(files, next), []);
});

test('rewrites frontend and cross-canister ids together', () => {
  const files = readSources();
  const ids = {
    ...currentIds,
    driver_canister: 'driver-near-pickup',
    ride_canister: 'ride-id-local',
    payment_canister: 'payment-id-local',
  };
  const next = syncCanisterSources(files, ids);

  assert.match(next.icpTs, /driver_canister: 'driver-near-pickup'/);
  assert.match(next.icpTs, /ride_canister: 'ride-id-local'/);
  assert.match(next.userMo, /actor "driver-near-pickup"/);
  assert.match(next.locationMo, /actor "driver-near-pickup"/);
  assert.match(next.rideMo, /actor "payment-id-local"/);
  assert.match(next.paymentMo, /Principal\.fromText\("ride-id-local"\)/);
  assert.equal(next.paymentMo.match(/Principal\.fromText\("ride-id-local"\)/g)?.length, 2);
  assert.deepEqual(canistersToRedeploy(files, next).sort(), [
    'location_canister',
    'payment_canister',
    'ride_canister',
    'user_canister',
  ]);
});
