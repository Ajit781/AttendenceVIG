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
import { useFocusEffect, useIsFocused } from '@react-navigation/native'; // Import useFocusEffect
import { StatusBar } from "expo-status-bar";
import {
  CircleAlert as AlertCircle,
  CircleCheck as CheckCircle,
  Clock,
  FileText,
  Plus,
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
  View,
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
        title: "Selection Required",
        message: "Please choose a 'Leave Type'.",
      });
      return;
    }

    if (!fromDate) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Date Required",
        message: isHalfDay ? "Please choose the 'Leave Date'." : "Please choose the 'From Date'.",
      });
      return;
    }

    if (!isHalfDay && !toDate) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Date Required",
        message: "Please choose the 'To Date'.",
      });
      return;
    }

    // 2. Specific validation for Half-Day
    if (isHalfDay && !halfDaySession) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Session Required",
        message: "Please select a session (First Half or Second Half).",
      });
      return;
    }

    // 3. Reason/Description validation (Mandatory for all)
    if (!reason.trim()) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Reason Required",
        message: "Please provide a reason for your leave request.",
      });
      return;
    }

    if (!user) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Missing Information",
        message: "User information not available. Please try logging in again.",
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
        selectedLeaveType || 4,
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
          title: "Submitted",
          message: "Leave request submitted successfully.",
        });
        setShowModal(false);
        resetForm();
      } else {
        setAlertInfo({
          visible: true,
          type: "error",
          title: "Failed",
          message:
            data?.message || "Failed to submit leave request. Please try again.",
        });
      }
      await loadLeaveData(true); // Pass true to indicate this is a submission reload
    } catch (error) {
      setAlertInfo({
        visible: true,
        type: "error",
        title: "Failed",
        message: "Failed to submit leave request. Please try again.",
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
                    {leaveType.total_days}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.remainingText,
                    { color: colors.textSecondary },
                  ]}
                >
                  {leaveType.remaining_days} days remaining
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
                <View
                  key={request.leave_request_id?.toString() || `${request.employee_id}-${index}`}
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
                      {request?.reject_reason && (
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
                            Remarks: {request?.reject_reason}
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
                </View>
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

        <Modal visible={showModal} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View
              style={[styles.modalContent, { backgroundColor: colors.card }]}
            >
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
                <View style={styles.halfDayContainer}>
                  <Text style={[styles.inputLabel, { color: colors.text, marginTop: 0, marginBottom: 8 }]}>
                    Half-Day Leave
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.halfDayToggle,
                      {
                        backgroundColor: isHalfDay ? colors.primary : colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => {
                      const newHalfDayState = !isHalfDay;
                      setIsHalfDay(newHalfDayState);
                      if (newHalfDayState) {
                        // When enabling half-day:
                        // 1. Reset leave type
                        setSelectedLeaveType(null);
                        // 2. Set current date as from date and to date
                        const today = new Date().toISOString().split("T")[0];
                        setFromDate(today);
                        setToDate(today);
                        // 3. Reset session selection
                        setHalfDaySession("");
                      } else {
                        // When disabling half-day, reset dates and reason
                        setFromDate("");
                        setToDate("");
                        setHalfDaySession("");
                        setReason("");
                      }
                    }}
                  >
                    <View
                      style={[
                        styles.halfDayToggleCircle,
                        {
                          backgroundColor: "#fff",
                          transform: [{ translateX: isHalfDay ? 24 : 0 }],
                        },
                      ]}
                    />
                  </TouchableOpacity>
                </View>

                {/* Session Selector - Only show when half-day is enabled */}
                {isHalfDay && (
                  <>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>
                      Select Session
                    </Text>
                    <View style={styles.sessionSelection}>
                      <TouchableOpacity
                        style={[
                          styles.sessionOption,
                          {
                            backgroundColor:
                              halfDaySession === "first_half"
                                ? colors.primary
                                : colors.background,
                            borderColor: colors.border,
                          },
                        ]}
                        onPress={() => setHalfDaySession("first_half")}
                      >
                        <Text
                          style={[
                            styles.sessionOptionText,
                            {
                              color:
                                halfDaySession === "first_half"
                                  ? "#fff"
                                  : colors.text,
                            },
                          ]}
                        >
                          First Half
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.sessionOption,
                          {
                            backgroundColor:
                              halfDaySession === "second_half"
                                ? colors.primary
                                : colors.background,
                            borderColor: colors.border,
                          },
                        ]}
                        onPress={() => setHalfDaySession("second_half")}
                      >
                        <Text
                          style={[
                            styles.sessionOptionText,
                            {
                              color:
                                halfDaySession === "second_half"
                                  ? "#fff"
                                  : colors.text,
                            },
                          ]}
                        >
                          Second Half
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                {!isHalfDay && (
                  <>
                    <Text style={[styles.inputLabel, { color: colors.text }]}>
                      Leave Type
                    </Text>
                    <View style={styles.leaveTypeSelection}>
                      {count.map((type) => (
                        <TouchableOpacity
                          key={type.leave_type_id}
                          style={[
                            styles.leaveTypeOption,
                            {
                              backgroundColor:
                                selectedLeaveType === type.leave_type_id
                                  ? colors.primary
                                  : colors.background,
                              borderColor: colors.border,
                            },
                          ]}
                          onPress={() => {
                            setSelectedLeaveType(type.leave_type_id);
                            // Always reset dates and half-day state when leave type changes
                            setFromDate("");
                            setToDate("");
                            setIsHalfDay(false);
                            setHalfDaySession("");

                            // Show notice for Privilege Leave
                            if (type.leave_type?.toLowerCase().includes("privilege")) {
                              setAlertInfo({
                                visible: true,
                                type: "success",
                                title: "Privilege Leave Notice",
                                message: "Please note: Privilege Leave can only be applied for dates at least 30 days from today.",
                              });
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.leaveTypeOptionText,
                              {
                                color:
                                  selectedLeaveType === type.leave_type_id
                                    ? "#fff"
                                    : colors.text,
                              },
                            ]}
                          >
                            {type.leave_type}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}

                <Text style={[styles.inputLabel, { color: colors.text }]}>
                  {isHalfDay ? "Leave Date" : "From Date"}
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
                        title: "Selection Required",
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
                    {fromDate ? formatDateDDMMYYYY(fromDate) : "DD-MM-YYYY"}
                  </Text>
                  <Clock
                    size={18}
                    color={colors.primary}
                    style={{ marginLeft: 8 }}
                  />
                </TouchableOpacity>
                {showFromDatePicker && (
                  <Modal
                    transparent
                    animationType="none" // Set to "none" for instant dismissal
                    animated={false} // Explicitly disable React Native animation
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
                                  // In half-day mode, always keep From and To dates the same
                                  setToDate(selectedDateString);
                                } else if (toDate && toDate < selectedDateString) {
                                  // In regular mode, reset toDate if it's before fromDate
                                  setToDate("");
                                }
                              }
                              closeDatePicker(setShowFromDatePicker);
                            }}
                            minimumDate={(() => {
                              const minDate = new Date();
                              // Check if currently selected leave type is "Privilege Leave"
                              const isPL = count.find(t => t.leave_type_id === selectedLeaveType)?.leave_type?.toLowerCase().includes("privilege");
                              if (isPL) {
                                minDate.setDate(minDate.getDate() + 30);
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
                    <Text style={[styles.inputLabel, { color: colors.text }]}>
                      To Date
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
                          opacity: !fromDate ? 0.5 : 1,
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
                            title: "Selection Required",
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
                        {toDate ? formatDateDDMMYYYY(toDate) : "DD-MM-YYYY"}
                      </Text>
                      <Clock
                        size={18}
                        color={colors.primary}
                        style={{ marginLeft: 8 }}
                      />
                    </TouchableOpacity>
                  </>
                )}
                {showToDatePicker && (
                  <Modal
                    transparent
                    animationType="none" // Set to "none" for instant dismissal
                    animated={false} // Explicitly disable React Native animation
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
                  Reason
                </Text>
                <TextInput
                  style={[
                    styles.textArea,
                    { backgroundColor: colors.background, color: colors.text },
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
                    { backgroundColor: colors.primary },
                    submitting && { opacity: 0.7 },
                  ]}
                  onPress={handleSubmitLeave}
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <ActivityIndicator color="#fff" size="small" />
                      <Text style={styles.submitButtonText}>
                        Submitting leave request...
                      </Text>
                    </>
                  ) : (
                    <>
                      <FileText size={20} color="#fff" />
                      <Text style={styles.submitButtonText}>
                        Submit Request
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </ScrollView>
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
    // marginBottom: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 18,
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
    fontSize: 28,
    fontWeight: "bold",
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 16,
    marginTop: 8,
  },
  leaveTypeGrid: {
    // This style defines the "one box" for all leave balances
    borderRadius: 16,
    padding: 16, // Padding for the content inside the box
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    flexDirection: "column", // Ensure items stack vertically
  },
  leaveTypeCard: {
    // This style is for each individual leave type item within the main box
    width: "100%", // Take full width within the parent container
    alignItems: "center", // Center content horizontally within each item
    paddingVertical: 10, // Vertical padding for each item
  },
  leaveTypeSeparator: {
    borderBottomWidth: StyleSheet.hairlineWidth, // Thin separator line
    borderBottomColor: '#ddd', // Light grey separator
  },
  leaveTypeName: {
    fontSize: 16, // Adjusted for better readability in a column
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  leaveBalance: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  usedDays: {
    fontSize: 24,
    fontWeight: "bold",
  },
  separator: {
    fontSize: 20,
    marginHorizontal: 4,
  },
  totalDays: {
    fontSize: 24,
    fontWeight: "bold",
  },
  remainingText: {
    fontSize: 17,
    textAlign: "center",
    marginTop: 4, // Add a little space below balance
  },
  emptyState: {
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    marginBottom: 25,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: "center",
  },
  requestCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  requestHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  requestType: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  requestDates: {
    fontSize: 14,
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusText: {
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 6,
    textTransform: "capitalize",
  },
  requestReason: {
    fontSize: 14,
    marginBottom: 8,
    lineHeight: 20,
  },
  appliedDate: {
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 24,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  cancelButton: {
    fontSize: 16,
    fontWeight: "600",
  },
  modalScroll: {
    paddingHorizontal: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 16,
  },
  leaveTypeSelection: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  leaveTypeOption: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  leaveTypeOptionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 8,
  },
  textArea: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    height: 100,
    textAlignVertical: "top",
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    paddingVertical: 16,
    marginTop: 24,
    marginBottom: 40,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8,
  },
  datePickerInput: {},
  datePickerModalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  datePickerModalContent: {
    backgroundColor: "transparent", // Set to white for the DateTimePicker background
    borderRadius: 10,
    padding: 20,
    minWidth: 300,
    minHeight: 300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ccc',
    overflow: 'hidden',
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRightWidth: 1,
    borderColor: '#ccc',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  showMoreButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
    marginBottom: 24,
  },
  showMoreButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  halfDayContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    marginTop: 10,
    paddingRight: 10,
  },
  halfDayToggle: {
    width: 50,
    height: 26,
    borderRadius: 13,
    padding: 2,
    borderWidth: 1,
  },
  halfDayToggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
    elevation: 2,
  },
  sessionSelection: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  sessionOption: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  sessionOptionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  halfDayBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  halfDayBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
});