import React, { useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CameraView } from "expo-camera";

interface FaceCaptureProps {
  helperText: string;
  busy: boolean;
  onCapture: (base64: string) => void;
  onCancel: () => void;
}

// Light-theme camera capture block, shared by LoginScreen (face login) and
// ProfileScreen (enrolling a face). FaceLockControl has its own dark-themed
// version of this for device unlock, which is a separate use case.
export default function FaceCapture({
  helperText,
  busy,
  onCapture,
  onCancel,
}: FaceCaptureProps) {
  const cameraRef = useRef<CameraView | null>(null);

  const handleCapture = async (): Promise<void> => {
    if (!cameraRef.current || busy) return;
    const photo = await cameraRef.current.takePictureAsync({
      base64: true,
      quality: 0.5,
    });
    if (photo?.base64) {
      onCapture(photo.base64);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.cameraWrap}>
        <CameraView ref={cameraRef} style={styles.camera} facing="front" />
        <View style={styles.scanFrame} pointerEvents="none" />
      </View>
      <Text style={styles.helperText}>{helperText}</Text>
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onCancel} disabled={busy}>
          <Text style={styles.secondaryBtnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.captureBtn, busy && styles.btnDisabled]}
          onPress={handleCapture}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Ionicons name="camera" size={26} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const ACCENT = "#2563EB";

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  cameraWrap: {
    width: "100%",
    aspectRatio: 3 / 4,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#000",
    marginBottom: 14,
  },
  camera: { flex: 1 },
  scanFrame: {
    position: "absolute",
    top: "15%",
    left: "15%",
    right: "15%",
    bottom: "15%",
    borderWidth: 2,
    borderColor: ACCENT,
    borderRadius: 999,
  },
  helperText: {
    color: "#64748B",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 19,
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  secondaryBtnText: { color: "#64748B", fontWeight: "600", fontSize: 14 },
  captureBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ACCENT,
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.6 },
});
