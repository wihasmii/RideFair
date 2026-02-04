// Shared application types for CabFair frontend
// Keep in sync with backend canister types where relevant.

export type AppMode = 'rider' | 'driver';

export interface Location {
  lat: number;
  lon: number;
  address: string;
}

export type RideState =
  | 'requested'
  | 'noDriversAvailable'
  | 'matched'
  | 'driverEnRoute'
  | 'inProgress'
  | 'completed'
  | 'cancelled';

export interface FareBreakdown {
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  tax: number;
  insurance: number;
  platformFee: number;
  total: number;
  driverEarnings: number;
}

export interface Ride {
  id: string;
  passengerId: string;
  driverId?: string;
  pickup: Location;
  dropoff: Location;
  state: RideState;
  estimatedFare: number;
  actualFare?: FareBreakdown;
  requestedAt: number;
  matchedAt?: number;
  startedAt?: number;
  completedAt?: number;
}

export type UserRole = 'passenger' | 'driver' | 'both';

export interface User {
  id: string;
  // Backend uses a principal internally; here we work with a string ID.
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isDriverMode: boolean;
  createdAt: number;
}

