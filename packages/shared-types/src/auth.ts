export type UserRole = 'customer' | 'admin';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  /** Unix timestamp (ms) the access token expires at. */
  expiresAt: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

// --- Phone auth (Firebase) -------------------------------------------------
// The apps verify the phone number with Firebase Phone Auth on-device, then
// exchange the resulting Firebase ID token for our own JWT session:
//   POST /api/v1/auth/client/firebase-login  (customer app)
//   POST /api/v1/auth/staff/firebase-login   (staff app)

export interface FirebaseLoginRequest {
  /** Firebase ID token from a phone-number sign-in (`getIdToken(user)`). */
  idToken: string;
}

export interface StaffFirebaseLoginRequest extends FirebaseLoginRequest {
  /** Stable hardware id — staff accounts are bound to a single device. */
  deviceId: string;
  deviceModel?: string;
  platform: 'ANDROID' | 'IOS';
  fcmToken?: string;
}

export interface OtpAuthTokens {
  accessToken: string;
  refreshToken: string;
  /** Seconds until the access token expires, from issuance. */
  expiresIn: number;
}

/** Customer identity as auto-provisioned from a phone number — no email/name yet. */
export interface OtpAuthUser {
  id: string;
  phone: string;
  role: 'customer';
  email: string | null;
  name: string | null;
}

/** Response of client/firebase-login. */
export interface VerifyOtpResponse {
  user: OtpAuthUser;
  tokens: OtpAuthTokens;
  isNewUser: boolean;
}

/** Caregiver identity returned by staff/firebase-login. */
export interface StaffAuthUser {
  id: string;
  phone: string;
  role: 'CREW';
  kycStatus: string;
}

export interface StaffLoginResponse {
  user: StaffAuthUser;
  tokens: OtpAuthTokens;
  isNewUser: boolean;
}

export interface AddEmailRequest {
  email: string;
  marketingOptIn: boolean;
}

// --- Customer profile (GET / PATCH /api/v1/customer/profile) ---------------

export interface CustomerProfile {
  id: string;
  fullName: string | null;
  email: string | null;
}

/** Send only the fields that changed; the API rejects an empty patch. */
export interface UpdateProfileRequest {
  emailOtp?: string;
  fullName?: string;
  email?: string;
}
