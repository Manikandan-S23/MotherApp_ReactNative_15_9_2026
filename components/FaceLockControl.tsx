// import React, { useEffect, useRef, useState } from "react";
// import {
//   View,
//   Text,
//   StyleSheet,
//   TouchableOpacity,
//   ActivityIndicator,
//   Alert,
// } from "react-native";
// import { Ionicons } from "@expo/vector-icons";
// import { CameraView, useCameraPermissions } from "expo-camera";
// import AsyncStorage from "@react-native-async-storage/async-storage";
// import { FACE_SERVICE_URL } from "../config";

// interface FaceLockControlProps {
//   deviceId: string;
//   // `isOn` here means "unlocked", matching how DeviceControlScreen already
//   // tracks/persists device.status for every device type.
//   isOn: boolean;
//   onToggle: (value: boolean) => void;
// }

// type CaptureMode = "enroll" | "verify";

// const ENROLLED_KEY_PREFIX = "faceEnrolled:";

// // Small fetch wrapper, same shape as the one in AuthContext: turns a failed
// // request or a non-2xx response into a thrown Error with a readable message.
// async function callFaceService<T>(path: string, body: unknown): Promise<T> {
//   let response: Response;
//   try {
//     response = await fetch(`${FACE_SERVICE_URL}${path}`, {
//       method: "POST",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify(body),
//     });
//   } catch {
//     throw new Error(
//       "Couldn't reach the face service. Check it's running and FACE_SERVICE_URL in config.ts is correct."
//     );
//   }

//   let data: unknown = null;
//   try {
//     data = await response.json();
//   } catch {
//     // no/invalid JSON body, fall through to generic message
//   }

//   if (!response.ok) {
//     const message =
//       (data && typeof data === "object" && "error" in data
//         ? (data as { error?: string }).error
//         : undefined) || `Request failed (${response.status})`;
//     throw new Error(message);
//   }

//   return data as T;
// }

// export default function FaceLockControl({
//   deviceId,
//   isOn,
//   onToggle,
// }: FaceLockControlProps) {
//   const [permission, requestPermission] = useCameraPermissions();
//   const cameraRef = useRef<CameraView | null>(null);

//   const [checkingEnrollment, setCheckingEnrollment] = useState<boolean>(true);
//   const [enrolled, setEnrolled] = useState<boolean>(false);
//   const [cameraMode, setCameraMode] = useState<CaptureMode | null>(null);
//   const [busy, setBusy] = useState<boolean>(false);

//   const enrolledKey = `${ENROLLED_KEY_PREFIX}${deviceId}`;

//   useEffect(() => {
//     (async () => {
//       const saved = await AsyncStorage.getItem(enrolledKey);
//       setEnrolled(saved === "true");
//       setCheckingEnrollment(false);
//     })();
//   }, [enrolledKey]);

//   const openCamera = async (mode: CaptureMode): Promise<void> => {
//     if (!permission?.granted) {
//       const result = await requestPermission();
//       if (!result.granted) {
//         Alert.alert(
//           "Camera permission needed",
//           "Face unlock needs camera access to work."
//         );
//         return;
//       }
//     }
//     setCameraMode(mode);
//   };

//   const closeCamera = (): void => setCameraMode(null);

//   const capture = async (): Promise<void> => {
//     if (!cameraRef.current || busy || !cameraMode) return;
//     try {
//       setBusy(true);
//       const photo = await cameraRef.current.takePictureAsync({
//         base64: true,
//         quality: 0.5,
//       });
//       if (!photo?.base64) {
//         throw new Error("Couldn't capture a photo. Please try again.");
//       }

//       if (cameraMode === "enroll") {
//         const result = await callFaceService<{ samples: number }>("/enroll", {
//           device_id: deviceId,
//           image_base64: photo.base64,
//         });
//         await AsyncStorage.setItem(enrolledKey, "true");
//         setEnrolled(true);
//         closeCamera();
//         Alert.alert(
//           "Face saved",
//           `Sample ${result.samples} saved. You can enroll a couple more angles for reliability, or start using face unlock now.`
//         );
//       } else {
//         const result = await callFaceService<{ match: boolean; confidence: number }>(
//           "/verify",
//           { device_id: deviceId, image_base64: photo.base64 }
//         );
//         closeCamera();
//         if (result.match) {
//           onToggle(true);
//         } else {
//           Alert.alert(
//             "Face not recognized",
//             `That didn't match the enrolled face (confidence ${Math.round(
//               result.confidence * 100
//             )}%). Try again with better lighting.`
//           );
//         }
//       }
//     } catch (e) {
//       const message = e instanceof Error ? e.message : "Something went wrong";
//       Alert.alert(cameraMode === "enroll" ? "Enroll Failed" : "Verify Failed", message);
//     } finally {
//       setBusy(false);
//     }
//   };

//   const handleLockNow = (): void => onToggle(false);

//   if (checkingEnrollment) {
//     return (
//       <View style={styles.card}>
//         <ActivityIndicator color="#22D3EE" />
//       </View>
//     );
//   }

//   // ---- Camera capture overlay (shared by enroll + verify) ----
//   if (cameraMode) {
//     return (
//       <View style={styles.card}>
//         <View style={styles.cameraWrap}>
//           <CameraView ref={cameraRef} style={styles.camera} facing="front" />
//           <View style={styles.scanFrame} pointerEvents="none" />
//         </View>
//         <Text style={styles.helperText}>
//           {cameraMode === "enroll"
//             ? "Center your face in the frame, then capture."
//             : "Look at the camera to unlock."}
//         </Text>
//         <View style={styles.cameraButtonRow}>
//           <TouchableOpacity
//             style={styles.secondaryBtn}
//             onPress={closeCamera}
//             disabled={busy}
//           >
//             <Text style={styles.secondaryBtnText}>Cancel</Text>
//           </TouchableOpacity>
//           <TouchableOpacity
//             style={[styles.captureBtn, busy && styles.btnDisabled]}
//             onPress={capture}
//             disabled={busy}
//           >
//             {busy ? (
//               <ActivityIndicator color="#0F172A" />
//             ) : (
//               <Ionicons name="camera" size={26} color="#0F172A" />
//             )}
//           </TouchableOpacity>
//         </View>
//       </View>
//     );
//   }

//   // ---- Not enrolled yet ----
//   if (!enrolled) {
//     return (
//       <View style={styles.card}>
//         <View style={[styles.iconCircle, { backgroundColor: "#334155" }]}>
//           <Ionicons name="person-add-outline" size={48} color="#94A3B8" />
//         </View>
//         <Text style={styles.statusText}>NOT SET UP</Text>
//         <Text style={styles.helperText}>
//           Enroll a face before this lock can be unlocked by face.
//         </Text>
//         <TouchableOpacity
//           style={styles.primaryBtn}
//           onPress={() => openCamera("enroll")}
//         >
//           <Text style={styles.primaryBtnText}>Enroll My Face</Text>
//         </TouchableOpacity>
//       </View>
//     );
//   }

//   // ---- Enrolled + locked ----
//   if (!isOn) {
//     return (
//       <View style={styles.card}>
//         <View style={[styles.iconCircle, { backgroundColor: "#334155" }]}>
//           <Ionicons name="lock-closed" size={48} color="#F87171" />
//         </View>
//         <Text style={styles.statusText}>LOCKED</Text>
//         <TouchableOpacity
//           style={styles.primaryBtn}
//           onPress={() => openCamera("verify")}
//         >
//           <Text style={styles.primaryBtnText}>Unlock with Face</Text>
//         </TouchableOpacity>
//         <TouchableOpacity
//           style={styles.linkBtn}
//           onPress={() => openCamera("enroll")}
//         >
//           <Text style={styles.linkBtnText}>Re-enroll face</Text>
//         </TouchableOpacity>
//       </View>
//     );
//   }

//   // ---- Enrolled + unlocked ----
//   return (
//     <View style={styles.card}>
//       <View style={[styles.iconCircle, { backgroundColor: "#22D3EE" }]}>
//         <Ionicons name="lock-open" size={48} color="#0F172A" />
//       </View>
//       <Text style={styles.statusText}>UNLOCKED</Text>
//       <TouchableOpacity style={styles.primaryBtn} onPress={handleLockNow}>
//         <Text style={styles.primaryBtnText}>Lock Now</Text>
//       </TouchableOpacity>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   card: {
//     backgroundColor: "#1E293B",
//     borderRadius: 20,
//     padding: 24,
//     alignItems: "center",
//   },
//   iconCircle: {
//     width: 120,
//     height: 120,
//     borderRadius: 60,
//     justifyContent: "center",
//     alignItems: "center",
//     marginBottom: 16,
//   },
//   statusText: {
//     color: "#fff",
//     fontSize: 20,
//     fontWeight: "700",
//     marginBottom: 12,
//     letterSpacing: 1,
//   },
//   helperText: {
//     color: "#94A3B8",
//     fontSize: 13,
//     textAlign: "center",
//     marginBottom: 20,
//     lineHeight: 19,
//   },
//   primaryBtn: {
//     backgroundColor: "#22D3EE",
//     borderRadius: 12,
//     paddingVertical: 14,
//     paddingHorizontal: 28,
//     alignItems: "center",
//     width: "100%",
//   },
//   primaryBtnText: { color: "#0F172A", fontWeight: "700", fontSize: 15 },
//   linkBtn: { marginTop: 14 },
//   linkBtnText: { color: "#64748B", fontSize: 12.5, fontWeight: "600" },
//   cameraWrap: {
//     width: "100%",
//     aspectRatio: 3 / 4,
//     borderRadius: 16,
//     overflow: "hidden",
//     backgroundColor: "#000",
//     marginBottom: 16,
//   },
//   camera: { flex: 1 },
//   scanFrame: {
//     position: "absolute",
//     top: "15%",
//     left: "15%",
//     right: "15%",
//     bottom: "15%",
//     borderWidth: 2,
//     borderColor: "#22D3EE",
//     borderRadius: 999,
//   },
//   cameraButtonRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 16,
//   },
//   secondaryBtn: {
//     borderWidth: 1.5,
//     borderColor: "#334155",
//     borderRadius: 12,
//     paddingVertical: 12,
//     paddingHorizontal: 20,
//     marginRight: 16,
//   },
//   secondaryBtnText: { color: "#94A3B8", fontWeight: "600", fontSize: 14 },
//   captureBtn: {
//     width: 56,
//     height: 56,
//     borderRadius: 28,
//     backgroundColor: "#22D3EE",
//     justifyContent: "center",
//     alignItems: "center",
//   },
//   btnDisabled: { opacity: 0.6 },
// });


import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FACE_SERVICE_URL } from "../config";

interface FaceLockControlProps {
  deviceId: string;
  // `isOn` here means "unlocked", matching how DeviceControlScreen already
  // tracks/persists device.status for every device type.
  isOn: boolean;
  onToggle: (value: boolean) => void;
}

type CaptureMode = "enroll" | "verify";

const ENROLLED_KEY_PREFIX = "faceEnrolled:";

// How often (ms) to auto-capture a frame while scanning for a face in
// verify mode. Not too fast - each attempt is a full round trip to the
// face service, and a missed/bad frame shouldn't spam retries.
const SCAN_INTERVAL_MS = 1500;

// Cap on how many failed auto-attempts we allow before pausing and telling
// the user, so a face that will never match doesn't retry forever.
const MAX_SCAN_ATTEMPTS = 8;

// Small fetch wrapper, same shape as the one in AuthContext: turns a failed
// request or a non-2xx response into a thrown Error with a readable message.
// async function callFaceService<T>(path: string, body: unknown): Promise<T> {
//   let response: Response;
//   try {
//     response = await fetch(`${FACE_SERVICE_URL}${path}`, {
//       method: "POST",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify(body),
//     });
//   } catch {
//     throw new Error(
//       "Couldn't reach the face service. Check it's running and FACE_SERVICE_URL in config.ts is correct."
//     );
//   }

//   let data: unknown = null;
//   try {
//     data = await response.json();
//   } catch {
//     // no/invalid JSON body, fall through to generic message
//   }

//   if (!response.ok) {
//     const message =
//       (data && typeof data === "object" && "error" in data
//         ? (data as { error?: string }).error
//         : undefined) || `Request failed (${response.status})`;
//     throw new Error(message);
//   }

//   return data as T;
// }


async function callFaceService<T>(
  path: string,
  body: unknown
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(
      `${FACE_SERVICE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );
  } catch {
    throw new Error(
      "Couldn't reach the face service. Check it's running and FACE_SERVICE_URL in config.ts is correct."
    );
  }

  let data: unknown = null;

  try {
    data = await response.json();
  } catch {
    // no/invalid JSON body
  }

  if (!response.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data
        ? (data as { error?: string }).error
        : undefined;

    throw new Error(
      message || `Request failed (${response.status})`
    );
  }

  return data as T;
}

export default function FaceLockControl({
  deviceId,
  isOn,
  onToggle,
}: FaceLockControlProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  const [checkingEnrollment, setCheckingEnrollment] = useState<boolean>(true);
  const [enrolled, setEnrolled] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<CaptureMode | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  // Only used in verify mode: are we actively auto-scanning frames?
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  const scanTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanAttempts = useRef<number>(0);
  // Guards against overlapping requests and against a verify response
  // landing after the camera's already been closed/cancelled.
  const inFlight = useRef<boolean>(false);
  const cancelled = useRef<boolean>(false);

  const enrolledKey = `${ENROLLED_KEY_PREFIX}${deviceId}`;

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(enrolledKey);
      setEnrolled(saved === "true");
      setCheckingEnrollment(false);
    })();
  }, [enrolledKey]);

  // Always clear the scan loop on unmount so it can't keep firing after
  // the screen is gone.
  useEffect(() => {
    return () => stopScanning();
  }, []);

  const stopScanning = (): void => {
    cancelled.current = true;
    if (scanTimer.current) {
      clearInterval(scanTimer.current);
      scanTimer.current = null;
    }
    setScanning(false);
    scanAttempts.current = 0;
  };

  const openCamera = async (mode: CaptureMode): Promise<void> => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert(
          "Camera permission needed",
          "Face unlock needs camera access to work."
        );
        return;
      }
    }
    setCameraMode(mode);
  };

  const closeCamera = (): void => {
    stopScanning();
    setCameraMode(null);
  };

  // Grabs one frame and runs it through /verify. Returns quietly (no
  // Alert) on a non-match or a transient error, since this fires
  // automatically and repeatedly - only loud-fails on the final attempt.
  const attemptVerify = async (): Promise<void> => {
    if (!cameraRef.current || inFlight.current || cancelled.current) return;
    inFlight.current = true;
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.5,
      });
      if (!photo?.base64 || cancelled.current) return;

      const result = await callFaceService<{ match: boolean; confidence: number }>(
        "/verify",
        { device_id: deviceId, image_base64: photo.base64 }
      );
      if (cancelled.current) return;

      if (result.match) {
        stopScanning();
        setCameraMode(null);
        onToggle(true);
        return;
      }

      scanAttempts.current += 1;
      setScanMessage("Face not recognized yet, keep looking at the camera...");
      if (scanAttempts.current >= MAX_SCAN_ATTEMPTS) {
        stopScanning();
        setCameraMode(null);
        Alert.alert(
          "Face not recognized",
          `Best match confidence was ${Math.round(
            result.confidence * 100
          )}%. Try again with better lighting, or re-enroll your face.`
        );
      }
    } catch (e) {
      // Frames with no/multiple faces, or a transient network hiccup, just
      // count as a missed attempt rather than popping an Alert each time.
      scanAttempts.current += 1;
      const message = e instanceof Error ? e.message : "Something went wrong";
      setScanMessage(message);
      if (scanAttempts.current >= MAX_SCAN_ATTEMPTS) {
        stopScanning();
        setCameraMode(null);
        Alert.alert("Verify Failed", message);
      }
    } finally {
      inFlight.current = false;
    }
  };

  // Starts the continuous scan loop as soon as the verify camera mounts.
  const beginScanning = (): void => {
    cancelled.current = false;
    scanAttempts.current = 0;
    setScanMessage("Position your face in the frame...");
    setScanning(true);
    scanTimer.current = setInterval(() => {
      void attemptVerify();
    }, SCAN_INTERVAL_MS);
    // Fire the first attempt right away rather than waiting a full interval.
    void attemptVerify();
  };

  useEffect(() => {
    if (cameraMode === "verify") {
      beginScanning();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraMode]);

  // Enroll stays a deliberate, manual capture - worth getting one clean,
  // well-framed shot rather than auto-firing.
  const captureEnroll = async (): Promise<void> => {
    if (!cameraRef.current || busy) return;
    try {
      setBusy(true);
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.5,
      });
      if (!photo?.base64) {
        throw new Error("Couldn't capture a photo. Please try again.");
      }

      const result = await callFaceService<{ samples: number }>("/enroll", {
        device_id: deviceId,
        image_base64: photo.base64,
      });
      await AsyncStorage.setItem(enrolledKey, "true");
      setEnrolled(true);
      closeCamera();
      Alert.alert(
        "Face saved",
        `Sample ${result.samples} saved. You can enroll a couple more angles for reliability, or start using face unlock now.`
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong";
      Alert.alert("Enroll Failed", message);
    } finally {
      setBusy(false);
    }
  };

  const handleLockNow = (): void => onToggle(false);

  if (checkingEnrollment) {
    return (
      <View style={styles.card}>
        <ActivityIndicator color="#22D3EE" />
      </View>
    );
  }

  // ---- Camera capture overlay (shared by enroll + verify) ----  
  if (cameraMode) {
    return (
      <View style={styles.card}>
        <View style={styles.cameraWrap}>
          <CameraView ref={cameraRef} style={styles.camera} facing="front" />
          <View style={styles.scanFrame} pointerEvents="none" />
        </View>
        <Text style={styles.helperText}>
          {cameraMode === "enroll"
            ? "Center your face in the frame, then capture."
            : scanMessage || "Look at the camera to unlock."}
        </Text>
        <View style={styles.cameraButtonRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={closeCamera}
            disabled={cameraMode === "enroll" && busy}
          >
            <Text style={styles.secondaryBtnText}>Cancel</Text>
          </TouchableOpacity>
          {cameraMode === "enroll" ? (
            <TouchableOpacity
              style={[styles.captureBtn, busy && styles.btnDisabled]}
              onPress={captureEnroll}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator color="#0F172A" />
              ) : (
                <Ionicons name="camera" size={26} color="#0F172A" />
              )}
            </TouchableOpacity>
          ) : (
            // Verify mode: no capture button - it's scanning on its own.
            <View style={styles.captureBtn}>
              {scanning ? (
                <ActivityIndicator color="#0F172A" />
              ) : (
                <Ionicons name="scan" size={26} color="#0F172A" />
              )}
            </View>
          )}
        </View>
      </View>
    );
  }

  // ---- Not enrolled yet ----
  if (!enrolled) {
    return (
      <View style={styles.card}>
        <View style={[styles.iconCircle, { backgroundColor: "#334155" }]}>
          <Ionicons name="person-add-outline" size={48} color="#94A3B8" />
        </View>
        <Text style={styles.statusText}>NOT SET UP</Text>
        <Text style={styles.helperText}>
          Enroll a face before this lock can be unlocked by face.
        </Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => openCamera("enroll")}
        >
          <Text style={styles.primaryBtnText}>Enroll My Face</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---- Enrolled + locked ----
  if (!isOn) {
    return (
      <View style={styles.card}>
        <View style={[styles.iconCircle, { backgroundColor: "#334155" }]}>
          <Ionicons name="lock-closed" size={48} color="#F87171" />
        </View>
        <Text style={styles.statusText}>LOCKED</Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => openCamera("verify")}
        >
          <Text style={styles.primaryBtnText}>Unlock with Face</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.linkBtn}
          onPress={() => openCamera("enroll")}
        >
          <Text style={styles.linkBtnText}>Re-enroll face</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---- Enrolled + unlocked ----
  return (
    <View style={styles.card}>
      <View style={[styles.iconCircle, { backgroundColor: "#22D3EE" }]}>
        <Ionicons name="lock-open" size={48} color="#0F172A" />
      </View>
      <Text style={styles.statusText}>UNLOCKED</Text>
      <TouchableOpacity style={styles.primaryBtn} onPress={handleLockNow}>
        <Text style={styles.primaryBtnText}>Lock Now</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  statusText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
    letterSpacing: 1,
  },
  helperText: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 19,
  },
  primaryBtn: {
    backgroundColor: "#22D3EE",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 28,
    alignItems: "center",
    width: "100%",
  },
  primaryBtnText: { color: "#0F172A", fontWeight: "700", fontSize: 15 },
  linkBtn: { marginTop: 14 },
  linkBtnText: { color: "#64748B", fontSize: 12.5, fontWeight: "600" },
  cameraWrap: {
    width: "100%",
    aspectRatio: 3 / 4,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#000",
    marginBottom: 16,
  },
  camera: { flex: 1 },
  scanFrame: {
    position: "absolute",
    top: "15%",
    left: "15%",
    right: "15%",
    bottom: "15%",
    borderWidth: 2,
    borderColor: "#22D3EE",
    borderRadius: 999,
  },
  cameraButtonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: "#334155",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginRight: 16,
  },
  secondaryBtnText: { color: "#94A3B8", fontWeight: "600", fontSize: 14 },
  captureBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#22D3EE",
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.6 },
});