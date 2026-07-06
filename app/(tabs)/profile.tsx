"use client";

import {
  getImgAsBase64ByFileName,
  uploadProfileImage
} from "@/api";
import CustomAlert from "@/components/custom-alert";
import { PhotoOptionsModal } from "@/components/profile/PhotoOptionsModal";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useIsFocused } from "@react-navigation/native";
import Constants from 'expo-constants';
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import {
  BriefcaseBusiness,
  Building2,
  Calendar,
  Camera,
  Droplet,
  IdCard,
  LogOut,
  Mail,
  Moon,
  Phone,
  Sun,
  User as UserIcon
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface UserData {
  userfullname: string;
  employeeCode: string;
  designation: string;
  employeeDepartment: string;
  officeEmail: string;
  employeeContactNumber: string;
  alternateContactNumber: string;
  employeeGender: string;
  employeeDob: string;
  bloodGroup: string;
}


export default function Profile() {
  const { colors, isDark, toggleTheme } = useTheme();
  const isFocused = useIsFocused();
  const { logout, user, isAuthInitializing, isLoggingOut, fetchAndSetFullUserDetails } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [imageLoading, setImageLoading] = useState(false);
  const [profileImageBase64, setProfileImageBase64] = useState<string | null>(null);
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [alertInfo, setAlertInfo] = useState<any>({
    visible: false,
    type: "success",
    message: "",
    title: "",
    onClose: () => { },
    onCancel: () => { },
  });

  useEffect(() => {
    loadUserData();
    loadUserPreferences();
  }, [user]);

  useEffect(() => {
    const fetchProfileImage = async () => {
      setImageLoading(true);

      console.log("user", user);

      if (user?.employee_image) {
        const isLikelyBase64 = user.employee_image.length > 200 && /^[a-zA-Z0-9+/=]+$/.test(user.employee_image.replace(/[\r\n\t ]/g, ''));

        // If it's already a local URI, full URL, or raw base64 string, use it
        if (user.employee_image.startsWith('file:') ||
          user.employee_image.startsWith('content:') ||
          user.employee_image.startsWith('http') ||
          user.employee_image.startsWith('data:') ||
          isLikelyBase64) {

          let imageSrc = user.employee_image;
          if (isLikelyBase64 && !user.employee_image.startsWith('data:')) {
            imageSrc = `data:image/jpeg;base64,${user.employee_image}`;
          }

          setProfileImageBase64(imageSrc);
          setImageLoading(false);
          return;
        }

        try {
          const base64Data = await getImgAsBase64ByFileName(user.employee_image);
          if (base64Data?.data) {
            const imageSrc = base64Data.data.startsWith('data:image')
              ? base64Data.data
              : `data:image/jpeg;base64,${base64Data.data}`;
            setProfileImageBase64(imageSrc);
          } else {
            // API returned successfully but no data - silently handle
            setProfileImageBase64(null);
          }
        } catch (error: any) {
          console.error("Failed to fetch base64 image:", error);
          setProfileImageBase64(null);

          // Only show alert for actual network/API errors, not missing data
          if (error?.message && (
            error.message.toLowerCase().includes('network') ||
            error.message.toLowerCase().includes('fetch') ||
            error.message.toLowerCase().includes('timeout') ||
            error.message.toLowerCase().includes('connection')
          )) {
            setAlertInfo({
              visible: true,
              type: "info",
              title: "Photo Unavailable",
              message: "We couldn't load your profile photo at this time.",
              onConfirm: () => setAlertInfo((a: any) => ({ ...a, visible: false })),
              onCancel: undefined,
            });
          }
        } finally {
          setImageLoading(false);
        }
      } else {
        setProfileImageBase64(null);
        setImageLoading(false);
      }
    };

    fetchProfileImage();
  }, [user?.employee_image]);

  console.log("profileImageBase64", profileImageBase64);

  // Handles selection and storing of profile image
  const handleProfileImagePick = async () => {
    setIsPhotoModalVisible(true);
  };

  const launchPicker = async () => {
    try {
      // Ask permission if needed
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        setAlertInfo({
          visible: true,
          type: "error",
          title: "Media Access Required",
          message:
            "Please grant access to your media library to update your profile photo.",
          onConfirm: () => setAlertInfo((a: any) => ({ ...a, visible: false })),
          onCancel: undefined,
        });
        return;
      }
      // Launch image picker
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.7,
        aspect: [1, 1],
      });

      console.log("result", result);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageLoading(true);
        const uri = result.assets[0].uri;

        console.log("uri", uri);

        if (user?.employee_id) {
          const status = user.employee_image ? 2 : 1;
          await uploadProfileImage(user.employee_id, uri, status);
        }

        console.log("user", user);



        if (user?.user_id) {
          await fetchAndSetFullUserDetails(user.user_id);
        }
      }
    } catch (error: any) {
      console.error("Image picking error:", error);
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Photo Selection Failed",
        message: "Unable to select the image. Please try again or choose a different photo.",
        onConfirm: () => setAlertInfo((a: any) => ({ ...a, visible: false })),
        onCancel: undefined,
      });
    } finally {
      setImageLoading(false);
    }
  };

  const handleRemoveProfileImage = async () => {
    try {
      setImageLoading(true);
      if (user?.employee_id) {
        await uploadProfileImage(user.employee_id, null, 3);
      }

      if (user?.user_id) {
        await fetchAndSetFullUserDetails(user.user_id);
      }

      setAlertInfo({
        visible: true,
        type: "success",
        title: "Success",
        message: "Profile photo removed successfully.",
        onConfirm: () => setAlertInfo((a: any) => ({ ...a, visible: false })),
      });
    } catch (error: any) {
      console.error("Error removing image:", error);
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Action Failed",
        message: "We encountered an issue removing your profile photo. Please try again.",
        onConfirm: () => setAlertInfo((a: any) => ({ ...a, visible: false })),
      });
    } finally {
      setImageLoading(false);
    }
  };

  const loadUserData = async () => {
    try {
      setLoading(true);
      let userData: UserData | null = null;

      try {
        const storedUserData = await AsyncStorage.getItem("user");
        if (storedUserData) {
          const parsedData = JSON.parse(storedUserData);

          userData = {
            userfullname: parsedData.user_full_name || "",
            employeeCode: parsedData.employee_code || "",
            designation: parsedData.designation || "",
            employeeDepartment: parsedData.emp_department || "",
            officeEmail: parsedData.office_email || "",
            employeeContactNumber: parsedData.emp_contact_number || "",
            alternateContactNumber: parsedData.alternate_contact_number || "",
            employeeGender: parsedData.emp_gender || "",
            employeeDob: parsedData.emp_dob || "",
            bloodGroup: parsedData.blood_group || "",
          };
        }
      } catch (parseError) {
        console.log(
          "Data not stored as JSON object, trying individual keys..."
        );
      }

      // Optionally handle more data structure fallback here...

      setUserData(userData);
    } catch (error) {
      console.error("Error loading user data:", error);
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Request Failed",
        message: "We couldn't load your profile details at this time. Please check your connection.",
        onConfirm: () => setAlertInfo((a: any) => ({ ...a, visible: false })),
        onCancel: undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  const getRoleDisplayName = (role: string) => {
    switch (role.toLowerCase()) {
      case "employee":
        return "Employee";
      case "admin":
        return "Administrator";
      case "manager":
        return "Manager";
      default:
        return role;
    }
  };

  const getUserTypeDisplayName = (type: string) => {
    switch (type) {
      case "10":
        return "Standard User";
      case "20":
        return "Premium User";
      case "30":
        return "Admin User";
      default:
        return `${type}`;
    }
  };

  const maskPassword = (password: string) => {
    if (!password) return "Not available";
    return "•".repeat(12) + " (Encrypted)";
  };

  const handleLogout = () => {
    setAlertInfo({
      visible: true,
      type: "warning",
      title: "Logout",
      message:
        "Are you sure you want to logout? This will clear all your data.",
      onConfirm: async () => {
        setAlertInfo((a: any) => ({ ...a, visible: false }));
        try {
          setLoading(true);
          await logout();
          setAlertInfo({
            visible: true,
            type: "success",
            title: "Logged Out",
            message: "You have been successfully logged out.",
            onConfirm: () =>
              setAlertInfo((a: any) => ({ ...a, visible: false })),
            onCancel: undefined,
          });
        } catch (error) {
          console.error("Error during logout:", error);
          setAlertInfo({
            visible: true,
            type: "error",
            title: "Application Error",
            message: "An error occurred during logout. Please try again or check your connection.",
            onConfirm: () =>
              setAlertInfo((a: any) => ({ ...a, visible: false })),
            onCancel: undefined,
          });
        } finally {
          setLoading(false);
        }
      },
      onCancel: () => setAlertInfo((a: any) => ({ ...a, visible: false })),
    });
  };

  const saveUserPreferences = async () => {
    try {
      const preferences = {
        notificationsEnabled,
        biometricEnabled,
        isDark,
      };
      await AsyncStorage.setItem(
        "userPreferences",
        JSON.stringify(preferences)
      );
    } catch (error) {
      console.error("Error saving preferences:", error);
    }
  };

  function getFirstLetterCapital(str: string | undefined): string {
    if (!str || typeof str !== "string") return "";
    return str.charAt(0).toUpperCase();
  }

  const loadUserPreferences = async () => {
    try {
      const preferences = await AsyncStorage.getItem("userPreferences");
      if (preferences) {
        const parsed = JSON.parse(preferences);
        setNotificationsEnabled(parsed.notificationsEnabled ?? true);
        setBiometricEnabled(parsed.biometricEnabled ?? false);
      }
    } catch (error) {
      console.error("Error loading preferences:", error);
    }
  };

  const isLogoutButtonDisabled = isAuthInitializing || isLoggingOut;

  if (isAuthInitializing || isLoggingOut || loading) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          {isLoggingOut ? "Logging out..." : (loading ? "Please wait..." : "Loading...")}
        </Text>
      </View>
    );
  }

  // console.log(userData?.employeeDepartment);

  return (
    <>
      {isFocused && <StatusBar style="light" backgroundColor={colors.backgroundGradient[0]} />}
      {alertInfo.visible && (
        <CustomAlert
          type={alertInfo.type}
          message={alertInfo.message}
          title={alertInfo.title}
          onConfirm={alertInfo.onConfirm}
          onCancel={alertInfo.onCancel}
        />
      )}
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={["top"]}
      >
        <PhotoOptionsModal
          visible={isPhotoModalVisible}
          onClose={() => setIsPhotoModalVisible(false)}
          onChooseFromLibrary={launchPicker}
          onRemovePhoto={handleRemoveProfileImage}
          hasExistingPhoto={!!user?.employee_image}
          colors={colors}
        />
        <ScrollView style={styles.scrollView}>
          {/* Header with Gradient */}
          <LinearGradient
            colors={colors.backgroundGradient}
            style={styles.headerGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.header}>
              <View style={styles.profileImageContainer}>
                <View style={styles.profileImageCircle}>
                  {imageLoading ? (
                    <ActivityIndicator size="large" color="white" />
                  ) : profileImageBase64 ? (
                    <Image
                      source={{ uri: profileImageBase64 }}
                      style={{
                        width: 120,
                        height: 120,
                        borderRadius: 60,
                        resizeMode: "cover",
                      }}
                    />
                  ) : (
                    <Text
                      style={[
                        styles.name,
                        { fontSize: 48, fontWeight: "bold" },
                      ]}
                    >
                      {getFirstLetterCapital(user?.user_full_name) || "U"}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={handleProfileImagePick}
                  activeOpacity={0.8}
                  accessibilityLabel="Change profile image"
                >
                  <Camera size={18} color="#1E88E5" />
                </TouchableOpacity>
              </View>
              <Text style={styles.name}>
                {userData?.userfullname || "User Name"}
              </Text>
              <Text style={styles.jobTitle}>
                {getRoleDisplayName(userData?.officeEmail || "")}
              </Text>
              <View style={styles.badgeContainer}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {userData?.employeeContactNumber || "N/A"}
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {getUserTypeDisplayName(userData?.employeeCode || "")}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.versionContainer}>
              <Text style={styles.versionText}>v{Constants.expoConfig?.version}</Text>
            </View>
          </LinearGradient>

          {/* Personal Information Section */}
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Account Information
              </Text>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <UserIcon size={20} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Full Name
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.userfullname || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.success + "20" },
                ]}
              >
                <IdCard size={20} color={colors.success} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Employee Code
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.employeeCode || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.warning + "20" },
                ]}
              >
                <BriefcaseBusiness size={20} color={colors.warning} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Designation
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {getRoleDisplayName(userData?.designation || "")}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.secondary + "20" },
                ]}
              >
                <Building2 size={20} color={colors.secondary} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Employee Department
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.employeeDepartment || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.secondary + "20" },
                ]}
              >
                <Mail size={20} color={colors.success} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Office Email
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.officeEmail || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <Phone size={20} color={colors.text} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Contact Number
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.employeeContactNumber || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <Phone size={20} color={colors.primaryLight} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Alternate Contact Number
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.alternateContactNumber || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <UserIcon size={20} color={colors.warning} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Gender
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.employeeGender || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <Calendar size={20} color={colors.success} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Date of Birth
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.employeeDob || "Not available"}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <Droplet size={20} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text
                  style={[styles.infoLabel, { color: colors.textSecondary }]}
                >
                  Blood Group
                </Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>
                  {userData?.bloodGroup || "Not available"}
                </Text>
              </View>
            </View>
          </View>

          {/* Settings Section */}
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Preferences
              </Text>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: colors.primary + "20" },
                  ]}
                >
                  {isDark ? (
                    <Moon size={20} color={colors.primary} />
                  ) : (
                    <Sun size={20} color={colors.primary} />
                  )}
                </View>
                <View>
                  <Text style={[styles.settingLabel, { color: colors.text }]}>
                    Dark Mode
                  </Text>
                  <Text
                    style={[
                      styles.settingDescription,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Switch between light and dark theme
                  </Text>
                </View>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{
                  false: colors.border,
                  true: colors.primary + "40",
                }}
                thumbColor={isDark ? colors.primary : colors.textSecondary}
                style={{ marginRight: -15 }}
              />
            </View>
          </View>

          {/* Test Expire Button
            <TouchableOpacity
            style={[styles.logoutButton, { backgroundColor: '#FFA500', marginBottom: 15 }]}
            onPress={async () => {
              const oldToken = await AsyncStorage.getItem("auth_token");
              console.log("---- SESSION EXPIRE TEST TRIGGERED ----");
              console.log("1. Purana (Valid) Token tha:", oldToken ? oldToken.substring(0, 30) + "..." : "No Token found");
              
              await AsyncStorage.setItem("auth_token", "expired_token_123");
              
              const newToken = await AsyncStorage.getItem("auth_token");
              console.log("2. Naya (Invalid) Token set ho gaya (Expire kar diya):", newToken);
              console.log("3. Ab next API call par server ko yahi invalid token jayega aur 401 aayega.");
              console.log("-----------------------------------------");

              alert("Session expired locally! Return home and Try Check-in now.");
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.logoutButtonText}>Test: Expire Session</Text>
          </TouchableOpacity>   */}

          {/* Logout Button */}
          <TouchableOpacity
            style={[styles.logoutButton, { backgroundColor: colors.error }]}
            onPress={() => {
              handleLogout();
            }}
            activeOpacity={0.8}
          >
            <LogOut size={20} color="white" />
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView >
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: 0,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 12,
  },
  headerGradient: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 40,
    marginBottom: -20,
  },
  header: {
    alignItems: "center",
  },
  profileImageContainer: {
    position: "relative",
    marginBottom: 20,
  },
  profileImageCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "rgba(255,255,255,0.3)",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  editButton: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.95)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.4)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  versionContainer: {
    position: "absolute",
    top: 48,
    right: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  versionText: {
    fontSize: 11,
    fontWeight: "700",
    color: "rgba(255,255,255,0.95)",
    letterSpacing: 0.5,
  },
  name: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 6,
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: 0.3,
  },
  jobTitle: {
    fontSize: 15,
    fontWeight: "500",
    marginBottom: 16,
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
    letterSpacing: 0.2,
  },
  badgeContainer: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  badgeText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },
  section: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionHeader: {
    padding: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.04)",
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    opacity: 0.65,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 3,
    letterSpacing: 0.1,
  },
  settingDescription: {
    fontSize: 13,
    lineHeight: 18,
    opacity: 0.7,
    letterSpacing: 0.1,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginBottom: 32,
    marginTop: 8,
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  logoutButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 10,
    letterSpacing: 0.3,
  },
});
