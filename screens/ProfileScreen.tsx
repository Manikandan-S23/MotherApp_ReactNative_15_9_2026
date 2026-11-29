import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  TextInput
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useCameraPermissions } from "expo-camera";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { CompositeScreenProps } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../context/AuthContext";
import { MainTabParamList, RootStackParamList } from "../types";
import FaceCapture from "../components/FaceCapture";
import { showError, showSuccess } from "../utils/toast";

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, "Profile">,
  NativeStackScreenProps<RootStackParamList>
>;

function getInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const initials = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "");
  return initials.join("") || "?";
}

interface SettingsRow {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  danger?: boolean;
}

export default function ProfileScreen({ navigation }: Props) {
  const { user, logout, enrollFaceForLogin, disableFaceLogin, updateProfile } =
    useAuth();
  const [showFaceCamera, setShowFaceCamera] = useState<boolean>(false);
  const [faceBusy, setFaceBusy] = useState<boolean>(false);
  const [permission, requestPermission] = useCameraPermissions();

  const [editing, setEditing] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>("");
  const [editMobile, setEditMobile] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  const startEditing = (): void => {
    setEditName(user?.name || "");
    setEditMobile(user?.mobile || "");
    setEditing(true);
  };

  const handleSaveProfile = async (): Promise<void> => {
    if (!editName.trim()) {
      showError("Name required", "Please enter your name.");
      return;
    }
    if (!/^\+?\d{10,15}$/.test(editMobile.replace(/[\s-]/g, ""))) {
      showError(
        "Invalid mobile number",
        "Enter a valid mobile number (10-15 digits)."
      );
      return;
    }
    try {
      setSaving(true);
      await updateProfile(editName.trim(), editMobile);
      setEditing(false);
      showSuccess("Profile updated", "Your details have been saved.");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong";
      showError("Couldn't update profile", message);
    } finally {
      setSaving(false);
    }
  };

  const handleSetUpFacePress = async (): Promise<void> => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        // Alert.alert(
        //   "Camera permission needed",
        //   "Setting up face login needs camera access."
        // );
        showError(
          "Camera permission needed",
          "Setting up face login needs camera access."
        );
        return;
      }
    }
    setShowFaceCamera(true);
  };

  const handleFaceCaptured = async (base64: string): Promise<void> => {
    try {
      setFaceBusy(true);
      await enrollFaceForLogin(base64);
      setShowFaceCamera(false);
      // Alert.alert(
      //   "Face Login Enabled",
      //   "You can now log in with your face from the login screen."
      // );
      showSuccess(
        "Face Login Enabled",
        "You can now log in with just your face."
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong";
      // Alert.alert("Couldn't Set Up Face Login", message);
      showError("Couldn't Set Up Face Login", message);
    } finally {
      setFaceBusy(false);
    }
  };

  const confirmDisableFaceLogin = (): void => {
    Alert.alert(
      "Turn Off Face Login",
      "You'll need your password to log in next time.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Turn Off",
          style: "destructive",
          onPress: async () => {
            try {
              await disableFaceLogin();
            } catch (e) {
              const message =
                e instanceof Error ? e.message : "Something went wrong";
              // Alert.alert("Couldn't Turn Off Face Login", message);
              showError("Couldn't Turn Off Face Login", message);
            }
          },
        },
      ]
    );
  };

  const confirmLogout = (): void => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log Out", style: "destructive", onPress: () => logout() },
    ]);
  };

  const settingsRows: SettingsRow[] = [
    {
      icon: "notifications-outline",
      label: "Notifications",
      onPress: () => navigation.navigate("Notifications"),
    },
    {
      icon: "shield-checkmark-outline",
      label: "App Permissions",
      onPress: () => navigation.navigate("AppPermissions"),
    },
    {
      icon: "help-circle-outline",
      label: "Help & Support",
      onPress: () => navigation.navigate("HelpSupport"),
    },
    {
      icon: "information-circle-outline",
      label: "About",
      onPress: () => Alert.alert("Innotrat", "Version 1.0.0"),
    },
  ];

  return (
    // <SafeAreaView style={styles.safeArea}>
    <SafeAreaView style={[styles.safeArea, { paddingTop: 30 }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.header}>My Profile</Text>

        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
          </View>
          <Text style={styles.name}>{user?.name || "User"}</Text>
          <Text style={styles.email}>{user?.email || "—"}</Text>
        </View>

        {/* <Text style={styles.sectionLabel}>USER DETAILS</Text>
        <View style={styles.sectionBox}>
          <DetailRow label="Name" value={user?.name || "—"} />
          <DetailRow label="Email" value={user?.email || "—"} />
          <DetailRow label="Mobile" value={user?.mobile || "Not added"} />
        </View> */}

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>USER DETAILS</Text>
          {!editing && (
            <TouchableOpacity
              onPress={startEditing}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.editLink}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.sectionBox}>
          {editing ? (
            <View style={styles.editPad}>
              <Text style={styles.editLabel}>Name</Text>
              <TextInput
                style={styles.editInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Full name"
                placeholderTextColor="#94A3B8"
              />
              <Text style={styles.editLabel}>Email (cannot be changed)</Text>
              <TextInput
                style={[styles.editInput, styles.editInputDisabled]}
                value={user?.email || ""}
                editable={false}
              />
              <Text style={styles.editLabel}>Mobile</Text>
              <TextInput
                style={styles.editInput}
                value={editMobile}
                onChangeText={setEditMobile}
                keyboardType="phone-pad"
                maxLength={16}
                placeholder="9876543210"
                placeholderTextColor="#94A3B8"
              />
              <View style={styles.editButtonRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setEditing(false)}
                  disabled={saving}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, saving && { opacity: 0.6 }]}
                  onPress={handleSaveProfile}
                  disabled={saving}
                >
                  <Text style={styles.saveBtnText}>
                    {saving ? "Saving..." : "Save"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <DetailRow label="Name" value={user?.name || "—"} />
              <DetailRow label="Email" value={user?.email || "—"} />
              <DetailRow
                label="Mobile"
                value={user?.mobile || "Not added"}
                isLast
              />
            </>
          )}
        </View>

        <Text style={styles.sectionLabel}>FACE LOGIN</Text>
        <View style={styles.sectionBox}>
          {showFaceCamera ? (
            <View style={styles.faceCameraPad}>
              <FaceCapture
                helperText="Center your face in the frame, then capture."
                busy={faceBusy}
                onCapture={handleFaceCaptured}
                onCancel={() => setShowFaceCamera(false)}
              />
            </View>
          ) : user?.faceEnrolled ? (
            <>
              <View style={[styles.detailRow]}>
                <Text style={styles.detailLabel}>Status</Text>
                <Text style={[styles.detailValue, { color: "#16A34A" }]}>
                  Enabled
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.settingsRow, styles.noBorder]}
                activeOpacity={0.7}
                onPress={handleSetUpFacePress}
              >
                <Ionicons name="refresh-outline" size={19} color="#334155" />
                <Text style={styles.settingsLabel}>Re-enroll Face</Text>
                <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingsRow, styles.noBorder]}
                activeOpacity={0.7}
                onPress={confirmDisableFaceLogin}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={19}
                  color="#EF4444"
                />
                <Text style={[styles.settingsLabel, { color: "#EF4444" }]}>
                  Turn Off Face Login
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[styles.settingsRow, styles.noBorder]}
              activeOpacity={0.7}
              onPress={handleSetUpFacePress}
            >
              <Ionicons name="scan-outline" size={19} color="#334155" />
              <Text style={styles.settingsLabel}>Set Up Face Login</Text>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.sectionLabel}>SETTINGS</Text>
        <View style={styles.sectionBox}>
          {settingsRows.map((row, index) => (
            <TouchableOpacity
              key={row.label}
              style={[
                styles.settingsRow,
                index === settingsRows.length - 1 && styles.noBorder,
              ]}
              activeOpacity={0.7}
              onPress={row.onPress}
            >
              <Ionicons name={row.icon} size={19} color="#334155" />
              <Text style={styles.settingsLabel}>{row.label}</Text>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={confirmLogout}
          activeOpacity={0.85}
        >
          <Ionicons name="log-out-outline" size={18} color="#EF4444" />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  isLast,
}: {
  label: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.detailRow, isLast && styles.noBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F4F6FA" },
  container: { padding: 20, paddingTop: 15, paddingBottom: 32 },
  header: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 18,
  },
  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingVertical: 26,
    alignItems: "center",
    marginBottom: 22,
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  avatarText: { color: "#FFFFFF", fontSize: 24, fontWeight: "700" },
  name: { fontSize: 17, fontWeight: "700", color: "#0F172A" },
  email: { fontSize: 13, color: "#64748B", marginTop: 2 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 4,
  },
  sectionBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 22,
    paddingHorizontal: 16,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  detailLabel: { color: "#64748B", fontSize: 13 },
  detailValue: { color: "#0F172A", fontSize: 13, fontWeight: "600" },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    gap: 12,
  },
  settingsLabel: { flex: 1, color: "#0F172A", fontSize: 14, fontWeight: "500" },
  noBorder: { borderBottomWidth: 0 },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderRadius: 14,
    paddingVertical: 14,
  },
  logoutText: { color: "#EF4444", fontWeight: "700", fontSize: 14 },
  faceCameraPad: { paddingVertical: 16 },


    sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  editLink: { color: "#2563EB", fontSize: 13, fontWeight: "700", marginBottom: 4 },
  editPad: { paddingVertical: 14 },
  editLabel: { color: "#64748B", fontSize: 12, fontWeight: "600", marginBottom: 6, marginTop: 6 },
  editInput: {
    borderWidth: 1.2,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  editInputDisabled: { color: "#94A3B8", backgroundColor: "#F1F5F9" },
  editButtonRow: { flexDirection: "row", justifyContent: "flex-end", gap: 12, marginTop: 16 },
  cancelBtn: {
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  cancelBtnText: { color: "#64748B", fontWeight: "600", fontSize: 14 },
  saveBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 22,
  },
  saveBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
});
