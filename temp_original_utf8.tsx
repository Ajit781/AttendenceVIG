"use client";

import CustomAlert from "@/components/alert/IndexAlert";
import AttendanceCard from "@/components/attendance-card";
import AttendanceStats from "@/components/attendance-stats";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";

import {
  getCheckInTime,
  getEmpAttendanceDetailsByEmpID,
  setAttendance,
} from "@/api";
import { NotificationModal } from "@/components/Notification";
import { HolidayModal } from "@/components/HolidayList";
import BirthdayAlert from "@/components/alert/BirthdayAlert";
import { useTabsLoading } from "@/context/TabsLoadingContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import {
  Activity,
  Bell,
  Calendar,
  Clock,
  Coffee,
  Download,
  LogIn,
  LogOut,
  Trash2
} from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  // Alert, // <<<<<<<<<<< REMOVED NATIVE ALERT IMPORT
  Dimensions,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

// Define the attendance record interface for historical data
interface AttendanceRecord {
  attendance_id: number;
  employee_id: string;
  check_in_time: string;
  check_out_time: string;
  duration: string;
  attendance_date: string;
  attendance_status: string;
  checkin_remarks: string;
  checkout_remarks: string;
}

// Interface for a single attendance session (local state)
interface AttendanceSession {
  checkInTime: Date;
  checkOutTime: Date | null;
}

// --- NEW INTERFACE for the direct, simpler API response from getCheckInTime ---
interface SimpleCheckInAPIResponseData {
  // FIXED: Changed 'checkin_time' to 'current_checkin_time' to match your API response
  current_checkin_time: string | null; // Null if no active check-in
  break_lists: Array<{
    break_start_time: string;
    break_end_time: string | null;
  }>;
}

interface GetCheckInTimeRawResponse {
  data: SimpleCheckInAPIResponseData | null;
  message: string;
  status: number;
  version: string;
}

// MODIFIED: CurrentDayStatusAPIResponse to have only two fields in data
interface CurrentDayStatusAPIResponse {
  status: number;
  message?: string;
  data?: {
    currentCheckInTime: string | null; // The checkin_time if currently checked in, else null
    todayBreaks: Array<{ start: string; end: string | null }>; // All breaks for today
  };
}

// MODIFIED: getCurrentDayActiveAttendance to transform the simpler API response
async function getCurrentDayActiveAttendance(
  employeeId: string,
  userId: string
): Promise<CurrentDayStatusAPIResponse> {
  try {
    const rawResponse: GetCheckInTimeRawResponse = await getCheckInTime(
      employeeId,
      userId
    );

    console.log("employeeId:", employeeId);
    console.log("userId:", userId);
    console.log("rawResponse from getCheckInTime:", rawResponse);

    // Default data for 'not checked in' or API error
    const defaultData = {
      currentCheckInTime: null,
      todayBreaks: [],
    };

    // If API call failed or data is null
    if (rawResponse.status !== 0 || !rawResponse.data) {
      console.log(
        "[getCurrentDayActiveAttendance] No active data returned from API."
      );
      return {
        status: rawResponse.status ?? -1,
        message: rawResponse.message ?? "No active data found",
        data: defaultData,
      };
    }

    // FIXED: Extract currentCheckInTime directly using 'current_checkin_time' from the rawResponse data
    const currentCheckInTime = rawResponse.data?.current_checkin_time ?? null;

    // Process breaks: map raw break objects to the normalized format
    // MODIFIED: Access 'break_lists' instead of 'today_breaks' from rawResponse.data
    const todayBreaks: Array<{ start: string; end: string | null }> =
      Array.isArray(rawResponse.data.break_lists)
        ? rawResponse.data.break_lists.map((brk) => ({
          start: brk.break_start_time,
          end: brk.break_end_time ?? null,
        }))
        : [];

    console.log("[getCurrentDayActiveAttendance] Derived active status:", {
      currentCheckInTime,
      todayBreaks,
    });

    return {
      status: rawResponse.status,
      message: rawResponse.message,
      data: {
        currentCheckInTime,
        todayBreaks,
      },
    };
  } catch (error) {
    console.error(
      "[getCurrentDayActiveAttendance] Error in API call or processing:",
      error
    );
    return {
      status: -1,
      message: "Network error or unexpected response",
      data: {
        currentCheckInTime: null,
        todayBreaks: [],
      },
    };
  }
}

export default function Home() {
  const { colors } = useTheme();
  const { user, logout, isAuthInitializing } = useAuth();

  // State for CustomAlert
  const [customAlertVisible, setCustomAlertVisible] = useState(false);
  const [customAlertType, setCustomAlertType] =
    useState<CustomAlertType>("info");
  const [customAlertTitle, setCustomAlertTitle] = useState<string | undefined>(
    undefined
  );
  const [customAlertMessage, setCustomAlertMessage] = useState("");
  const customAlertOnConfirmRef = useRef<(() => void) | undefined>(undefined); // Use ref for onConfirm
  const [lastDetailsMessage, setLastDetailsMessage] = useState({
    show: false,
    lastCheckInTime: "",
    lastCheckOutTime: "",
    totalDuration: "",
  });

  // Helper functions for custom alerts
  const showCustomAlert = (
    type: CustomAlertType,
    title: string | undefined,
    message: string,
    onConfirmCallback?: () => void
  ) => {
    setCustomAlertType(type);
    setCustomAlertTitle(title);
    setCustomAlertMessage(message);
    customAlertOnConfirmRef.current = onConfirmCallback; // Store callback in ref
    setCustomAlertVisible(true);
  };

  const closeCustomAlert = () => {
    setCustomAlertVisible(false);
    customAlertOnConfirmRef.current = undefined; // Clear callback
  };

  // Re-implementing alert functions to use CustomAlert
  const showSuccessAlert = (
    title: string,
    message: string,
    onConfirmCallback?: () => void
  ) => showCustomAlert("success", title, message, onConfirmCallback);
  const showErrorAlert = (
    title: string,
    message: string,
    onConfirmCallback?: () => void
  ) => showCustomAlert("error", title, message, onConfirmCallback);
  const showWarningAlert = (
    title: string,
    message: string,
    onConfirmCallback?: () => void
  ) => showCustomAlert("warning", title, message, onConfirmCallback);
  const showInfoAlert = (
    title: string,
    message: string,
    onConfirmCallback?: () => void
  ) => showCustomAlert("info", title, message, onConfirmCallback);

  const [attendanceSessions, setAttendanceSessions] = useState<
    AttendanceSession[]
  >([]);
  const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
  const [onBreak, setOnBreak] = useState(false);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const breakTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [breaks, setBreaks] = useState<{ start: Date; end?: Date }[]>([]);
  const [isCheckInLoading, setIsCheckInLoading] = useState(false);
  const [isCheckOutLoading, setIsCheckOutLoading] = useState(false);
  const [isBreakLoading, setIsBreakLoading] = useState(false);
  const [isSplashLoading, setIsSplashLoading] = useState(true);

  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [lastCheckInTime, setLastCheckInTime] = useState<Date | null>(null);
  const [lastCheckInTimeString, setLastCheckInTimeString] = useState<
    string | null
  >(null); // Store original API string for display
  const [lastCheckOutTime, setLastCheckOutTime] = useState<Date | null>(null);
  const [lastCheckOutTimeString, setLastCheckOutTimeString] = useState<
    string | null
  >(null); // Store original API string for display

  const [liveDuration, setLiveDuration] = useState<number | null>(null);
  const workTimerRef = useRef<NodeJS.Timeout | null>(null);

  // New state for today's last completed net duration (excluding breaks)
  const [todayCompletedNetDuration, setTodayCompletedNetDuration] = useState<
    number | null
  >(null);

  const [showBirthday, setShowBirthday] = useState(false);
  const { isTabsContentReady } = useTabsLoading();
  const [showNotification, setShowNotification] = useState(false);
  const [showHolidayModal, setShowHolidayModal] = useState(false);

  const [remarks, setRemarks] = useState("");
  const [showRemarksInput, setShowRemarksInput] = useState(false);
  const [currentActionTypeForRemarks, setCurrentActionTypeForRemarks] =
    useState<"1" | "2" | null>(null);
  const [showAllRecentActivity, setShowAllRecentActivity] = useState(false);
  // NEW STATE: For "Show More/Less" button in Break Summary
  const [showAllBreaks, setShowAllBreaks] = useState(false);
  const [checkDate, setCheckDate] = useState("");

  const getStorageKeys = (employeeId: string) => ({
    SESSIONS_KEY: `${employeeId}_attendance_sessions`,
    SESSIONS_DATE_KEY: `${employeeId}_attendance_sessions_date`,
    BREAK_STATUS_KEY: `${employeeId}_break_status`,
    BREAK_START_TIME_KEY: `${employeeId}_break_start_time`,
    BREAKS_KEY: `${employeeId}_breaks_data`,
  });

  const closeNotification = () => {
    setShowNotification(false);
  };

  const closeHolidayModal = () => {
    setShowHolidayModal(false);
  };

  console.log("attendece", attendanceData)

  useEffect(() => {
    if (user?.emp_dob) {
      const today = new Date();
      const todayYYYYMMDD =
        today.getFullYear() +
        "-" +
        ("0" + (today.getMonth() + 1)).slice(-2) +
        "-" +
        ("0" + today.getDate()).slice(-2);

      let dobYYYYMMDD = "";
      if (typeof user?.emp_dob === "string") {
        const isoMatch = user?.emp_dob.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        const slashMatch = user?.emp_dob.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        if (isoMatch) {
          dobYYYYMMDD = isoMatch[1] + "-" + isoMatch[2] + "-" + isoMatch[3];
        } else if (slashMatch) {
          dobYYYYMMDD =
            slashMatch[3] + "-" + slashMatch[2] + "-" + slashMatch[1];
        }
      } else if (user?.emp_dob instanceof Date) {
        dobYYYYMMDD =
          user?.emp_dob.getFullYear() +
          "-" +
          ("0" + (user?.emp_dob.getMonth() + 1)).slice(-2) +
          "-" +
          ("0" + user?.emp_dob.getDate()).slice(-2);
      }

      if (dobYYYYMMDD && dobYYYYMMDD === todayYYYYMMDD) {
        setShowBirthday(true);
      }
    }
  }, [user?.emp_dob]);

  const getTodayString = () => {
    const now = new Date();
    return now.toISOString().split("T")[0];
  };

  // Helper function to create a Date object from a time-only string (HH:mm:ss)
  const createDateFromTimeString = (timeString: string | null): Date | null => {
    if (!timeString || timeString.trim() === "") {
      return null;
    }
    const today = new Date(); // Get current date to combine with the time
    const [hours, minutes, seconds] = timeString.split(":").map(Number);

    if (isNaN(hours) || isNaN(minutes) || isNaN(seconds)) {
      console.error(
        "[createDateFromTimeString] Invalid time string format or value:",
        timeString
      );
      return null;
    }

    // Create a Date object using today's year, month, day, and the provided time
    const combinedDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      hours,
      minutes,
      seconds,
      0 // Milliseconds
    );

    if (isNaN(combinedDate.getTime())) {
      console.error(
        "[createDateFromTimeString] Constructed date is invalid for time string:",
        timeString
      );
      return null;
    }
    return combinedDate;
  };

  // Helper function to parse API date string (format: 'YYYY-MM-DD HH:mm:ss' or 'HH:mm:ss')
  const parseAPIDateString = (dateString: string | null): Date | null => {
    if (!dateString) return null;
    try {
      // Check if it's a time-only string (HH:mm:ss)
      if (dateString.match(/^\d{2}:\d{2}:\d{2}$/)) {
        // If it's a time-only string, delegate to createDateFromTimeString
        return createDateFromTimeString(dateString);
      }

      // Otherwise, assume it's a full date string like 'YYYY-MM-DD HH:mm:ss' or ISO
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        console.error("[parseAPIDateString] Invalid date string:", dateString);
        return null;
      }
      return date;
    } catch (error) {
      console.error(
        "[parseAPIDateString] Error parsing date:",
        error,
        "String:",
        dateString
      );
      return null;
    }
  };

  // Helper function to format Date object to API-like string format ('YYYY-MM-DD HH:mm:ss')
  // This converts the Date object (which is usually local time when created with `new Date()`)
  // back into the expected API string format.
  const formatDateToAPIString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  };

  // Helper function to format time from API date string or Date object
  // Extracts and displays the time part exactly as provided by API (no timezone conversion)
  const formatTimeFromAPI = (
    dateString: string | null,
    dateObj: Date | null
  ): string => {
    if (dateString) {
      // If the API returns 'YYYY-MM-DDTHH:mm:ssZ', split by 'T' and then take time part.
      // If the API returns 'YYYY-MM-DD HH:mm:ss', split by space.
      // Let's make this robust for both common formats
      const parts = dateString.split("T");
      let timePart = "";
      if (parts.length > 1) {
        // ISO-like string with 'T'
        timePart = parts[1].split(".")[0].replace("Z", ""); // Remove milliseconds and 'Z'
      } else {
        // Space separated 'YYYY-MM-DD HH:mm:ss'
        timePart = dateString.split(" ")[1];
      }

      if (timePart) {
        const [hours, minutes] = timePart
          .split(":")
          .map((s) => parseInt(s, 10));
        const hour12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
        const ampm = hours >= 12 ? "PM" : "AM";
        return `${hour12.toString().padStart(2, "0")}:${minutes
          .toString()
          .padStart(2, "0")} ${ampm}`;
      }
    }
    // Fallback to formatting from Date object (local time, no UTC conversion)
    if (dateObj && !isNaN(dateObj.getTime())) {
      return dateObj.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }
    return "--:--";
  };

  const formatDuration = (ms: number) => {
    if (ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, "0")}:${m
      .toString()
      .padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const stopWorkTimer = () => {
    if (workTimerRef.current) {
      clearInterval(workTimerRef.current);
      workTimerRef.current = null;
      setLiveDuration(null);
      console.log("[stopWorkTimer] Work timer stopped. Live duration cleared.");
    }
  };

  /**
   * Helper function to sort breaks by start time in descending order (most recent first).
   * @param breaksArray The array of break objects to sort.
   * @returns A new array with breaks sorted by start time descending.
   */
  const sortBreaksByStartTimeDesc = (
    breaksArray: { start: Date; end?: Date }[]
  ) => {
    return [...breaksArray].sort(
      (a, b) => b.start.getTime() - a.start.getTime()
    );
  };

  // Helper function to calculate total break duration for the day or within a specific range
  const calculateTotalBreaksDurationMs = (
    currentBreaks: { start: Date; end?: Date }[],
    currentOnBreak: boolean,
    currentBreakSeconds: number, // Live seconds for the current active break
    sessionStartTime: Date | null = null, // Renamed for clarity: start of the work session
    sessionEndTime: Date | null = null // Renamed for clarity: end of the work session
  ): number => {
    let totalDurationMs = 0;

    currentBreaks.forEach((brk) => {
      const breakStartTime = brk.start;
      let breakEndTime = brk.end;

      if (!breakStartTime) return; // Skip invalid breaks

      // If this is the currently active break AND no specific sessionEndTime is provided (for live display)
      // Identify active break by checking currentOnBreak and !brk.end
      if (currentOnBreak && !brk.end && !sessionEndTime) {
        // Add the live duration of the active break directly
        totalDurationMs += currentBreakSeconds * 1000;
        return; // Skip further processing for this active break in the loop
      }

      // For breaks with an explicit end time (completed breaks)
      // or an active break when a sessionEndTime is provided (e.g., calculating duration up to checkout)
      if (!breakEndTime) {
        // If it's an active break but we have a sessionEndTime, cap its duration at sessionEndTime
        if (currentOnBreak && !brk.end && sessionEndTime) {
          // Check !brk.end for the active one
          breakEndTime = sessionEndTime;
        } else {
          // If no breakEndTime and not the active break being capped, skip (shouldn't happen for valid historical data)
          return;
        }
      }

      // Now calculate duration, clamping to work session boundaries if provided
      let effectiveStart = breakStartTime;
      let effectiveEnd = breakEndTime;

      if (sessionStartTime && effectiveStart < sessionStartTime) {
        effectiveStart = sessionStartTime;
      }
      if (sessionEndTime && effectiveEnd > sessionEndTime) {
        effectiveEnd = sessionEndTime;
      }

      // Ensure effectiveEnd is not before effectiveStart to avoid negative durations
      if (effectiveEnd.getTime() > effectiveStart.getTime()) {
        totalDurationMs += effectiveEnd.getTime() - effectiveStart.getTime();
      }
    });

    return totalDurationMs;
  };

  // The `startWorkTimer` function is now largely managed by the useEffect below
  // This version remains for clarity if direct calls are ever needed, but its main logic is in the useEffect.
  const startWorkTimer = (checkInTime: Date) => {
    // This function will primarily be handled by the useEffect for dynamic updates
    // Initial calculation can be done, but interval is managed by useEffect
    console.log("[startWorkTimer] Direct call, logic is now in useEffect.");
  };

  const startBreakTimer = (initialSeconds = 0) => {
    stopBreakTimer();
    setBreakSeconds(initialSeconds);
    console.log(
      "[startBreakTimer] Break timer started with initial seconds:",
      initialSeconds
    );
    breakTimerRef.current = setInterval(() => {
      setBreakSeconds((prev) => prev + 1);
    }, 1000) as any;
  };

  const stopBreakTimer = () => {
    if (breakTimerRef.current) {
      clearInterval(breakTimerRef.current);
      breakTimerRef.current = null;
      setBreakSeconds(0);
      console.log(
        "[stopBreakTimer] Break timer stopped. Break seconds cleared."
      );
    }
  };

  const stopAllTimers = () => {
    stopWorkTimer();
    stopBreakTimer();
    console.log("[stopAllTimers] All timers stopped.");
  };

  const resetAllAttendanceState = () => {
    setAttendanceSessions([]);
    setAttendanceData([]);
    setOnBreak(false);
    setBreakSeconds(0);
    setBreaks([]);
    setIsCheckInLoading(false);
    setIsCheckOutLoading(false);
    setIsBreakLoading(false);
    setIsCheckedIn(false);
    setLastCheckInTime(null);
    setLastCheckInTimeString(null);
    setLastCheckOutTime(null);
    setLastCheckOutTimeString(null);
    setLiveDuration(null);
    setTodayCompletedNetDuration(null); // Reset new state
    setRemarks("");
    setShowRemarksInput(false);
    setCurrentActionTypeForRemarks(null);
    setShowAllRecentActivity(false);
    setShowAllBreaks(false); // Reset break display
    console.log(
      "[resetAllAttendanceState] All attendance-related states reset."
    );
  };

  // MODIFIED: fetchRecentActivity to return the data for immediate use in initializeAttendanceState
  const fetchRecentActivity = async (
    employeeId: string | undefined
  ): Promise<AttendanceRecord[]> => {
    if (!employeeId) {
      setAttendanceData([]);
      return [];
    }
    try {
      console.log(
        "[fetchRecentActivity] Fetching historical attendance for employee:",
        employeeId
      );
      const response = await getEmpAttendanceDetailsByEmpID(employeeId);
      if (response?.status === 0 && response?.data) {
        setAttendanceData(response.data); // Update state for UI
        console.log("[fetchRecentActivity] Data received:", response.data);
        console.log(
          "[fetchRecentActivity] Historical attendance fetched:",
          response.data.length,
          "records."
        );
        return response.data; // Return data for logic flow
      } else {
        setAttendanceData([]);
        console.log(
          "[fetchRecentActivity] No historical attendance data found."
        );
        return [];
      }
    } catch (error) {
      console.log("Error fetching recent activity:", error);
      showErrorAlert("Update Failed", "Could not refresh recent activity.");
      setAttendanceData([]);
      return [];
    }
  };

  // MODIFIED: Centralized initialization function to derive states from the two fields
  const initializeAttendanceState = async (
    employeeId: string,
    userId: string
  ) => {
    setIsSplashLoading(true);
    stopAllTimers();
    resetAllAttendanceState(); // Start with a clean slate

    if (!employeeId) {
      setIsSplashLoading(false);
      console.log(
        "[initializeAttendanceState] No employee ID, skipping initialization."
      );
      return;
    }

    const {
      SESSIONS_KEY,
      SESSIONS_DATE_KEY,
      BREAK_STATUS_KEY,
      BREAK_START_TIME_KEY,
      BREAKS_KEY,
    } = getStorageKeys(employeeId);
    const today = getTodayString();

    try {
      console.log(
        `[initializeAttendanceState] Starting initialization for ${employeeId}...`
      );
      // Fetch both active status and historical data concurrently
      const [apiResponse, historicalAttendance] = await Promise.all([
        getCurrentDayActiveAttendance(employeeId, userId),
        fetchRecentActivity(employeeId), // This function also updates the attendanceData state internally
      ]);

      console.log(
        "[initializeAttendanceState] API Response (active status):",
        apiResponse
      );
      console.log(
        "[initializeAttendanceState] Historical Attendance Data:",
        historicalAttendance.length,
        "records."
      );

      if (apiResponse.status === 0 && apiResponse.data) {
        const { currentCheckInTime, todayBreaks } = apiResponse.data;
        console.log("[initializeAttendanceState] API response received:", {
          currentCheckInTime,
          todayBreaks,
        });

        const dateOnly = currentCheckInTime?.split(" ")[0];
        console.log(dateOnly);

        // Parse check-in time from API
        const parsedCheckInTime = parseAPIDateString(currentCheckInTime);
        const isCurrentlyCheckedIn =
          !!parsedCheckInTime && !isNaN(parsedCheckInTime.getTime());

        console.log(
          "[initializeAttendanceState] Parsed check-in time:",
          parsedCheckInTime?.toISOString(),
          "Is checked in:",
          isCurrentlyCheckedIn
        );

        // Set check-in state
        setIsCheckedIn(isCurrentlyCheckedIn);
        setLastCheckInTime(parsedCheckInTime);
        setLastCheckInTimeString(currentCheckInTime); // Store original API string for accurate display
        setLastCheckOutTime(null); // No checkout time when currently checked in
        setLastCheckOutTimeString(null);
        setCheckDate(dateOnly || "");

        // Create session for timer management if checked in
        const sessionsFromAPI: AttendanceSession[] =
          isCurrentlyCheckedIn && parsedCheckInTime
            ? [{ checkInTime: parsedCheckInTime, checkOutTime: null }]
            : [];
        setAttendanceSessions(sessionsFromAPI);

        // Update AsyncStorage
        await AsyncStorage.setItem(
          SESSIONS_KEY,
          JSON.stringify(sessionsFromAPI)
        );
        await AsyncStorage.setItem(SESSIONS_DATE_KEY, today);

        // --- Derive Break Related States ---
        let parsedApiBreaks: { start: Date; end?: Date }[] = todayBreaks
          .map((brk) => {
            // Use the new helper to create a Date object from the time string
            const start = createDateFromTimeString(brk.start);
            // If brk.end is an empty string, treat it as undefined (active break)
            const end =
              brk.end && brk.end.trim() !== ""
                ? createDateFromTimeString(brk.end)
                : undefined;

            // Add robust checks for parsed dates
            if (!start || isNaN(start.getTime())) {
              console.warn(
                "[initializeAttendanceState] Skipping break entry due to invalid start time:",
                brk.start
              );
              return null; // Return null to filter out invalid breaks
            }
            if (end && isNaN(end.getTime())) {
              console.warn(
                "[initializeAttendanceState] Invalid break end time after parsing for start time:",
                brk.start,
                "End time string:",
                brk.end,
                "Treating as active break."
              );
              // If end time is invalid, but start is valid, treat it as an active break
              return { start, end: undefined };
            }
            return { start, end };
          })
          .filter(Boolean) as { start: Date; end?: Date }[]; // Filter out any null entries (invalid breaks)

        // Sort breaks: most recent first
        parsedApiBreaks = sortBreaksByStartTimeDesc(parsedApiBreaks);

        const activeBreak = parsedApiBreaks.find(
          (brk) => brk.end === undefined
        );
        const isCurrentlyOnBreak = !!activeBreak;
        const parsedCurrentBreakStartTime = activeBreak
          ? activeBreak.start
          : null;

        setBreaks(parsedApiBreaks); // Set all breaks for display
        setOnBreak(isCurrentlyOnBreak); // Set the flag for current break status
        console.log(
          "[initializeAttendanceState] Derived onBreak:",
          isCurrentlyOnBreak,
          "Current break start:",
          parsedCurrentBreakStartTime?.toISOString()
        );

        // Calculate initial breakSeconds for an active break if initializing while on break
        let initialBreakSecondsForCalculation = 0;
        if (isCurrentlyOnBreak && parsedCurrentBreakStartTime) {
          initialBreakSecondsForCalculation = Math.floor(
            (Date.now() - parsedCurrentBreakStartTime.getTime()) / 1000
          );
        }

        // `liveDuration` will be handled by the dedicated `useEffect`
        // We can optionally set an initial value here to prevent flicker
        if (isCurrentlyCheckedIn && parsedCheckInTime) {
          const initialTotalBreakMs = calculateTotalBreaksDurationMs(
            parsedApiBreaks,
            isCurrentlyOnBreak,
            initialBreakSecondsForCalculation,
            parsedCheckInTime,
            new Date()
          );
          const initialRawDuration = Date.now() - parsedCheckInTime.getTime();
          const initialNetDuration = Math.max(
            0,
            initialRawDuration - initialTotalBreakMs
          );
          setLiveDuration(initialNetDuration);
        } else {
          setLiveDuration(null);
        }

        // Start/Stop break timer and update AsyncStorage for breaks
        if (isCurrentlyOnBreak && parsedCurrentBreakStartTime) {
          console.log("[initializeAttendanceState] Calling startBreakTimer.");
          startBreakTimer(initialBreakSecondsForCalculation); // Pass initial seconds
          await AsyncStorage.setItem(BREAK_STATUS_KEY, "true");
          await AsyncStorage.setItem(
            BREAK_START_TIME_KEY,
            parsedCurrentBreakStartTime.toISOString()
          );
        } else {
          console.log(
            "[initializeAttendanceState] No active break from API. Calling stopBreakTimer."
          );
          stopBreakTimer(); // Ensure timer is stopped if no active break
          await AsyncStorage.setItem(BREAK_STATUS_KEY, "false");
          await AsyncStorage.removeItem(BREAK_START_TIME_KEY);
        }
        await AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(parsedApiBreaks)); // Persist all breaks

        // Ensure todayCompletedNetDuration is null if actively checked in, as liveDuration takes precedence for display.
        // Or if the API response indicates no active check-in, as per user's request, it should be blank.
        setTodayCompletedNetDuration(null);

        console.log(
          "[initializeAttendanceState] State initialized from API successfully."
        );
      } else {
        console.log(
          "[initializeAttendanceState] API reported no active check-in or an error. Proceeding to 'check in' scenario."
        );
        // User is not currently checked in based on active API.
        setIsCheckedIn(false);
        setLastCheckInTime(null);
        setLastCheckInTimeString(null);
        setLastCheckOutTime(null); // Clear last checkout time as it's not active
        setLastCheckOutTimeString(null);
        setAttendanceSessions([]);
        setOnBreak(false);
        setBreaks([]);
        stopAllTimers(); // Ensure all timers are stopped
        setTodayCompletedNetDuration(null); // This is the crucial line to ensure it's blank on the main card

        // If not currently checked in, try to find the last completed check-out for today from historical data
        const mostRecentCompletedSessionToday = historicalAttendance
          .filter((rec) => {
            const recordDate = rec.attendance_date
              ? new Date(rec.attendance_date).toISOString().split("T")[0]
              : "";
            return (
              recordDate === today && rec.check_in_time && rec.check_out_time
            ); // Must have both times to be completed
          })
          .sort(
            (a, b) =>
              new Date(b.check_out_time).getTime() -
              new Date(a.check_out_time).getTime()
          )[0]; // Sort to get most recent

        if (mostRecentCompletedSessionToday) {
          setLastCheckInTime(
            parseAPIDateString(mostRecentCompletedSessionToday.check_in_time)
          );
          setLastCheckInTimeString(
            mostRecentCompletedSessionToday.check_in_time
          );
          setLastCheckOutTime(
            parseAPIDateString(mostRecentCompletedSessionToday.check_out_time)
          );
          setLastCheckOutTimeString(
            mostRecentCompletedSessionToday.check_out_time
          );

          // We explicitly DO NOT set todayCompletedNetDuration here, as per user's request.
          // The main card's "Total Duration" should be blank/default when not actively checked in.
          // Historical completed duration is shown in Recent Activity.
          // const checkIn = parseAPIDateString(mostRecentCompletedSessionToday.check_in_time);
          // const checkOut = parseAPIDateString(mostRecentCompletedSessionToday.check_out_time);
          // if (checkIn && checkOut) {
          //     const rawCompletedDurationMs = checkOut.getTime() - checkIn.getTime();
          //     const totalBreaksDuringCompletedSessionMs = calculateTotalBreaksDurationMs([], false, 0, checkIn, checkOut);
          //     const netCompletedDuration = Math.max(0, rawCompletedDurationMs - totalBreaksDuringCompletedSessionMs);
          //     setTodayCompletedNetDuration(netCompletedDuration); // Commented out this line
          // }
          console.log(
            "[initializeAttendanceState] Populated last check-in/out from historical data for today."
          );
        } else {
          setLastCheckInTime(null);
          setLastCheckInTimeString(null);
          setLastCheckOutTime(null);
          setLastCheckOutTimeString(null);
          setTodayCompletedNetDuration(null); // Ensure it's null if no historical record either
          console.log(
            "[initializeAttendanceState] No historical completed check-in/out found for today."
          );
        }

        // Clear AsyncStorage for consistency if no active data
        await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify([]));
        await AsyncStorage.setItem(SESSIONS_DATE_KEY, today);
        await AsyncStorage.setItem(BREAK_STATUS_KEY, "false");
        await AsyncStorage.removeItem(BREAK_START_TIME_KEY);
        await AsyncStorage.setItem(BREAKS_KEY, JSON.stringify([]));
      }
    } catch (apiError) {
      console.error(
        "[initializeAttendanceState] Error during initialization process:",
        apiError
      );
      showErrorAlert(
        "Connection Error",
        "Could not connect to server or load data. Displaying default state."
      );
      // Ensure all states are reset to allow user to try to check in
      setIsCheckedIn(false);
      setLastCheckInTime(null);
      setLastCheckInTimeString(null);
      setLastCheckOutTime(null);
      setLastCheckOutTimeString(null);
      setAttendanceSessions([]);
      setOnBreak(false);
      setBreaks([]);
      stopAllTimers();
      setTodayCompletedNetDuration(null); // Clear completed net duration on error too
      // Clear AsyncStorage for consistency
      await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify([]));
      await AsyncStorage.setItem(SESSIONS_DATE_KEY, today);
      await AsyncStorage.setItem(BREAK_STATUS_KEY, "false");
      await AsyncStorage.removeItem(BREAK_START_TIME_KEY);
      await AsyncStorage.setItem(BREAKS_KEY, JSON.stringify([]));
    } finally {
      setIsSplashLoading(false);
      console.log("[initializeAttendanceState] Initialization complete.");
    }
  };

  useEffect(() => {
    if (user?.employee_id) {
      initializeAttendanceState(user.employee_id, user?.user_id);
    } else {
      console.log("[useEffect] User logged out or no user. Clearing state.");
      stopAllTimers();
      resetAllAttendanceState();
      setIsSplashLoading(false);
    }

    return () => {
      console.log("[useEffect Cleanup] Stopping all timers.");
      stopAllTimers();
    };
  }, [user?.employee_id]);

  useEffect(() => {
    if (!user) {
      setAttendanceSessions([]);
      setAttendanceData([]);
      setOnBreak(false);
      setBreakSeconds(0);
      setBreaks([]);
      setIsCheckInLoading(false);
      setIsCheckOutLoading(false);
      setIsBreakLoading(false);
      setIsCheckedIn(false);
      setLastCheckInTime(null);
      setLastCheckInTimeString(null);
      setLastCheckOutTime(null);
      setLastCheckOutTimeString(null);
      setLiveDuration(null);
      setTodayCompletedNetDuration(null); // Reset new state
      setRemarks("");
      setShowRemarksInput(false);
      setCurrentActionTypeForRemarks(null);
      setIsSplashLoading(false);
      setShowAllRecentActivity(false);
      setShowAllBreaks(false); // Reset break display
    }
  }, [user]);

  useEffect(() => {
    return () => {
      setAttendanceSessions([]);
      setAttendanceData([]);
      setOnBreak(false);
      setBreakSeconds(0);
      setBreaks([]);
      setIsCheckInLoading(false);
      setIsCheckOutLoading(false);
      setIsBreakLoading(false);
      setIsCheckedIn(false);
      setLastCheckInTime(null);
      setLastCheckInTimeString(null);
      setLastCheckOutTime(null);
      setLastCheckOutTimeString(null);
      setLiveDuration(null);
      setTodayCompletedNetDuration(null); // Reset new state
      setRemarks("");
      setShowRemarksInput(false);
      setCurrentActionTypeForRemarks(null);
      setIsSplashLoading(false);
      setShowAllRecentActivity(false);
      setShowAllBreaks(false); // Reset break display
    };
  }, []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        showErrorAlert(
          "Permission Denied",
          "Location permission is required for attendance tracking."
        );
        return;
      }
    })();
  }, []);

  // useEffect to manage the work duration timer, reacting to relevant state changes
  useEffect(() => {
    // Clear any existing timer when dependencies change or component unmounts
    if (workTimerRef.current) {
      clearInterval(workTimerRef.current);
      workTimerRef.current = null;
    }

    // Only start timer if checked in and have a valid check-in time
    if (isCheckedIn && lastCheckInTime) {
      const checkInMs = lastCheckInTime.getTime();

      // Function to calculate and set live duration
      const updateLiveDuration = () => {
        const currentMs = Date.now();
        let activeRawDuration = currentMs - checkInMs;

        // Calculate total break duration using current state, up to the current moment
        const currentTotalBreakMs = calculateTotalBreaksDurationMs(
          breaks,
          onBreak,
          breakSeconds,
          lastCheckInTime,
          new Date()
        );

        let netActiveDuration = activeRawDuration - currentTotalBreakMs;
        netActiveDuration = Math.max(0, netActiveDuration); // Clamp to 0
        setLiveDuration(netActiveDuration);
      };

      // Set initial duration immediately
      updateLiveDuration();

      // Start interval to update live duration every second
      workTimerRef.current = setInterval(updateLiveDuration, 1000) as any;
      console.log("[useEffect Work Timer] Work timer started/restarted.");
    } else {
      setLiveDuration(null); // Clear duration if not checked in
      console.log(
        "[useEffect Work Timer] Work timer stopped (not checked in)."
      );
    }

    // Cleanup function
    return () => {
      if (workTimerRef.current) {
        clearInterval(workTimerRef.current);
        workTimerRef.current = null;
        console.log("[useEffect Work Timer Cleanup] Work timer cleared.");
      }
    };
  }, [isCheckedIn, lastCheckInTime, breaks, onBreak, breakSeconds]); // Dependencies

  const isMockLocation = async (
    location: Location.LocationObject
  ): Promise<boolean> => {
    try {
      if (Platform.OS === "android") {
        // @ts-ignore
        if (location.mocked === true) {
          return true;
        }
      }

      const isSuspiciousAccuracy = location.coords.accuracy === 0;
      const isSuspiciousTimestamp =
        Math.abs(Date.now() - location.timestamp) > 60000; // 60 seconds deviation

      return isSuspiciousAccuracy || isSuspiciousTimestamp;
    } catch (error) {
      console.error("Error checking mock location:", error);
      return false;
    }
  };

  const handleAttendanceAction = async (
    actionType: "1" | "2" | "3" | "4",
    loadingStateSetter: (loading: boolean) => void,
    successCallback: (location: Location.LocationObject) => Promise<void>
  ) => {
    loadingStateSetter(true);
    try {
      const [location, permissionStatus] = await Promise.all([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        Location.getForegroundPermissionsAsync(),
      ]);

      if (!permissionStatus.granted) {
        showErrorAlert(
          "Permission Denied",
          "Location permission is required for attendance tracking."
        );
        return;
      }

      const isMocked = await isMockLocation(location);
      if (isMocked) {
        showErrorAlert(
          "Invalid Location",
          "Please disable mock location or GPS spoofing apps."
        );
        return;
      }

      await successCallback(location);
    } catch (error) {
      showErrorAlert(
        "Something Went Wrong",
        "Failed to process your request. Please try again."
      );
      console.error(error);
    } finally {
      loadingStateSetter(false);
    }
  };

  const handleClear = () => {
    setLastDetailsMessage({
      show: false,
      lastCheckInTime: "",
      lastCheckOutTime: "",
      totalDuration: "",
    });
  };

  const handleCheckInPress = () => {
    // If already checked in, prevent re-checking in
    if (isCheckedIn) {
      showWarningAlert(
        "Already Checked In",
        "You must check out before checking in again."
      );
      return;
    }
    handleClear();
    // Set action type for remarks and show input
    setCurrentActionTypeForRemarks("1");
    setRemarks("");
    setShowRemarksInput(true);
  };

  const handleCheckOutPress = () => {
    // If not checked in, prevent checking out
    if (!isCheckedIn) {
      showWarningAlert(
        "Check-In Required",
        "Please check in before checking out."
      );
      return;
    }
    // If on break, prevent checking out
    if (onBreak) {
      showWarningAlert(
        "Break Active",
        "Please end your break before checking out."
      );
      return;
    }
    // Set action type for remarks and show input
    setRemarks("");
    setCurrentActionTypeForRemarks("2");
    setShowRemarksInput(true);
  };

  const confirmAttendanceAction = async () => {
    if (!currentActionTypeForRemarks || !user?.employee_id) {
      showErrorAlert("Not Found", "Invalid action or user not available.");
      return;
    }

    console.log("confirmAttendanceAction triggered:", {
      currentActionTypeForRemarks,
      remarks,
      user: user?.employee_id,
    });

    const actionType = currentActionTypeForRemarks;
    const loadingSetter =
      actionType === "1" ? setIsCheckInLoading : setIsCheckOutLoading;
    const { SESSIONS_KEY, SESSIONS_DATE_KEY } = getStorageKeys(
      user.employee_id
    );

    await handleAttendanceAction(
      actionType,
      loadingSetter,
      async (locationData) => {
        const now = new Date();
        const dayOfWeek = now.getDay();
        const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;

        if (actionType === "1") {
          // Check-In logic
          if (isCheckedIn) {
            // Double check, though UI should prevent
            showWarningAlert(
              "Already Checked In",
              "You must check out before checking in again."
            );
            return;
          }

          // Rules:
          // 1. If Mon-Fri and check-in between 10:16 to 19:00 => late check-in (need late remarks)
          // 2. If Mon-Fri and check-in between 19:00 to 6:00 (next day) => after-shift check-in (different remarks)
          // 3. If Sat/Sun, remarks always required (weekend)

          let remarksRequired = false;
          let remarksMessage = "";

          const nowTime = now.getTime();
          console.log("nowTime:", nowTime);

          const dayOfWeek = now.getDay(); // 0 = Sun, 6 = Sat
          console.log("dayOfWeek:", dayOfWeek);

          const isSaturday = dayOfWeek === 6;
          console.log("isSaturday:", isSaturday);

          const isSunday = dayOfWeek === 0;
          console.log("isSunday:", isSunday);

          const isMonToFri = dayOfWeek >= 1 && dayOfWeek <= 5;
          console.log("isMonToFri:", isMonToFri);

          // Build today's times
          const today_10_16 = new Date(now);
          today_10_16.setHours(10, 16, 0, 0);
          console.log("today_10_16:", today_10_16);

          const today_19_00 = new Date(now);
          today_19_00.setHours(19, 0, 0, 0);
          console.log("today_19_00:", today_19_00);

          // Build next day 06:00
          const nextDay = new Date(now);
          nextDay.setDate(nextDay.getDate() + 1);
          console.log("nextDay:", nextDay);

          const nextDay_06_00 = new Date(nextDay);
          nextDay_06_00.setHours(6, 0, 0, 0);
          console.log("nextDay_06_00:", nextDay_06_00);

          // Next day weekday check
          const nextDayOfWeek = nextDay.getDay();
          console.log("nextDayOfWeek:", nextDayOfWeek);

          const nextDayIsMonToFri = nextDayOfWeek >= 1 && nextDayOfWeek <= 5;
          console.log("nextDayIsMonToFri:", nextDayIsMonToFri);

          // Convert to ms
          const startLate = today_10_16.getTime(); // 10:16 AM
          console.log("startLate:", startLate);

          const shiftEnd = today_19_00.getTime(); // 19:00 PM
          console.log("shiftEnd:", shiftEnd);

          const nextShiftStart = nextDay_06_00.getTime(); // Next day 06:00 AM
          console.log("nextShiftStart:", nextShiftStart);

          const today_10_15 = new Date(now);
          today_10_15.setHours(10, 16, 0, 0);

          const today_6_01 = new Date(now);
          today_6_01.setHours(6, 1, 0, 0);

          const isWeekdayNormalWindow =
            isMonToFri &&
            (nowTime >= today_6_01.getTime() &&
              nowTime <= today_10_15.getTime());
          // ----------------------
          //     LOGIC START
          // ----------------------

          // 1∩╕ÅΓâú Weekend check-in (Sat or Sun)
          if (isSaturday || isSunday) {
            remarksRequired = true;
            remarksMessage = "Please provide a remark for weekend check-in.";
            console.log("Weekend check-in detected.");
          }

          // 2∩╕ÅΓâú Weekday logic (MonΓÇôFri)
          else if (isMonToFri) {
            // Late check-in: 10:16 AM ΓåÆ 19:00 PM
            if (nowTime >= startLate && nowTime < shiftEnd) {
              remarksRequired = true;
              remarksMessage = "Please provide a remark for late check-in.";
              console.log("Late check-in detected (MonΓÇôFri, 10:16ΓÇô19:00).");
            }
            // After-shift check-in: 19:00 PM ΓåÆ next day 06:00 AM
            else if (!isWeekdayNormalWindow) {
              if (
                (nowTime >= shiftEnd || nowTime < nextShiftStart)
              ) {
                remarksRequired = true;
                remarksMessage =
                  "Please provide a remark for after-shift check-in.";
                console.log(
                  "After-shift check-in detected (19:00ΓÇô06:00, MonΓÇôFri only)."
                );
              }
            }
          }

          if (remarksRequired && (!remarks || remarks.trim().length === 0)) {
            showWarningAlert("Remarks Required", remarksMessage);
            return;
          }

          // If remarks are required and missing, show alert and stop

          console.log("Check-in process initiated");

          // Create a new active session
          const newSession = { checkInTime: now, checkOutTime: null };
          const updatedSessions = [...attendanceSessions, newSession];

          const currentDate = new Date().toISOString().slice(0, 10); // yyyy-mm-dd
          setCheckDate(currentDate);

          await Promise.all([
            setAttendance(
              user.employee_id, // Use employee_id
              locationData.coords.latitude,
              locationData.coords.longitude,
              "1", // Check-in action type
              remarks,
              1
            ),
            AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(updatedSessions)),
            AsyncStorage.setItem(SESSIONS_DATE_KEY, getTodayString()),
          ]);

          setAttendanceSessions(updatedSessions);
          setIsCheckedIn(true);
          setLastCheckInTime(now);
          setLastCheckInTimeString(formatDateToAPIString(now)); // Store formatted time string
          setLastCheckOutTime(null); // Clear last checkout time on new check-in
          setLastCheckOutTimeString(null);
          // `liveDuration` and its timer will be handled by the dedicated `useEffect`
          // We can set an initial value here to prevent flicker
          // For a fresh check-in, initial break time is 0 for this session
          const initialLiveNetDuration = Math.max(
            0,
            Date.now() - now.getTime()
          ); // Raw duration from now
          setLiveDuration(initialLiveNetDuration);
          setTodayCompletedNetDuration(null); // Clear completed duration on new check-in

          showSuccessAlert("Check-In Successful", "Have a productive day!");
          await fetchRecentActivity(user.employee_id); // Refresh recent activity to show new session
        } else {
          // Check-Out logic (actionType === "2")
          if (!isCheckedIn) {
            // Double check, though UI should prevent
            showWarningAlert(
              "Check-In Required",
              "Please check in before checking out."
            );
            return;
          }
          if (onBreak) {
            // Double check, though UI should prevent
            showWarningAlert(
              "Break Active",
              "Please end your break before checking out."
            );
            return;
          }

          // 1. Capture current state for the *about to be completed* session
          const checkInTimeOfCurrentSession = lastCheckInTime;
          const checkInStringOfCurrentSession = lastCheckInTimeString;
          const checkOutTimeNow = now; // This will be the checkout time for the current session

          // Capture breaks state *before* clearing them for accurate net duration calculation of the just-completed session
          const breaksBeforeCheckout = [...breaks];
          const wasOnBreakBeforeCheckout = onBreak;
          const breakSecondsBeforeCheckout = breakSeconds;

          const updatedSessions = [...attendanceSessions];
          // Find the actual active session that needs to be checked out.
          // It must be a session that has been checked in but not yet checked out (checkOutTime is null).
          const activeSessionIndex = updatedSessions.findIndex(
            (s) => s.checkOutTime === null
          );

          // if (activeSessionIndex !== -1) {
          //   const activeSessionToUpdate = updatedSessions[activeSessionIndex];
          //   activeSessionToUpdate.checkOutTime = checkOutTimeNow; // Update the session object
          // } else {
          //   // This case indicates an internal inconsistency: isCheckedIn is true, but no active session found.
          //   showErrorAlert(
          //     "No Active Check-In Found",
          //     "No active check-in session found to check out from. Please report this internal inconsistency."
          //   );
          //   return;
          // }

          let remarksRequired = false;
          let remarksMessage = "";

          const nowTime = now.getTime();
          console.log("nowTime:", nowTime);

          const dayOfWeek = now.getDay(); // 0 = Sun, 6 = Sat
          console.log("dayOfWeek:", dayOfWeek);

          const isSaturday = dayOfWeek === 6;
          console.log("isSaturday:", isSaturday);

          const isSunday = dayOfWeek === 0;
          console.log("isSunday:", isSunday);

          const isMonToFri = dayOfWeek >= 1 && dayOfWeek <= 5;
          console.log("isMonToFri:", isMonToFri);

          // Build today's times
          const today_10_16 = new Date(now);
          today_10_16.setHours(10, 16, 0, 0);
          console.log("today_10_16:", today_10_16);

          const today_19_00 = new Date(now);
          today_19_00.setHours(19, 0, 0, 0);
          console.log("today_19_00:", today_19_00);

          // Build next day 06:00
          const nextDay = new Date(now);
          nextDay.setDate(nextDay.getDate() + 1);
          console.log("nextDay:", nextDay);

          const nextDay_06_00 = new Date(nextDay);
          nextDay_06_00.setHours(6, 0, 0, 0);
          console.log("nextDay_06_00:", nextDay_06_00);

          // Next day weekday check
          const nextDayOfWeek = nextDay.getDay();
          console.log("nextDayOfWeek:", nextDayOfWeek);

          const nextDayIsMonToFri = nextDayOfWeek >= 1 && nextDayOfWeek <= 5;
          console.log("nextDayIsMonToFri:", nextDayIsMonToFri);

          // Convert to ms
          const startLate = today_10_16.getTime(); // 10:16 AM
          console.log("startLate:", startLate);

          const shiftEnd = today_19_00.getTime(); // 19:00 PM
          console.log("shiftEnd:", shiftEnd);

          const nextShiftStart = nextDay_06_00.getTime(); // Next day 06:00 AM
          console.log("nextShiftStart:", nextShiftStart);


          if (isMonToFri) {
            if (nowTime >= startLate && nowTime < shiftEnd) {
              remarksRequired = true;
              remarksMessage = "Please provide a remark for early check-out.";
              console.log("early check-out detected (MonΓÇôFri, 10:16ΓÇô19:00).");
            }

          }

          if (remarksRequired && (!remarks || remarks.trim().length === 0)) {
            showWarningAlert("Remarks Required", remarksMessage);
            return;
          }

          // 2. Perform API call and update session history in AsyncStorage
          await Promise.all([
            setAttendance(
              user.employee_id, // Use employee_id
              locationData.coords.latitude,
              locationData.coords.longitude,
              "2", // Check-out action type
              remarks,
              1
            ),
            AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(updatedSessions)),
          ]);

          // 3. Calculate and set net duration for the *just completed* session (for lastDetailsMessage)
          let netCompletedDurationForDisplay: number | null = null;
          if (checkInTimeOfCurrentSession && checkOutTimeNow) {
            const rawCompletedDurationMs =
              checkOutTimeNow.getTime() - checkInTimeOfCurrentSession.getTime();
            const totalBreaksForThisSessionMs = calculateTotalBreaksDurationMs(
              breaksBeforeCheckout,
              wasOnBreakBeforeCheckout,
              breakSecondsBeforeCheckout,
              checkInTimeOfCurrentSession,
              checkOutTimeNow
            );
            netCompletedDurationForDisplay = Math.max(
              0,
              rawCompletedDurationMs - totalBreaksForThisSessionMs
            );
            console.log(
              "[confirmAttendanceAction] Just completed net duration:",
              formatDuration(netCompletedDurationForDisplay)
            );
          }

          // 4. Update lastDetailsMessage with captured details
          setLastDetailsMessage({
            show: true, // Explicitly show the last details message
            lastCheckInTime: formatTimeFromAPI(
              checkInStringOfCurrentSession,
              checkInTimeOfCurrentSession
            ),
            lastCheckOutTime: formatTimeFromAPI(
              formatDateToAPIString(checkOutTimeNow),
              checkOutTimeNow
            ),
            totalDuration: formatDuration(netCompletedDurationForDisplay || 0),
          });

          // 5. Reset main attendance display states as per request
          setAttendanceSessions(updatedSessions); // This updates the internal list of sessions
          setIsCheckedIn(false);
          setLastCheckInTime(null); // Clear for main display
          setLastCheckInTimeString(null); // Clear for main display
          setLastCheckOutTime(null); // Clear for main display
          setLastCheckOutTimeString(null); // Clear for main display
          setLiveDuration(null); // Clear live duration on checkout
          stopWorkTimer(); // Stop any leftover direct timer (useEffect will also clean up)
          setTodayCompletedNetDuration(null); // Clear completed duration for main display

          // When checking out, clear all break data and set break state to empty/not active
          // This must happen *after* using `breaksAtCheckout` for net duration calculation.
          setBreaks([]);
          setOnBreak(false);
          setBreakSeconds(0);
          if (user?.employee_id) {
            const { BREAK_STATUS_KEY, BREAK_START_TIME_KEY, BREAKS_KEY } =
              getStorageKeys(user.employee_id);
            await Promise.all([
              AsyncStorage.setItem(BREAK_STATUS_KEY, "false"),
              AsyncStorage.removeItem(BREAK_START_TIME_KEY),
              AsyncStorage.setItem(BREAKS_KEY, JSON.stringify([])),
            ]);
          }

          setOnBreak(false); // Ensure break is ended if somehow still active
          stopBreakTimer(); // Stop break timer
          showSuccessAlert("Check-Out Successful", "Great work today!");
          await fetchRecentActivity(user.employee_id); // Refresh activity for the current user
        }

        // Reset remarks input states after successful action
        setRemarks("");
        setShowRemarksInput(false);
        setCurrentActionTypeForRemarks(null);
        // The last setLastDetailsMessage is not needed here if it's set earlier
      }
    );
  };

  const cancelRemarksInput = () => {
    setRemarks("");
    setShowRemarksInput(false);
    setCurrentActionTypeForRemarks(null);
  };

  const handleStartBreak = async () => {
    // Only allow break if currently checked in and not already on break
    if (!isCheckedIn) {
      showWarningAlert(
        "Check-In Required",
        "You must be checked in to take a break."
      );
      return;
    }
    if (onBreak) {
      showWarningAlert("Break Active", "You are already on a break.");
      return;
    }

    await handleAttendanceAction(
      "3",
      setIsBreakLoading,
      async (locationData) => {
        if (!user?.employee_id) {
          // Use employee_id
          showErrorAlert("Not Found", "User information is not available.");
          return;
        }

        const now = new Date();
        const newBreaks = sortBreaksByStartTimeDesc([
          ...breaks,
          { start: now },
        ]); // Sort after adding

        const { BREAK_STATUS_KEY, BREAK_START_TIME_KEY, BREAKS_KEY } =
          getStorageKeys(user.employee_id);

        await Promise.all([
          setAttendance(
            user.employee_id,
            locationData.coords.latitude,
            locationData.coords.longitude,
            "3",
            "",
            1
          ), // "3" for Start Break
          AsyncStorage.setItem(BREAK_STATUS_KEY, "true"),
          AsyncStorage.setItem(BREAK_START_TIME_KEY, now.toISOString()),
          AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(newBreaks)),
        ]);

        setOnBreak(true);
        setBreaks(newBreaks);
        startBreakTimer();
        showInfoAlert("Break Started", "Enjoy your break!");
      }
    );
  };

  const handleStopBreak = async () => {
    // Only allow ending break if currently on break
    if (!onBreak) {
      showWarningAlert("No Active Break", "You are not currently on a break.");
      return;
    }

    await handleAttendanceAction(
      "4",
      setIsBreakLoading,
      async (locationData) => {
        if (!user?.employee_id) {
          // Use employee_id
          showErrorAlert("Not Found", "User information is not available.");
          return;
        }

        const now = new Date();
        // Find the active break (the one without an end time) and set its end time
        const updatedBreaks = breaks.map((brk) => {
          if (!brk.end) {
            // This is the active break
            return { ...brk, end: now };
          }
          return brk;
        });

        const sortedUpdatedBreaks = sortBreaksByStartTimeDesc(updatedBreaks); // Sort after updating

        const { BREAK_STATUS_KEY, BREAK_START_TIME_KEY, BREAKS_KEY } =
          getStorageKeys(user.employee_id);

        await Promise.all([
          setAttendance(
            user.employee_id,
            locationData.coords.latitude,
            locationData.coords.longitude,
            "4",
            "",
            1
          ), // "4" for End Break
          AsyncStorage.setItem(BREAK_STATUS_KEY, "false"),
          AsyncStorage.removeItem(BREAK_START_TIME_KEY), // Remove break start time (Corrected typo here)
          AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(sortedUpdatedBreaks)), // Update all breaks
        ]);

        setOnBreak(false);
        setBreaks(sortedUpdatedBreaks);
        stopBreakTimer();
        showSuccessAlert("Break Ended", "Welcome back to work!");
      }
    );
  };

  const formatBreakTime = (secs: number) => {
    // This function is no longer needed for active break display as formatDuration is used
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // The `getCompletedWorkDuration` is no longer used for the main card's "Total Duration"
  // as `todayCompletedNetDuration` state now handles that.
  // This function can be kept if needed for other specific calculations,
  // but it should also ideally use the `calculateTotalBreaksDurationMs` if it calculates net duration.
  // For now, it remains as is, but it's not the source of the main card's "Total Duration" anymore.
  const getCompletedWorkDuration = () => {
    if (!lastCheckInTime || !lastCheckOutTime) return null;
    const durationMs = lastCheckOutTime.getTime() - lastCheckInTime.getTime();
    return formatDuration(durationMs);
  };

  const getCurrentDate = () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    return new Date().toLocaleDateString(undefined, options);
  };

  const formatDisplayDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch (error) {
      return dateString;
    }
  };

  const formatDisplayTime = (timeString: string) => {
    if (!timeString || timeString === "") return "--:--";
    try {
      // Check if it's a simple time string like "HH:MM:SS" or "HH:MM"
      if (timeString.match(/^\d{2}:\d{2}(:\d{2})?$/)) {
        const [hours, minutes, seconds] = timeString.split(":").map(Number);
        const tempDate = new Date(); // Use a temporary date for formatting
        tempDate.setUTCHours(hours, minutes, seconds || 0, 0); // Use setUTCHours to treat input as UTC
        // Explicitly format in UTC
        return tempDate.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "UTC",
        });
      }
      // Otherwise, assume it's a full date string (like ISO) and parse it
      const date = new Date(timeString);
      // Check if the parsed date is valid
      if (isNaN(date.getTime())) {
        throw new Error("Invalid Date string");
      }
      // Explicitly format in UTC
      return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
      });
    } catch (error) {
      console.error("Error formatting time string:", timeString, error);
      return timeString; // Return original string if parsing fails
    }
  };

  const displayedActivityData = showAllRecentActivity
    ? attendanceData
    : attendanceData.slice(0, 6);

  const showShowMoreButton =
    attendanceData.length > 6 && !showAllRecentActivity;
  const showShowLessButton = attendanceData.length > 6 && showAllRecentActivity;

  // Breaks to display (either limited or all)
  const breaksToDisplay = showAllBreaks ? breaks : breaks.slice(0, 3);
  const showMoreBreaksButton = breaks.length > 3 && !showAllBreaks;
  const showLessBreaksButton = breaks.length > 3 && showAllBreaks;

  if (!isTabsContentReady) {
    console.log(
      "TabLayout: Waiting for tab content to be ready (isTabsContentReady = false)"
    );
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>
          Loading your workspace...
        </Text>
      </View>
    );
  }

  return (
    <>
      <BirthdayAlert
        visible={showBirthday}
        onClose={() => setShowBirthday(false)}
        name={user?.user_full_name}
      />
      <NotificationModal
        visible={showNotification}
        onClose={closeNotification}
      />
      <HolidayModal
        visible={showHolidayModal}
        onClose={closeHolidayModal}
      />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar barStyle="light-content" backgroundColor="#667eea" />

        {/* Header with Gradient */}
        <LinearGradient
          colors={["#667eea", "#764ba2"]}
          style={styles.headerGradient}
        >
          <SafeAreaView edges={["top"]}>
            <View style={styles.headerContent}>
              <View style={styles.headerTop}>
                <View style={styles.userInfo}>
                  {/* <View style={styles.avatarContainer}>
                    <User size={24} color="#ffffff" />
                  </View> */}
                  <View style={styles.userDetails}>
                    <Text style={styles.greeting}>
                      Hi, {user?.user_full_name?.split(" ")[0] || "Employee"}
                      !
                    </Text>
                    <Text style={styles.date}>{getCurrentDate()}</Text>
                  </View>
                </View>

                <View style={styles.statusIndicator}>
                  <TouchableOpacity
                    style={{
                      marginLeft: 12,
                      padding: 8,
                      borderRadius: 20,
                      backgroundColor: colors.card,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                    activeOpacity={0.7}
                    onPress={() => {
                      setShowNotification(true);
                    }}
                    accessibilityLabel="Notifications"
                  >
                    <View>
                      <Bell size={20} color={colors.text} />
                      <View
                        style={{
                          position: "absolute",
                          top: -2,
                          right: -2,
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: "#ef4444",
                          borderWidth: 1.5,
                          borderColor: colors.card,
                          zIndex: 10,
                        }}
                      />
                    </View>
                  </TouchableOpacity>
                </View>


                <View style={styles.statusIndicator}>
                  <TouchableOpacity
                    style={{
                      marginLeft: 12,
                      padding: 8,
                      borderRadius: 20,
                      backgroundColor: colors.card,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                    activeOpacity={0.7}
                    onPress={() => {
                      setShowHolidayModal(true);
                    }}
                    accessibilityLabel="HolidayList"
                  >
                    <View>
                      <Download size={20} color={colors.text} />
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </SafeAreaView>
        </LinearGradient>

        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
        >
          {/* Main Attendance Card */}
          <View
            style={[
              styles.mainCard,
              colors.card === "#1E293B"
                ? { borderWidth: 2, borderColor: "#ffffff" }
                : {},
            ]}
          >
            <LinearGradient
              colors={[colors.card, colors.card]}
              style={[styles.cardGradient]}
            >
              {/* Status Header */}
              <View style={styles.statusHeader}>
                {!onBreak && (
                  <View style={styles.statusLeft}>
                    <View
                      style={[
                        styles.statusDot,
                        {
                          backgroundColor: isCheckedIn ? "#10b981" : "#ef4444",
                        },
                      ]}
                    />
                    <Text style={[styles.statusText, { color: colors.text }]}>
                      {isCheckedIn ? "Currently Working" : "Not Working"}
                    </Text>
                  </View>
                )}
                {onBreak && (
                  <View style={styles.breakBadge}>
                    <Coffee size={14} color="#ffffff" />
                    <Text style={styles.breakBadgeText}>On Break</Text>
                  </View>
                )}
              </View>

              {/* Consolidated Time Information Box */}
              <View
                style={[
                  styles.consolidatedTimeBox,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                {/* Check In Row */}
                <View style={styles.consolidatedTimeRow}>
                  <View style={styles.consolidatedTimeLabelContainer}>
                    <LogIn
                      size={18}
                      color="#16a34a"
                      style={styles.consolidatedTimeIcon}
                    />
                    <Text
                      style={[
                        styles.consolidatedTimeLabel,
                        { color: colors.text },
                      ]}
                    >
                      Check In
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.consolidatedTimeValue,
                      { color: colors.text },
                    ]}
                  >
                    {formatTimeFromAPI(lastCheckInTimeString, lastCheckInTime)}
                  </Text>
                </View>

                {/* Check Out Row */}
                <View style={styles.consolidatedTimeRow}>
                  <View style={styles.consolidatedTimeLabelContainer}>
                    <LogOut
                      size={18}
                      color="#dc2626"
                      style={styles.consolidatedTimeIcon}
                    />
                    <Text
                      style={[
                        styles.consolidatedTimeLabel,
                        { color: colors.text },
                      ]}
                    >
                      Check Out
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.consolidatedTimeValue,
                      { color: colors.text },
                    ]}
                  >
                    {formatTimeFromAPI(
                      lastCheckOutTimeString,
                      lastCheckOutTime
                    )}
                  </Text>
                </View>

                {/* Total Duration Row - Hide when on break */}
                <View style={styles.consolidatedTimeRow}>
                  <View style={styles.consolidatedTimeLabelContainer}>
                    <Clock
                      size={18}
                      color="#d97706"
                      style={styles.consolidatedTimeIcon}
                    />
                    <Text
                      style={[
                        styles.consolidatedTimeLabel,
                        { color: colors.text },
                      ]}
                    >
                      Total Duration
                    </Text>
                  </View>
                  {/* Ensure all rendered strings are within a <Text> component */}
                  <Text
                    style={[
                      styles.consolidatedTimeValue,
                      { color: colors.text },
                    ]}
                  >
                    {!onBreak ? (
                      isCheckedIn ? (
                        liveDuration !== null ? (
                          <Text>{formatDuration(liveDuration)}</Text>
                        ) : (
                          <Text>--:--</Text>
                        )
                      ) : todayCompletedNetDuration !== null ? (
                        <Text>{formatDuration(todayCompletedNetDuration)}</Text>
                      ) : (
                        <Text>--:--</Text>
                      )
                    ) : (
                      <Text
                        style={{
                          color: "#8b5cf6",
                          fontWeight: "bold",
                          fontSize: 16,
                        }}
                      >
                        On Break
                      </Text>
                    )}
                  </Text>
                </View>
              </View>

              {lastDetailsMessage.show && (
                <View
                  style={[
                    styles.consolidatedTimeBox,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      borderWidth: 2,
                      borderRadius: 14,
                      shadowColor: "#000",
                      shadowOpacity: 0.13,
                      shadowOffset: { width: 0, height: 3 },
                      shadowRadius: 7,
                      marginVertical: 16,
                      padding: 20,
                      elevation: 3,
                    },
                  ]}
                >
                  {/* Last Working Details */}
                  <View style={{ marginBottom: 14 }}>
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 16,
                        fontWeight: "bold",
                        textAlign: "center",
                        marginBottom: 2,
                      }}
                    >
                      Last working details
                    </Text>
                  </View>
                  {/* Check In Row */}
                  <View
                    style={[
                      styles.consolidatedTimeRow,
                      {
                        marginBottom: 8,
                        borderBottomWidth: 1,
                        borderColor: colors.border,
                        paddingBottom: 8,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.consolidatedTimeLabelContainer,
                        { flexDirection: "row", alignItems: "center" },
                      ]}
                    >
                      <LogIn
                        size={20}
                        color="#22c55e"
                        style={styles.consolidatedTimeIcon}
                      />
                      <Text
                        style={[
                          styles.consolidatedTimeLabel,
                          {
                            color: colors.text,
                            fontWeight: "700",
                            marginLeft: 5,
                          },
                        ]}
                      >
                        Check In
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.consolidatedTimeValue,
                        { color: colors.text, fontWeight: "500", fontSize: 16 },
                      ]}
                    >
                      {lastDetailsMessage.lastCheckInTime}
                    </Text>
                  </View>

                  {/* Check Out Row */}
                  <View
                    style={[
                      styles.consolidatedTimeRow,
                      {
                        marginBottom: 8,
                        borderBottomWidth: 1,
                        borderColor: colors.border,
                        paddingBottom: 8,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.consolidatedTimeLabelContainer,
                        { flexDirection: "row", alignItems: "center" },
                      ]}
                    >
                      <LogOut
                        size={20}
                        color="#f87171"
                        style={styles.consolidatedTimeIcon}
                      />
                      <Text
                        style={[
                          styles.consolidatedTimeLabel,
                          {
                            color: colors.text,
                            fontWeight: "700",
                            marginLeft: 5,
                          },
                        ]}
                      >
                        Check Out
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.consolidatedTimeValue,
                        { color: colors.text, fontWeight: "500", fontSize: 16 },
                      ]}
                    >
                      {lastDetailsMessage.lastCheckOutTime}
                    </Text>
                  </View>

                  {/* Total Duration Row */}
                  <View style={styles.consolidatedTimeRow}>
                    <View
                      style={[
                        styles.consolidatedTimeLabelContainer,
                        { flexDirection: "row", alignItems: "center" },
                      ]}
                    >
                      <Clock
                        size={20}
                        color="#f59e42"
                        style={styles.consolidatedTimeIcon}
                      />
                      <Text
                        style={[
                          styles.consolidatedTimeLabel,
                          {
                            color: colors.text,
                            fontWeight: "700",
                            marginLeft: 5,
                          },
                        ]}
                      >
                        Total Duration
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.consolidatedTimeValue,
                        { color: colors.text, fontWeight: "600", fontSize: 16 },
                      ]}
                    >
                      {lastDetailsMessage.totalDuration}
                    </Text>
                  </View>
                </View>
              )}

              {/* Breaks Section */}
              {isCheckedIn && (
                <View
                  style={[
                    styles.breaksSection,
                    { backgroundColor: colors.card },
                  ]}
                >
                  <View style={styles.breaksSectionHeader}>
                    <Coffee size={18} color="#8b5cf6" />
                    <Text
                      style={[
                        styles.breaksTitle,
                        {
                          textAlign: "left",
                          color: colors.text,
                          flex: 1,
                          marginLeft: 8,
                        },
                      ]}
                    >
                      Break Summary
                    </Text>
                    {/* NEW: Show More/Less button for breaks */}
                    {breaks.length > 3 && (
                      <TouchableOpacity
                        onPress={() => setShowAllBreaks((prev) => !prev)}
                        style={[
                          styles.showMoreLessBreakButton,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Text
                          style={[
                            styles.showMoreLessBreakButtonText,
                            { color: colors.buttonText },
                          ]}
                        >
                          {showAllBreaks ? "Show Less" : "Show More"}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {breaks.length > 0 ? (
                    <View style={styles.breaksContent}>
                      <Text
                        style={[styles.breaksTotal, { color: colors.primary }]}
                      >
                        Total Break Time:{" "}
                        {(() => {
                          // This calculates the total duration of all breaks including active one.
                          // It's separate from the "Total Duration" of work.
                          return formatDuration(
                            calculateTotalBreaksDurationMs(
                              breaks,
                              onBreak,
                              breakSeconds
                            )
                          );
                        })()}
                      </Text>
                      {breaksToDisplay.map((brk, index) => {
                        // Use breaksToDisplay here
                        const isActiveBreak = onBreak && !brk.end; // Identify active break
                        let duration = "--:--";
                        if (isActiveBreak) {
                          // Changed to format active break duration as HH:mm:ss
                          duration = formatDuration(breakSeconds * 1000);
                        } else if (brk.end) {
                          duration = formatDuration(
                            brk.end.getTime() - brk.start.getTime()
                          );
                        }
                        return (
                          <View
                            key={
                              brk.start.getTime() +
                              (brk.end?.getTime() || index)
                            }
                            style={styles.breakItem}
                          >
                            <View
                              style={[
                                styles.breakDot,
                                { backgroundColor: colors.primary },
                              ]}
                            />
                            <Text
                              style={[
                                styles.breakText,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {formatTimeFromAPI(null, brk.start)} -{" "}
                              {isActiveBreak
                                ? "Active"
                                : brk.end
                                  ? formatTimeFromAPI(null, brk.end)
                                  : "--:--"}
                              <Text
                                style={[
                                  styles.breakDuration,
                                  { color: colors.primary },
                                ]}
                              >
                                {" "}
                                ({duration})
                              </Text>
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.noBreaksContainer,
                        { backgroundColor: colors.background },
                      ]}
                    >
                      <Text
                        style={[
                          styles.noBreaksText,
                          { color: colors.textSecondary },
                        ]}
                      >
                        No breaks recorded yet today.
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* Remarks Input Section */}
              {showRemarksInput && (
                <View
                  style={[
                    styles.remarksInputContainer,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.remarksLabel, { color: colors.text }]}>
                    {currentActionTypeForRemarks === "1"
                      ? "Reason for Check-in (e.g., late, early, weekend)"
                      : "Reason for Check-out (e.g., early)"}{" "}
                    (Required if applicable)
                  </Text>
                  <TextInput
                    style={[
                      styles.remarksInput,
                      {
                        borderColor: colors.border,
                        color: colors.text,
                        backgroundColor: colors.background,
                      },
                    ]}
                    placeholder="Add a comment (e.g., 'Late due to traffic', 'Early checkout')"
                    placeholderTextColor={colors.textSecondary}
                    value={remarks}
                    onChangeText={setRemarks}
                    multiline
                    numberOfLines={3}
                  />
                  <View style={styles.remarksActions}>
                    <TouchableOpacity
                      style={[
                        styles.remarksButton,
                        styles.cancelRemarksButton,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={cancelRemarksInput}
                    >
                      <Text
                        style={[
                          styles.remarksButtonText,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Cancel
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.remarksButton,
                        styles.confirmRemarksButton,
                        { backgroundColor: colors.primary },
                      ]}
                      onPress={confirmAttendanceAction}
                      disabled={
                        (isCheckInLoading &&
                          currentActionTypeForRemarks === "1") ||
                        (isCheckOutLoading &&
                          currentActionTypeForRemarks === "2")
                      }
                      activeOpacity={0.8}
                    >
                      {(isCheckInLoading &&
                        currentActionTypeForRemarks === "1") ||
                        (isCheckOutLoading &&
                          currentActionTypeForRemarks === "2") ? (
                        <ActivityIndicator color="#ffffff" size="small" />
                      ) : (
                        <Text style={styles.remarksButtonText}>
                          Confirm{" "}
                          {currentActionTypeForRemarks === "1"
                            ? "Check-in"
                            : "Check-out"}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Action Buttons - Only show if remarks input is not active */}
              {!showRemarksInput && (
                <View style={styles.actionButtons}>
                  {!isCheckedIn ? (
                    // Check-in and Clear buttons row
                    <View style={styles.checkInClearButtonRow}>
                      <TouchableOpacity
                        style={[
                          styles.primaryButton,
                          styles.actionButtonBase, // Apply base styles for height/width
                        ]}
                        onPress={handleCheckInPress}
                        disabled={isCheckInLoading}
                        activeOpacity={0.8}
                      >
                        <LinearGradient
                          colors={["#10b981", "#059669"]}
                          style={styles.buttonGradient}
                        >
                          {isCheckInLoading ? (
                            <ActivityIndicator
                              color="#ffffff"
                              size="small"
                              style={{ marginRight: 8 }}
                            />
                          ) : (
                            <LogIn
                              size={22}
                              color="#ffffff"
                              style={{ marginRight: 8 }}
                            />
                          )}
                          <Text style={styles.buttonText}>Check In</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                      {lastDetailsMessage.show && (
                        <TouchableOpacity
                          style={[
                            styles.primaryButton,
                            // Apply base styles for height/width
                            { marginLeft: 8 }, // Add margin for spacing
                          ]}
                          onPress={handleClear}
                          activeOpacity={0.8}
                        >
                          <LinearGradient
                            colors={["#9ca3af", "#6b7280"]}
                            style={styles.buttonGradient}
                          >
                            <Trash2
                              size={22}
                              color="#ffffff"
                              style={{ marginRight: 8 }}
                            />
                            <Text style={styles.buttonText}>Clear</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : (
                    <View style={styles.buttonRow}>
                      <TouchableOpacity
                        style={[styles.secondaryButton, { marginRight: 8 }]}
                        onPress={onBreak ? handleStopBreak : handleStartBreak}
                        disabled={isBreakLoading}
                        activeOpacity={0.8}
                      >
                        <LinearGradient
                          colors={
                            onBreak
                              ? ["#f59e0b", "#d97706"]
                              : ["#8b5cf6", "#7c3aed"]
                          }
                          style={styles.buttonGradient}
                        >
                          {isBreakLoading ? (
                            <ActivityIndicator color="#ffffff" size="small" />
                          ) : (
                            <Coffee size={20} color="#ffffff" />
                          )}
                          <Text style={styles.buttonTextSmall}>
                            {onBreak ? "End Break" : "Take Break"}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.secondaryButton, { marginLeft: 8 }]}
                        onPress={handleCheckOutPress}
                        disabled={isCheckOutLoading || onBreak}
                        activeOpacity={0.8}
                      >
                        <LinearGradient
                          colors={
                            onBreak
                              ? ["#9ca3af", "#6b7280"]
                              : ["#ef4444", "#dc2626"]
                          }
                          style={styles.buttonGradient}
                        >
                          {isCheckOutLoading ? (
                            <ActivityIndicator color="#ffffff" size="small" />
                          ) : (
                            <LogOut size={20} color="#ffffff" />
                          )}
                          <Text style={styles.buttonTextSmall}>Check Out</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginVertical: 12,
                  paddingHorizontal: 24,
                  width: "100%",
                }}
              >
                <Text
                  style={{
                    color: "red",
                    fontSize: 15,
                    textAlign: "center",
                    fontWeight: "bold",
                    flex: 1,
                  }}
                >
                  Note: Please make sure to check out at the end of your shift
                  or it will automatically checkout at 11:59 PM
                </Text>
              </View>
            </LinearGradient>
          </View>

          {/* Stats Section */}
          <View style={styles.statsContainer}>
            <AttendanceStats />
          </View>

          {/* Recent Activity */}
          <View style={styles.activitySection}>
            <View style={styles.sectionHeader}>
              <Activity size={20} color="#6366f1" />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Recent Activity
              </Text>
            </View>
            {displayedActivityData.length > 0 ? (
              <View style={styles.activityList}>
                {displayedActivityData.map((record, index) => (
                  <AttendanceCard
                    key={record.attendance_id || index}
                    date={formatDisplayDate(record.attendance_date)}
                    checkIn={formatDisplayTime(record.check_in_time)}
                    checkOut={formatDisplayTime(record.check_out_time)}
                    duration={
                      record.duration === "Invalid time"
                        ? "--:--"
                        : record.duration
                    }
                    status={record.attendance_status}
                  />
                ))}
                {showShowMoreButton && (
                  <TouchableOpacity
                    style={[
                      styles.showMoreButton,
                      { backgroundColor: colors.primary },
                    ]}
                    onPress={() => setShowAllRecentActivity(true)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.showMoreButtonText}>Show More</Text>
                  </TouchableOpacity>
                )}
                {showShowLessButton && (
                  <TouchableOpacity
                    style={[
                      styles.showMoreButton,
                      { backgroundColor: colors.primary },
                    ]}
                    onPress={() => setShowAllRecentActivity(false)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.showMoreButtonText}>Show Less</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View
                style={[styles.emptyState, { backgroundColor: colors.card }]}
              >
                <Calendar size={48} color={colors.textSecondary} />
                <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
                  No Records Found
                </Text>
                <Text
                  style={[
                    styles.emptyStateText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Your attendance history will appear here here once you start
                  tracking.
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>

      {/* Custom Alert Component */}
      <CustomAlert
        visible={customAlertVisible}
        onClose={closeCustomAlert}
        type={customAlertType}
        title={customAlertTitle}
        message={customAlertMessage}
        onConfirm={() => {
          if (customAlertOnConfirmRef.current) {
            customAlertOnConfirmRef.current();
          }
          closeCustomAlert();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    zIndex: 9999,
    backgroundColor: "rgba(102, 126, 234, 1)",
  },
  loadingContent: {
    alignItems: "center",
  },
  loadingText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
  },
  headerGradient: {
    paddingBottom: 20,
  },
  headerContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  userDetails: {
    flex: 1,
  },
  greeting: {
    fontSize: 24,
    fontWeight: "700",
    color: "#ffffff",
    marginBottom: 2,
  },
  date: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    fontWeight: "500",
  },
  statusIndicator: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
    marginTop: 5,
  },
  mainCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  cardGradient: {
    borderRadius: 20,
    padding: 24,
  },
  statusHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  statusLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
  },
  statusText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1f2937",
  },
  breakBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f59e0b",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  breakBadgeText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 4,
  },
  // Removed old timeGrid, timeCard, timeIconContainer styles

  // New styles for the consolidated time information box
  consolidatedTimeBox: {
    backgroundColor: "#ffffff", // A clear background for the box
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#e0e0e0", // Subtle border
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  consolidatedTimeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10, // Spacing between rows
  },
  consolidatedTimeLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  consolidatedTimeIcon: {
    marginRight: 8,
  },
  consolidatedTimeLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151", // Darker text for labels
  },
  consolidatedTimeValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937", // Even darker for values
  },

  breaksSection: {
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  breaksSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    justifyContent: "space-between", // Align title and button
  },
  breaksTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937",
    marginLeft: 8,
  },
  breaksContent: {
    marginLeft: 26,
  },
  breaksTotal: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6366f1",
    marginBottom: 8,
  },
  breakItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  breakDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#8b5cf6",
    marginRight: 8,
  },
  breakText: {
    fontSize: 13,
    color: "#4b5563",
    fontWeight: "500",
  },
  breakDuration: {
    color: "#8b5cf6",
    fontWeight: "600",
  },
  noBreaksContainer: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#e0f2fe",
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 10,
    marginTop: 8,
  },
  noBreaksText: {
    fontSize: 14,
    color: "#0284c7",
    fontWeight: "500",
  },
  actionButtons: {
    marginTop: 8,
  },
  checkInClearButtonRow: {
    // New style for the row containing check-in and clear buttons
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  buttonRow: {
    flexDirection: "row",
  },
  primaryButton: {},
  actionButtonBase: {
    // Base style for check-in and clear buttons
    flex: 1, // Distribute space evenly
    height: 50, // Consistent height
    alignItems: "center",
    width: "100%",
    justifyContent: "center",
  },
  secondaryButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    overflow: "hidden",
  },
  buttonGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    borderRadius: 20,
    overflow: "hidden",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 8,
  },
  buttonTextSmall: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 6,
  },
  statsContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  activitySection: {
    marginHorizontal: 20,
    marginBottom: 40,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f2937",
    marginLeft: 8,
  },
  activityList: {
    gap: 12,
  },
  emptyState: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 40,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#374151",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: 20,
  },
  remarksInputContainer: {
    marginTop: 16,
    marginBottom: 24,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
  },
  remarksLabel: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 12,
  },
  remarksInput: {
    minHeight: 100,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    textAlignVertical: "top",
    borderWidth: 1,
  },
  remarksActions: {
    flexDirection: "row",
    marginTop: 20,
    gap: 10,
  },
  remarksButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelRemarksButton: {
    borderWidth: 1,
  },
  confirmRemarksButton: {},
  remarksButtonText: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  showMoreButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 16,
    alignSelf: "center",
  },
  showMoreButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  // NEW STYLES for break show more/less
  showMoreLessBreakButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#e0e7ff", // Light purple background
  },
  showMoreLessBreakButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6366f1", // Primary color text
  },
});
