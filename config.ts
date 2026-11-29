// ---------------------------------------------------------------------------
// Central place for backend URLs. Devices themselves stay local
// (AsyncStorage) — these are only for the accounts/auth backend and, later,
// the face-recognition service.
// ---------------------------------------------------------------------------

// EDIT ME: point at your machine's LAN IP when testing on a physical device
// or a real simulator (localhost won't resolve to your dev machine from an
// Android emulator or a physical phone). `localhost` is fine for the iOS
// Simulator only.
//
// Find your LAN IP with `ipconfig getifaddr en0` (Mac) or `ipconfig` (Windows).
// export const API_BASE_URL = "http://192.168.0.12/api";
export const API_BASE_URL = "http://192.168.0.6:4000/api";

// Placeholder for the upcoming Python face-recognition service.
 export const FACE_SERVICE_URL = "http://192.168.0.6:5000";
//export const FACE_SERVICE_URL = "https://facelock-python-2.onrender.com/";
