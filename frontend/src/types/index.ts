// Shared application types for RideFair frontend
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
  estimatedFare: FareBreakdown;
  actualFare?: FareBreakdown;
  requestedAt: number;
  matchedAt?: number;
  startedAt?: number;
  completedAt?: number;
  distance?: number;
  duration?: number;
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

export type BackgroundCheckStatus = 'pending' | 'approved' | 'rejected';

export interface Vehicle {
  make: string;
  model: string;
  year: number;
  color: string;
  licensePlate: string;
  photoUrls: string[];
}

export interface DriverProfile {
  userId: string;
  vehicle: Vehicle;
  backgroundCheckStatus: BackgroundCheckStatus;
  backgroundCheckDate: number | null;
  isApproved: boolean;
  isOnline: boolean;
  totalRides: number;
  rating: number;
  acceptanceRate: number;
  createdAt: number;
}

export type PaymentRail = 'mock' | 'stripe' | 'icpLedger';

export type PaymentStatus = 'authorized' | 'captured' | 'released' | 'failed';

export interface PaymentRecord {
  id: string;
  rideId: string;
  passengerId: string;
  driverId?: string;
  rail: PaymentRail;
  authorizedAmount: number;
  capturedAmount?: number;
  fareBreakdown?: FareBreakdown;
  status: PaymentStatus;
  externalRef?: string;
  createdAt: number;
  authorizedAt: number;
  capturedAt?: number;
  releasedAt?: number;
  blockchainProof?: string;
}
