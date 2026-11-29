// ---------------------------------------------------------------------------
// Shared app-wide types
// ---------------------------------------------------------------------------

export type DeviceType = "LED" | "FAN" | "UNKNOWN" | string;

export interface Device {
  id: string;
  name: string;
  deviceType: DeviceType;
  status: boolean;
  speed?: number;
  leds?: unknown;
  raw?: unknown;
}

export interface User {
  name: string;
  email: string;
  // Passwords now live only as hashes on the backend and are never sent to
  // the client, so this stays optional purely for backward compatibility.
  password?: string;
  mobile?: string;
  accountId?: string;
  // Whether this account has a face enrolled for face login (see
  // /api/auth/face-enroll and /api/auth/face-login on the backend).
  faceEnrolled?: boolean;
}

// Parameters carried by each stack screen. Kept here so every screen and
// every `navigation.navigate(...)` call is type-checked against the same
// source of truth.
export type RootStackParamList = {
  Login: { prefillEmail?: string; prefillPassword?: string } | undefined;
  Register: undefined;
  ForgotPassword: undefined;
  Main: undefined;
  DeviceControl: { device: Device };
  WebViewScreen: { url: string };
  AppAdded: { device?: Device; url?: string; appName: string };
  Notifications: undefined;
  AppPermissions: undefined;
  HelpSupport: undefined;
  FAQs: undefined;
};

// Parameters carried by each bottom-tab screen.
export type MainTabParamList = {
  Home: undefined;
  Scanner: undefined;
  Profile: undefined;
};
