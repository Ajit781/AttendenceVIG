import {
  getOrgLeaveType,
  leaveCount,
  leaveReasonList,
  saveEmpLeaveRequest
} from "@/api";
import CustomAlert from "@/components/alert/CustomAlert";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native'; // Import useFocusEffect and useNavigation
import { useTabsLoading } from "@/context/TabsLoadingContext";
import { StatusBar } from "expo-status-bar";
import {
  CircleAlert as AlertCircle,
  CircleCheck as CheckCircle,
  Clock,
  FileText,
  Hospital,
  Palmtree,
  Plus,
  Sparkles,
  Circle as XCircle,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  View,
  KeyboardAvoidingView,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// --- Type Definitions ---
type LeaveType = {
  leave_type_id: number;
  leave_type_name: string;
  total_days: number;
  used_days: number;
};

type LeaveRequest = {
  leave_request_id: number;
  employee_id: string;
  leave_type_name: string;
  leave_start_date: string;
  leave_end_date: string;
  reason_of_leave: string;
  leave_status: string;
  applied_on: string;
  reject_reason?: string;
  is_half_day?: boolean;
  half_day_session?: string;
};

interface AlertInfo {
  visible: boolean;
  type: "success" | "error";
  message: string;
  context?: "survey_submission" | "autofill_success" | undefined;
}

// Utility function to format a date string yyyy-mm-dd to dd-mm-yyyy
function formatDateDDMMYYYY(dateString: string) {
  if (!dateString) return "";
  const datePart = dateString.split(" ")[0];
  const parts = datePart.split("-");
  if (parts.length !== 3) return dateString;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

const INITIAL_LOAD_LIMIT = 7;
const LOAD_MORE_INCREMENT = 7;

export default function Leave() {
  const { colors, isDark } = useTheme();
  const isFocused = useIsFocused();
  const { user, isAuthInitializing: authLoading } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveSummaries, setLeaveSummaries] = useState<any[]>([]); // This state is not currently used
  const [loading, setLoading] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [count, setCount] = useState<any[]>([]);
  const [showFromDatePicker, setShowFromDatePicker] = useState(false);
  const [showToDatePicker, setShowToDatePicker] = useState(false);
  // New state for showing loader in date picker modal
  const [showDatePickerLoader, setShowDatePickerLoader] = useState(false);


  // --- State for filtering and pagination ---
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [visibleRequestsCount, setVisibleRequestsCount] = useState(INITIAL_LOAD_LIMIT);

  // --- Form states ---
  const [selectedLeaveType, setSelectedLeaveType] = useState<number | null>(
    null
  );
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [eligible, setEligible] = useState(false);
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDaySession, setHalfDaySession] = useState<"first_half" | "second_half" | "">("");
  const [alertInfo, setAlertInfo] = useState<
    AlertInfo & { title?: string; onClose?: () => void; onCancel?: () => void }
  >({
    visible: false,
    type: "success",
    message: "",
    title: "",
    context: undefined,
  });

  // Clear all local state when user becomes null
  useEffect(() => {
    if (!user) {
      setShowModal(false);
      setShowDetailModal(false);
      setSelectedRequest(null);
      setLeaveTypes([]);
      setLeaveRequests([]);
      setLeaveSummaries([]);
      setCount([]);
      setSelectedLeaveType(null);
      setFromDate("");
      setToDate("");
      setReason("");
      setEligible(false);
      setIsHalfDay(false);
      setHalfDaySession("");
      setSubmitting(false);
      setLoading(false);
      setFilterStatus("all");
      setVisibleRequestsCount(INITIAL_LOAD_LIMIT); // Reset pagination
    }
  }, [user]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      setShowModal(false);
      setShowDetailModal(false);
      setSelectedRequest(null);
      setLeaveTypes([]);
      setLeaveRequests([]);
      setLeaveSummaries([]);
      setCount([]);
      setSelectedLeaveType(null);
      setFromDate("");
      setToDate("");
      setReason("");
      setEligible(false);
      setSubmitting(false);
      setIsHalfDay(false);
      setHalfDaySession("");
      setFilterStatus("all");
      setVisibleRequestsCount(INITIAL_LOAD_LIMIT); // Reset pagination
    };
  }, []);

  // Effect to determine eligibility (runs once when user loads/changes)
  useEffect(() => {
    if (user?.date_of_joining) {
      const result = user?.provisional_status;
      setEligible(result);
      if (result) {
        setLoading(false); // If not eligible, no data loading needed, so stop loading state
      }
    } else if (user) {
      // If user exists but date_of_joining is not immediately available or similar
      // Optionally handle initial state if user is present but eligibility not determined
      // For now, let's assume it might still be loading if date_of_joining isn't there initially.
      // Or, if it means they are not yet eligible by default if this info is missing.
    }
  }, [user]);

  // Effect to reset visibleRequestsCount when filters or data change
  useEffect(() => {
    setVisibleRequestsCount(INITIAL_LOAD_LIMIT);
  }, [filterStatus, leaveRequests]);


  // Memoize loadLeaveData to prevent re-creation on every render,
  // which is important for useFocusEffect's dependency array.
  const loadLeaveData = useCallback(async (fromSubmission = false) => {
    // Only proceed if user exists and is not eligible (i.e., is allowed to apply for leave)
    if (!user || eligible) {
      // If not eligible, ensure loading is off so the message can be displayed.
      if (eligible) {
        setLoading(false);
      }
      return;
    }

    try {
      if (!fromSubmission) {
        setLoading(true);
      }
      const [leaveCounts, leaveHistory, orgTypes] = await Promise.all([
        leaveCount(user.employee_id),
        leaveReasonList(user.employee_id),
        getOrgLeaveType(),
      ]);

      console.log("Leave History (raw API data):", leaveHistory);

      setLeaveTypes(transformLeaveData(leaveCounts?.data));
      setLeaveRequests(
        Array.isArray(leaveHistory?.data) ? leaveHistory.data : []
      );
      setCount(Array.isArray(orgTypes?.data) ? orgTypes.data : []);
    } catch (error) {
      console.error("Failed to load leave data:", error);
      setLeaveTypes([]);
      setLeaveRequests([]);
    } finally {
      if (!fromSubmission) {
        setLoading(false);
      }
    }
  }, [user, eligible]); // `transformLeaveData` is a stable utility function, no need to add it to deps.

  // Use useFocusEffect to reload data when the screen comes into focus.
  useFocusEffect(
    useCallback(() => {
      // Only load data if the user is not eligible to apply (i.e., they *are* past provisional period)
      // and user object is available.
      if (user && !eligible) {
        loadLeaveData();
      }
      // If the user *is* eligible (meaning they cannot apply), ensure loading state is off.
      // This handles the case where `eligible` becomes true and `loadLeaveData` is skipped.
      if (eligible) {
        setLoading(false);
      }

      return () => {
        // Optional cleanup: e.g., stop any ongoing animations or reset temporary states
        // This runs when the screen blurs (loses focus)
      };
    }, [user, eligible, loadLeaveData]) // Dependencies for useFocusEffect's callback
  );


  function transformLeaveData(data: any) {
    const leaveType: any = [];
    Object.keys(data).forEach((key) => {
      if (key.startsWith("available_") && key.endsWith("_qty")) {
        const typeCode = key.replace("available_", "").replace("_qty", "");
        const totalKey = `total_${typeCode}_qty`;
        leaveType.push({
          leave_type_id: typeCode.toUpperCase(),
          leave_type_name:
            typeCode.toUpperCase() === "CL"
              ? "Casual Leave"
              : typeCode.toUpperCase() === "SL"
                ? "Sick Leave"
                : typeCode.toUpperCase() === "PL"
                  ? "Privilege Leave"
                  : typeCode.toUpperCase(),
          used_days: (Number(data[totalKey]) - Number(data[key])) || 0,
          total_days: Number(data[totalKey]) || 0,
          remaining_days: Number(data[key]) || 0,
        });
      }
    });
    return leaveType;
  }

  const formatDateToDDMMYYYY = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const handleSubmitLeave = async () => {
    // 1. Basic validation for all leave types
    if (!isHalfDay && !selectedLeaveType) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Category Required",
        message: "Please select a 'Leave Type' before proceeding.",
      });
      return;
    }

    if (!fromDate) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Date Needed",
        message: isHalfDay ? "Please select the 'Leave Date'." : "Please select the 'From Date'.",
      });
      return;
    }

    if (!isHalfDay && !toDate) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Date Needed",
        message: "Please select the 'To Date' for your leave.",
      });
      return;
    }

    // 2. Specific validation for Half-Day
    if (isHalfDay && !halfDaySession) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Half-day Session Choice Required",
        message: "Please specify whether the leave is for the first or second half of the day.",
      });
      return;
    }

    // 3. Reason/Description validation (Mandatory for all)
    if (!reason.trim()) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Remark Required",
        message: "Please provide a brief reason or remark for your leave request.",
      });
      return;
    }

    if (!user) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Session Expired",
        message: "User session information is missing. Please log in again to continue.",
      });
      return;
    }

    try {
      setSubmitting(true);
      const formattedFromDate = formatDateToDDMMYYYY(fromDate);
      const formattedToDate = formatDateToDDMMYYYY(toDate);

      // Map session to numerical value: 1 for First Half, 2 for Second Half, 0 otherwise
      let sessionValue = 0;
      if (isHalfDay) {
        if (halfDaySession === "first_half") {
          sessionValue = 1;
        } else if (halfDaySession === "second_half") {
          sessionValue = 2;
        }
      }

      // Unified API call for both Full-Day and Half-Day leaves
      const data = await saveEmpLeaveRequest(
        user.employee_id,
        selectedLeaveType!,
        formattedFromDate,
        formattedToDate,
        reason,
        isHalfDay,
        sessionValue
      );

      if (data?.status === 0) {
        setAlertInfo({
          visible: true,
          type: "success",
          title: "Request Submitted",
          message: "Your leave application has been successfully submitted for review.",
        });
        setShowModal(false);
        resetForm();
      } else {
        setAlertInfo({
          visible: true,
          type: "error",
          title: "Request Error",
          message:
            data?.message || "We encountered an issue submitting your request. Please try again later.",
        });
      }
      await loadLeaveData(true); // Pass true to indicate this is a submission reload
    } catch (error) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Request Error",
        message: "We encountered an issue submitting your request. Please check your connection and try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedLeaveType(null);
    setFromDate("");
    setToDate("");
    setReason("");
    setIsHalfDay(false);
    setHalfDaySession("");
  };

  const handleAlertConfirm = () => {
    setAlertInfo({ ...alertInfo, visible: false });
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case "approved":
        return <CheckCircle size={18} color={colors.success} />;
      case "rejected":
        return <XCircle size={18} color={colors.error} />;
      case "pending":
        return <Clock size={18} color={colors.warning} />;
      default:
        return <AlertCircle size={18} color={colors.textSecondary} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "approved":
        return colors.success;
      case "rejected":
        return colors.error;
      case "pending":
        return colors.warning;
      default:
        return colors.textSecondary;
    }
  };

  const getLeaveTypeIcon = (name: string, color: string, size = 32) => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes("casual")) return <Palmtree size={size} color={color} />;
    if (lowerName.includes("sick")) return <Hospital size={size} color={color} />;
    if (lowerName.includes("privilege")) return <Sparkles size={size} color={color} />;
    return <FileText size={size} color={color} />;
  };

  const getLeaveTypeColor = (name: string) => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes("casual")) return "#3B82F6"; // Blue
    if (lowerName.includes("sick")) return "#EF4444";   // Red
    if (lowerName.includes("privilege")) return "#8B5CF6"; // Purple
    return colors.primary;
  };

  const filteredLeaveRequests = useMemo(() => {
    if (filterStatus === "all") {
      return leaveRequests;
    }
    return leaveRequests.filter(
      (request) => request.leave_status.toLowerCase() === filterStatus
    );
  }, [leaveRequests, filterStatus]);

  const handleShowMore = () => {
    setVisibleRequestsCount(prevCount => prevCount + LOAD_MORE_INCREMENT);
  };

  // Function to handle opening the date picker with a loader
  const openDatePicker = (setter: React.Dispatch<React.SetStateAction<boolean>>) => {
    setShowDatePickerLoader(true);
    setter(true);
    setTimeout(() => setShowDatePickerLoader(false), 200); // Hide loader after 200ms
  };

  // Function to handle closing the date picker
  const closeDatePicker = (setter: React.Dispatch<React.SetStateAction<boolean>>) => {
    setter(false);
    setShowDatePickerLoader(false); // Ensure loader is hidden on close
  };


  // Use TabsLoadingContext to hide tab bar
  const { setTabBarHidden } = useTabsLoading();
  React.useEffect(() => {
    setTabBarHidden(showModal);
    
    return () => setTabBarHidden(false); // Reset on unmount
  }, [showModal, setTabBarHidden]);

  if (authLoading || !user) return null;

  if (loading) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Loading...
        </Text>
      </View>
    );
  }

  if (eligible) {
    return (
      <>
        <StatusBar style="dark" />
        <SafeAreaView
          style={[
            styles.container,
            {
              backgroundColor: colors.background,
              justifyContent: "center",
              alignItems: "center",
            },
          ]}
          edges={["top"]}
        >
          <Text
            style={{
              color: colors.text,
              fontSize: 18,
              textAlign: "center",
              padding: 20,
            }}
          >
            🚫 You are not eligible to apply for leave yet. Please complete 3
            months from your joining date.
          </Text>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      {isFocused && <StatusBar style="dark" />}
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={["top"]}
      >
        {alertInfo.visible && (
          <CustomAlert
            type={alertInfo.type}
            message={alertInfo.message}
            title={alertInfo.title}
            onConfirm={handleAlertConfirm}
          />
        )}

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{ paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>
              Leave Management
            </Text>
            <TouchableOpacity
              style={[styles.addButton, { backgroundColor: colors.primary }]}
              onPress={() => {
                resetForm();
                setShowModal(true);
              }}
            >
              <Plus size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Leave Balance
          </Text>
          {/* Single box for all leave types */}
          <View
            style={[
              styles.leaveTypeGrid, // This now represents the "one box" container
              { backgroundColor: colors.card, shadowColor: colors.text },
            ]}
          >
            {leaveTypes?.map((leaveType, index) => (
              <View
                key={leaveType.leave_type_id}
                style={[
                  styles.leaveTypeCard, // This is for individual leave type display within the box
                  index < leaveTypes.length - 1 && styles.leaveTypeSeparator, // Add separator for all but the last item
                ]}
              >
                <Text style={[styles.leaveTypeName, { color: colors.text }]}>
                  {leaveType.leave_type_name}
                </Text>
                <View style={styles.leaveBalance}>
                  {/* <Text style={[styles.usedDays, { color: colors.success }]}>
                    {leaveType.used_days}
                  </Text>
                  <Text
                    style={[styles.separator, { color: colors.textSecondary }]}
                  >
                    /
                  </Text> */}
                  <Text style={[styles.totalDays, { color: colors.error }]}>
                    {leaveType.remaining_days}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.remainingText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Total {leaveType.total_days} days
                </Text>
              </View>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Recent Requests
          </Text>

          <View style={styles.filterContainer}>
            <TouchableOpacity
              style={[
                styles.filterButton,
                filterStatus === "approved" && {
                  backgroundColor: colors.primary,
                },
                { borderColor: colors.border },
              ]}
              onPress={() => setFilterStatus("approved")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  {
                    color:
                      filterStatus === "approved" ? "#fff" : colors.text,
                  },
                ]}
              >
                Approved
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterButton,
                filterStatus === "pending" && {
                  backgroundColor: colors.primary,
                },
                { borderColor: colors.border },
              ]}
              onPress={() => setFilterStatus("pending")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  {
                    color:
                      filterStatus === "pending" ? "#fff" : colors.text,
                  },
                ]}
              >
                Pending
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterButton,
                filterStatus === "rejected" && {
                  backgroundColor: colors.primary,
                },
                { borderColor: colors.border },
              ]}
              onPress={() => setFilterStatus("rejected")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  {
                    color:
                      filterStatus === "rejected" ? "#fff" : colors.text,
                  },
                ]}
              >
                Rejected
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterButton,
                filterStatus === "all" && {
                  backgroundColor: colors.primary,
                },
                { borderColor: colors.border },
              ]}
              onPress={() => setFilterStatus("all")}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  {
                    color:
                      filterStatus === "all" ? "#fff" : colors.text,
                  },
                ]}
              >
                All
              </Text>
            </TouchableOpacity>
          </View>

          {filteredLeaveRequests.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card }]}>
              <FileText size={48} color={colors.textSecondary} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No {filterStatus !== 'all' ? filterStatus : ''} leave requests found
              </Text>
              <Text
                style={[styles.emptySubtext, { color: colors.textSecondary }]}
              >
                Tap the + button to apply for leave
              </Text>
            </View>
          ) : (
            <>
              {filteredLeaveRequests.slice(0, visibleRequestsCount).map((request, index) => (
                <TouchableOpacity
                  key={request.leave_request_id?.toString() || `${request.employee_id}-${index}`}
                  activeOpacity={0.7}
                  onPress={() => {
                    setSelectedRequest(request);
                    setShowDetailModal(true);
                  }}
                  style={[
                    styles.requestCard,
                    {
                      backgroundColor: colors.card,
                      borderLeftWidth: 5,
                      borderLeftColor: getStatusColor(request.leave_status),
                      shadowColor: colors.text,
                      shadowOpacity: 0.08,
                      shadowRadius: 6,
                      shadowOffset: { width: 0, height: 2 },
                      elevation: 2,
                    },
                  ]}
                >
                  <View style={styles.requestHeader}>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.requestType,
                          {
                            color: colors.text,
                            fontWeight: "bold",
                            fontSize: 17,
                            marginBottom: 2,
                          },
                        ]}
                      >
                        {request.leave_type_name}
                      </Text>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          marginBottom: 2,
                        }}
                      >
                        <FileText
                          size={16}
                          color={colors.textSecondary}
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[
                            styles.requestDates,
                            { color: colors.textSecondary, fontSize: 14 },
                          ]}
                        >
                          {formatDateDDMMYYYY(request.leave_start_date)} to{" "}
                          {formatDateDDMMYYYY(request.leave_end_date)}
                        </Text>
                      </View>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          marginBottom: 2,
                        }}
                      >
                        {<Text
                          style={[
                            styles.requestReason,
                            {
                              color: colors.textSecondary,
                              fontStyle: "italic",
                              fontSize: 13,
                              flex: 1,
                            },
                          ]}
                          numberOfLines={2}
                          ellipsizeMode="tail"
                        >
                          {request.reason_of_leave}
                        </Text>}
                      </View>
                      {/* Add remarks statics text here */}
                      {request?.reject_reason && request.reject_reason.trim() !== '' && (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            marginBottom: 2,
                          }}
                        >
                          <Text
                            style={[
                              styles.requestReason,
                              {
                                color: colors.textSecondary,
                                fontSize: 13,
                                fontStyle: "normal",
                                fontWeight: "bold",
                              },
                            ]}
                          >
                            Remarks: {request.reject_reason}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.statusContainer}>
                      <View style={{ alignItems: "center" }}>
                        {getStatusIcon(request.leave_status)}
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color: getStatusColor(request.leave_status),
                              fontWeight: "bold",
                              fontSize: 13,
                              marginTop: 2,
                              textTransform: "capitalize",
                            },
                          ]}
                        >
                          {request.leave_status}
                        </Text>
                      </View>
                    </View>
                  </View>



                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      marginTop: 6,
                    }}
                  >
                    <Text
                      style={[
                        styles.appliedDate,
                        {
                          color: colors.textSecondary,
                          fontSize: 12,
                          marginRight: 8,
                        },
                      ]}
                    >
                      Applied: {formatDateDDMMYYYY(request.applied_on)}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
              {filteredLeaveRequests.length > visibleRequestsCount && (
                <TouchableOpacity
                  style={[styles.showMoreButton, { backgroundColor: colors.primary }]}
                  onPress={handleShowMore}
                >
                  <Text style={styles.showMoreButtonText}>Show More ({filteredLeaveRequests.length - visibleRequestsCount} remaining)</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </ScrollView>

        <Modal visible={showModal} animationType="slide" transparent={false} statusBarTranslucent>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "padding"}
            style={{ flex: 1 }}
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 50}
          >
            <View style={[
              styles.modalOverlay,
              { backgroundColor: colors.background } // Make background solid (not transparent)
            ]}>
              <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, { color: colors.text }]}>
                    Apply for Leave
                  </Text>
                <TouchableOpacity
                  onPress={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                >
                  <Text style={[styles.cancelButton, { color: colors.error }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.modalScroll}
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.inputLabel, { color: colors.text, marginTop: 0 }]}>
                  Leave Type
                </Text>
                <View style={styles.leaveTypeCardsContainer}>
                  {count
                    .filter((type) => !type.leave_type?.toLowerCase().includes("half day"))
                    .map((type) => {
                      const isSelected = selectedLeaveType === type.leave_type_id;
                      const typeColor = getLeaveTypeColor(type.leave_type);
                      return (
                        <Pressable
                          key={type.leave_type_id}
                          android_ripple={{ color: 'transparent' }}
                          style={[
                            styles.typeCard,
                            {
                              backgroundColor: isSelected ? `${typeColor}10` : colors.background,
                              borderColor: isSelected ? typeColor : colors.border,
                              // Niche wali line add karni hai
                              elevation: isSelected ? 0 : 2,
                              shadowOpacity: isSelected ? 0 : 0.08,
                            },
                          ]}
                          onPress={() => {
                            setSelectedLeaveType(type.leave_type_id);
                            setFromDate("");
                            setToDate("");
                            setIsHalfDay(false);
                            setHalfDaySession("");

                            if (type.leave_type?.toLowerCase().includes("privilege")) {
                              setAlertInfo({
                                visible: true,
                                type: "success",
                                title: "Privilege Leave Notice",
                                message: "Please note: Privilege Leave can only be applied for dates at least 30 days from today.",
                              });
                            } else if (type.leave_type?.toLowerCase().includes("sick")) {
                              setAlertInfo({
                                visible: true,
                                type: "success",
                                title: "Sick Leave Notice",
                                message: "Please note: Sick Leave can be applied for dates up to 6 months back.",
                              });
                            } else if (type.leave_type?.toLowerCase().includes("casual")) {
                              setAlertInfo({
                                visible: true,
                                type: "success",
                                title: "Casual Leave Notice",
                                message: "Please note: Casual Leave can be applied for dates up to 6 months back.",
                              });
                            }
                          }}
                        >
                          <View style={[
                            styles.typeIconContainer,
                            { backgroundColor: isSelected ? typeColor : `${typeColor}22` },
                          ]}>
                            {getLeaveTypeIcon(type.leave_type, isSelected ? '#fff' : typeColor, 20)}
                          </View>
                          <Text
                            style={[
                              styles.typeCardText,
                              { color: isSelected ? typeColor : colors.textSecondary },
                            ]}
                          >
                            {type.leave_type}
                          </Text>
                        </Pressable>
                      );
                    })}
                </View>

                {(() => {
                  const selectedType = count.find(t => t.leave_type_id === selectedLeaveType);
                  const isCasual = selectedType?.leave_type?.toLowerCase().includes("casual");

                  if (!isCasual) return null;

                  return (
                    <>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>
                        Leave Duration
                      </Text>
                      <View style={styles.segmentedContainer}>
                        <TouchableOpacity
                          style={[
                            styles.segmentedButton,
                            !isHalfDay && { backgroundColor: colors.primary, borderColor: colors.primary },
                            { borderTopLeftRadius: 10, borderBottomLeftRadius: 10 }
                          ]}
                          onPress={() => {
                            setIsHalfDay(false);
                            setHalfDaySession("");
                            setFromDate("");
                            setToDate("");
                          }}
                        >
                          <Text style={[styles.segmentedText, !isHalfDay && { color: "#fff" }]}>Full Day</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.segmentedButton,
                            isHalfDay && { backgroundColor: colors.primary, borderColor: colors.primary },
                            { borderTopRightRadius: 10, borderBottomRightRadius: 10 }
                          ]}
                          onPress={() => {
                            setIsHalfDay(true);
                            const today = new Date().toISOString().split("T")[0];
                            setFromDate(today);
                            setToDate(today);
                          }}
                        >
                          <Text style={[styles.segmentedText, isHalfDay && { color: "#fff" }]}>Half Day</Text>
                        </TouchableOpacity>
                      </View >

                      {isHalfDay && (
                        <>
                          <Text style={[styles.inputLabel, { color: colors.text }]}>
                            Select Half
                          </Text>
                          <View style={styles.segmentedContainer}>
                            <TouchableOpacity
                              style={[
                                styles.segmentedButton,
                                halfDaySession === "first_half" && { backgroundColor: colors.primary, borderColor: colors.primary },
                                { borderTopLeftRadius: 10, borderBottomLeftRadius: 10 }
                              ]}
                              onPress={() => setHalfDaySession("first_half")}
                            >
                              <Text style={[styles.segmentedText, halfDaySession === "first_half" && { color: "#fff" }]}>First Half</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.segmentedButton,
                                halfDaySession === "second_half" && { backgroundColor: colors.primary, borderColor: colors.primary },
                                { borderTopRightRadius: 10, borderBottomRightRadius: 10 }
                              ]}
                              onPress={() => setHalfDaySession("second_half")}
                            >
                              <Text style={[styles.segmentedText, halfDaySession === "second_half" && { color: "#fff" }]}>Second Half</Text>
                            </TouchableOpacity>
                          </View>
                        </>
                      )
                      }
                    </>
                  );
                })()}

                <Text style={[styles.inputLabel, { color: colors.text }]}>
                  {isHalfDay ? "Select Date" : "Select Dates"}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.input,
                    styles.datePickerInput,
                    {
                      backgroundColor: colors.background,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderWidth: 1,
                      borderColor: colors.border,
                      opacity: isHalfDay || selectedLeaveType ? 1 : 0.5,
                    },
                  ]}
                  activeOpacity={isHalfDay || selectedLeaveType ? 0.8 : 1}
                  onPress={() => {
                    if (isHalfDay || selectedLeaveType) {
                      openDatePicker(setShowFromDatePicker);
                    } else {
                      setAlertInfo({
                        visible: true,
                        type: "error",
                        title: "Category Required",
                        message: "Please choose a 'Leave Type' first.",
                      });
                    }
                  }}
                >
                  <Text
                    style={{
                      color: fromDate ? colors.text : colors.textSecondary,
                      fontSize: 16,
                    }}
                  >
                    {fromDate ? formatDateDDMMYYYY(fromDate) : "mm/dd/yyyy"}
                  </Text>
                  <Clock
                    size={18}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>

                {showFromDatePicker && (
                  <Modal
                    transparent
                    animationType="none"
                    animated={false}
                    visible={showFromDatePicker}
                    onRequestClose={() => closeDatePicker(setShowFromDatePicker)}
                  >
                    <TouchableOpacity
                      style={styles.datePickerModalOverlay}
                      activeOpacity={1}
                      onPressOut={() => closeDatePicker(setShowFromDatePicker)}
                    >
                      <View style={styles.datePickerModalContent}>
                        {showDatePickerLoader ? (
                          <ActivityIndicator size="large" color={colors.primary} />
                        ) : (
                          <DateTimePicker
                            value={fromDate ? new Date(fromDate) : new Date()}
                            mode="date"
                            display={
                              Platform.OS === "ios" ? "inline" : "calendar"
                            }
                            onChange={(
                              event: DateTimePickerEvent,
                              selectedDate: Date | undefined
                            ) => {
                              if (event.type === 'set' && selectedDate) {
                                const selectedDateString = selectedDate.toISOString().split("T")[0];
                                setFromDate(selectedDateString);

                                if (isHalfDay) {
                                  setToDate(selectedDateString);
                                } else if (toDate && toDate < selectedDateString) {
                                  setToDate("");
                                }
                              }
                              closeDatePicker(setShowFromDatePicker);
                            }}
                            minimumDate={(() => {
                              const minDate = new Date();
                              const selectedType = count.find(t => t.leave_type_id === selectedLeaveType);
                              const typeName = selectedType?.leave_type?.toLowerCase() || "";
                              
                              if (typeName.includes("privilege")) {
                                minDate.setDate(minDate.getDate() + 30);
                              } else if (typeName.includes("sick") || typeName.includes("casual")) {
                                minDate.setMonth(minDate.getMonth() - 6);
                              }
                              return minDate;
                            })()}
                            maximumDate={!isHalfDay && toDate ? new Date(toDate) : undefined}
                            themeVariant={isDark ? "dark" : "light"}
                          />
                        )}
                      </View>
                    </TouchableOpacity>
                  </Modal>
                )}

                {!isHalfDay && (
                  <>
                    <TouchableOpacity
                      style={[
                        styles.input,
                        styles.datePickerInput,
                        {
                          backgroundColor: colors.background,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          opacity: !fromDate ? 0.5 : 1,
                          borderWidth: 1,
                          borderColor: colors.border,
                          marginTop: 8,
                        },
                      ]}
                      activeOpacity={fromDate ? 0.8 : 1}
                      onPress={() => {
                        if (!selectedLeaveType) {
                          setAlertInfo({
                            visible: true,
                            type: "error",
                            title: "Selection Required",
                            message: "Please choose a 'Leave Type' first.",
                          });
                        } else if (!fromDate) {
                          setAlertInfo({
                            visible: true,
                            type: "error",
                            title: "Date Needed",
                            message: "Please choose a 'From Date' first.",
                          });
                        } else {
                          openDatePicker(setShowToDatePicker);
                        }
                      }}
                    >
                      <Text
                        style={{
                          color: toDate ? colors.text : colors.textSecondary,
                          fontSize: 16,
                        }}
                      >
                        {toDate ? formatDateDDMMYYYY(toDate) : "mm/dd/yyyy"}
                      </Text>
                      <Clock
                        size={18}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  </>
                )}
                {showToDatePicker && (
                  <Modal
                    transparent
                    animationType="none"
                    animated={false}
                    visible={showToDatePicker}
                    onRequestClose={() => closeDatePicker(setShowToDatePicker)}
                  >
                    <TouchableOpacity
                      style={styles.datePickerModalOverlay}
                      activeOpacity={1}
                      onPressOut={() => closeDatePicker(setShowToDatePicker)}
                    >
                      <View style={styles.datePickerModalContent}>
                        {showDatePickerLoader ? (
                          <ActivityIndicator size="large" color={colors.primary} />
                        ) : (
                          <DateTimePicker
                            value={
                              toDate
                                ? new Date(toDate)
                                : fromDate
                                  ? new Date(fromDate)
                                  : new Date()
                            }
                            mode="date"
                            display={
                              Platform.OS === "ios" ? "inline" : "calendar"
                            }
                            onChange={(
                              event: DateTimePickerEvent,
                              selectedDate: Date | undefined
                            ) => {
                              if (event.type === 'set' && selectedDate) {
                                setToDate(selectedDate.toISOString().split("T")[0]);
                              }
                              closeDatePicker(setShowToDatePicker);
                            }}
                            minimumDate={
                              fromDate ? new Date(fromDate) : undefined
                            }
                            themeVariant={isDark ? "dark" : "light"}
                          />
                        )}
                      </View>
                    </TouchableOpacity>
                  </Modal>
                )}

                <Text style={[styles.inputLabel, { color: colors.text }]}>
                  Remarks *
                </Text>
                <TextInput
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: colors.background,
                      color: colors.text,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}
                  placeholder="Enter reason for leave..."
                  placeholderTextColor={colors.textSecondary}
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  numberOfLines={4}
                />

                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    { backgroundColor: submitting ? colors.textSecondary : colors.primary },
                  ]}
                  onPress={handleSubmitLeave}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={[styles.submitButtonText, { color: "#fff" }]}>
                      Submit Leave Application
                    </Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Detail Modal */}
        <Modal
          visible={showDetailModal}
          animationType="fade"
          transparent
          onRequestClose={() => {
            setShowDetailModal(false);
            setSelectedRequest(null);
          }}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[styles.modalContent, { backgroundColor: colors.card, maxHeight: '70%', paddingBottom: 20 }]}
            >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  Leave Details
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setShowDetailModal(false);
                    setSelectedRequest(null);
                  }}
                >
                  <Text style={[styles.cancelButton, { color: colors.primary }]}>
                    Close
                  </Text>
                </TouchableOpacity>
              </View>

              {selectedRequest && (
                <ScrollView
                  style={styles.modalScroll}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Type</Text>
                    <Text style={[styles.detailValue, { color: colors.text, fontWeight: 'bold' }]}>{selectedRequest.leave_type_name}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      {getStatusIcon(selectedRequest.leave_status)}
                      <Text style={[styles.detailValue, { color: getStatusColor(selectedRequest.leave_status), marginLeft: 6, fontWeight: 'bold', textTransform: 'capitalize' }]}>
                        {selectedRequest.leave_status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>From Date</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{formatDateDDMMYYYY(selectedRequest.leave_start_date)}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>To Date</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{formatDateDDMMYYYY(selectedRequest.leave_end_date)}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Applied On</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{formatDateDDMMYYYY(selectedRequest.applied_on)}</Text>
                  </View>

                  {selectedRequest.is_half_day && (
                    <View style={styles.detailRow}>
                      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Session</Text>
                      <Text style={[styles.detailValue, { color: colors.text, textTransform: 'capitalize' }]}>
                        {selectedRequest.half_day_session?.replace('_', ' ')}
                      </Text>
                    </View>
                  )}

                  <View style={[styles.detailContainer, { marginTop: 10 }]}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary, marginBottom: 8, marginTop: 14 }]}>Reason</Text>
                    <View style={[styles.textBlock, { backgroundColor: colors.background }]}>
                      <Text style={[styles.detailValue, { color: colors.text, lineHeight: 22 }]}>
                        {selectedRequest.reason_of_leave}
                      </Text>
                    </View>
                  </View>

                  {selectedRequest.reject_reason && selectedRequest.reject_reason.trim() !== '' && (
                    <View style={[styles.detailContainer, { marginTop: 14 }]}>
                      <Text style={[styles.detailLabel, { color: colors.error, marginBottom: 8 }]}>Rejection Remarks</Text>
                      <View style={[styles.rejectBlock, { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2' }]}>
                        <Text style={[styles.detailValue, { color: '#B91C1C', lineHeight: 22 }]}>
                          {selectedRequest.reject_reason}
                        </Text>
                      </View>
                    </View>
                  )}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: "600",
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
    marginTop: 8,
    letterSpacing: 0.2,
  },
  leaveTypeGrid: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    flexDirection: "column",
  },
  leaveTypeCard: {
    width: "100%",
    alignItems: "center",
    paddingVertical: 12,
  },
  leaveTypeSeparator: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  leaveTypeName: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  leaveBalance: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  usedDays: {
    fontSize: 24,
    fontWeight: "700",
  },
  separator: {
    fontSize: 20,
    marginHorizontal: 4,
    fontWeight: "600",
  },
  totalDays: {
    fontSize: 28,
    fontWeight: "700",
  },
  remainingText: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 4,
    fontWeight: "500",
    letterSpacing: 0.1,
  },
  emptyState: {
    borderRadius: 20,
    padding: 40,
    alignItems: "center",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
    letterSpacing: 0.2,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: "center",
    fontWeight: "500",
    letterSpacing: 0.1,
  },
  requestCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  requestHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  requestType: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  requestDates: {
    fontSize: 14,
    fontWeight: "500",
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusText: {
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 6,
    textTransform: "capitalize",
    letterSpacing: 0.2,
  },
  requestReason: {
    fontSize: 14,
    marginBottom: 8,
    lineHeight: 20,
    fontWeight: "500",
  },
  appliedDate: {
    fontSize: 12,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 0, // Set to 0 to lower content
    paddingBottom: 0,
    maxHeight: "94%", // Allowing it to take more space if needed
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    marginBottom: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  cancelButton: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  modalScroll: {
    paddingHorizontal: 20,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 10,
    marginTop: 16,
    letterSpacing: 0.2,
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    marginBottom: 8,
    fontWeight: "500",
  },
  textArea: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    height: 100,
    textAlignVertical: "top",
    fontWeight: "500",
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    paddingVertical: 16,
    marginTop: 24,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  datePickerInput: {},
  datePickerModalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  datePickerModalContent: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
    minWidth: 300,
    minHeight: 300,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  filterContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRightWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  showMoreButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  showMoreButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  halfDayBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  halfDayBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  leaveTypeCardsContainer: {
    paddingVertical: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  typeCard: {
    width: "30%",
    aspectRatio: 1.1,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    padding: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  typeIconContainer: {
    marginBottom: 8,
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
   },
  typeCardText: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.2,
  },
  segmentedContainer: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 4,
    marginBottom: 10,
  },
  segmentedButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  segmentedText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
    letterSpacing: 0.2,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  detailContainer: {
    width: '100%',
  },
  textBlock: {
    padding: 14,
    borderRadius: 12,
    width: '100%',
  },
  rejectBlock: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    width: '100%',
  },
});