"use client";
import CustomAlert from "@/components/alert/IndexAlert";
import AttendanceStats from "@/components/attendance-stats";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/context/theme-context";
import { StatusBar } from "expo-status-bar";



import {
  getCheckInTime,
  getEmpAttendanceDetailsByEmpID,
  setAttendance,
} from "@/api";
import { HolidayModal } from "@/components/HolidayList";
import { NotificationModal } from "@/components/Notification";
import BirthdayAlert from "@/components/alert/BirthdayAlert";
import {
  AttendanceRecord,
  AttendanceSession,
  CurrentDayStatusAPIResponse,
  GetCheckInTimeRawResponse
} from "@/components/home/types";
import {
  calculateTotalBreaksDurationMs,
  createDateFromTimeString,
  formatDateToAPIString,
  formatDuration,
  formatTimeFromAPI,
  getCurrentDate,
  getStorageKeys,
  getTodayString,
  parseAPIDateString,
  sortBreaksByStartTimeDesc
} from "@/components/home/utils";
import { useTabsLoading } from "@/context/TabsLoadingContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useIsFocused } from "@react-navigation/native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View
} from "react-native";

import AttendanceActions from "@/components/home/AttendanceActions";
import AttendanceStatus from "@/components/home/AttendanceStatus";
import BreakTracker from "@/components/home/BreakTracker";
import HomeHeader from "@/components/home/HomeHeader";
import LastSessionReport from "@/components/home/LastSessionReport";
import RecentActivitySection from "@/components/home/RecentActivitySection";
import TimeTrackingSummary from "@/components/home/TimeTrackingSummary";

const BACKGROUND_ATTENDANCE_TASK = "BACKGROUND_ATTENDANCE_TASK";

// Helper to safely stop background location task
const safeStopLocationUpdates = async () => {
  try {
    const isDefined = TaskManager.isTaskDefined(BACKGROUND_ATTENDANCE_TASK);
    if (!isDefined) {
      console.log("[BackgroundTasks] Task not defined, nothing to stop.");
      return;
    }
    const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_ATTENDANCE_TASK);
    if (isRunning) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_ATTENDANCE_TASK);
      console.log("[BackgroundTasks] Stopped location updates.");
    }
  } catch (err) {
    console.warn("[BackgroundTasks] Error stopping location updates:", err);
  }
};

// Task Manager definition for background execution
TaskManager.defineTask(BACKGROUND_ATTENDANCE_TASK, async ({ data, error }) => {
  if (error) {
    console.error("[BackgroundTasks] Error in background location task:", error);
    return;
  }
  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    const location = locations[0];
    if (location) {
      console.log("[BackgroundTasks] Received background location:", location.coords);
      try {
        const pendingActionStr = await AsyncStorage.getItem("pending_attendance_action");
        if (pendingActionStr) {
          const pendingAction = JSON.parse(pendingActionStr);
          const { emp_id, actionType, remarks, timestamp } = pendingAction;

          const lockKey = `processed_${actionType}_${timestamp}`;
          
          const alreadyProcessed = await AsyncStorage.getItem(lockKey);
          if (alreadyProcessed === "true") {
            console.log("[BackgroundTasks] Action already successfully processed, skipping.");
            return;
          }

          if (alreadyProcessed && alreadyProcessed.startsWith("processing_foreground_")) {
            const timeStr = alreadyProcessed.replace("processing_foreground_", "");
            if (Date.now() - parseInt(timeStr) < 30000) {
              console.log("[BackgroundTasks] Foreground is actively processing, skipping.");
              return;
            }
          }

          // Set flag immediately to "lock" this request for background
          const bgLock = "processing_background_" + Date.now();
          await AsyncStorage.setItem(lockKey, bgLock);
          await new Promise(resolve => setTimeout(resolve, 200));
          if (await AsyncStorage.getItem(lockKey) !== bgLock) {
             console.log("[BackgroundTasks] Lost race to acquire lock, skipping.");
             return;
          }

        console.log("[BackgroundTasks] Executing pending action:", actionType, "for", emp_id);

        try {
          const attendanceResponse = await setAttendance(emp_id, location.coords.latitude, location.coords.longitude, actionType, remarks, 1);
          
          if (attendanceResponse?.status === 0 || attendanceResponse?.status === 200) {
            await AsyncStorage.setItem(lockKey, "true");
            await AsyncStorage.removeItem("pending_attendance_action");
            // Stop updates once processed
            await safeStopLocationUpdates();
            console.log("[BackgroundTasks] Successfully processed background attendance and stopped updates.");
          } else {
            // If failed, we might want to let foreground or next retry attempt it
            await AsyncStorage.removeItem(lockKey); 
          }
        } catch (apiErr) {
          console.error("[BackgroundTasks] API Error:", apiErr);
          await AsyncStorage.removeItem(lockKey);
        }
        }
      } catch (err) {
        console.error("[BackgroundTasks] Error processing background attendance:", err);
      }
    }
  }
});

// Helper function to fetch current day status
async function getCurrentDayActiveAttendance(
  employeeId: string,
  userId: string
): Promise<CurrentDayStatusAPIResponse> {
  try {
    const rawResponse: GetCheckInTimeRawResponse = await getCheckInTime(
      employeeId,
      userId
    );

    console.log("[getCurrentDayActiveAttendance] RAW API Response for user:", employeeId, "=>", JSON.stringify(rawResponse));

    // Default 'empty' response structure
    const result: CurrentDayStatusAPIResponse = {
      status: 404, // Default to not found/no active session
      message: "No active session found",
      data: {
        currentCheckInTime: null,
        todayBreaks: [],
      },
    };

    if (
      rawResponse &&
      (rawResponse.status === 200 || rawResponse.status === 0) &&
      rawResponse.data
    ) {
      console.log("[getCurrentDayActiveAttendance] ✅ Success: Active session found for", employeeId);
      // Map the simple API response to our internal structure
      result.status = 200;
      result.message = "Active session found";
      result.data = {
        currentCheckInTime:
          (!rawResponse.data.current_checkin_time || rawResponse.data.current_checkin_time === "")
            ? null
            : rawResponse.data.current_checkin_time,
        todayBreaks: Array.isArray(rawResponse.data.break_lists)
          ? rawResponse.data.break_lists.map((brk) => ({
            start: brk.break_start_time,
            end: brk.break_end_time,
          }))
          : [],
      };
    } else {
      console.log("[getCurrentDayActiveAttendance] ℹ️ No active session or Error: ", rawResponse?.message || "N/A");
    }

    console.log("[getCurrentDayActiveAttendance] Processed Result:", JSON.stringify(result));
    return result;
  } catch (error) {
    console.warn("Error fetching current day status:", error);
    return {
      status: 500,
      message: "Error fetching status",
      data: { currentCheckInTime: null, todayBreaks: [] },
    };
  }
}

export default function Home() {
  const { colors, isDark } = useTheme();
  const isFocused = useIsFocused();

  const { user, logout, isAuthInitializing } = useAuth();
  const { width } = Dimensions.get("window");

  // State for CustomAlert
  const [customAlertVisible, setCustomAlertVisible] = useState(false);
  const [customAlertType, setCustomAlertType] = useState<
    "success" | "error" | "warning" | "info"
  >("info");
  const [customAlertTitle, setCustomAlertTitle] = useState("");
  const [customAlertMessage, setCustomAlertMessage] = useState("");
  const customAlertOnConfirmRef = useRef<(() => void) | null>(null);

  // Auto Checkout trigger tracker
  const autoCheckoutTriggeredRef = useRef(false);





  useEffect(() => {
    const checkBirthday = async () => {
      if (user?.emp_dob && user?.employee_id) {
        const today = new Date();
        const currentYear = today.getFullYear();
        const todayYYYYMMDD =
          currentYear +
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
          const storageKey = `birthday_alert_shown_${user.employee_id}_${currentYear} `;
          const isShown = await AsyncStorage.getItem(storageKey);
          if (!isShown) {
            setShowBirthday(true);
            await AsyncStorage.setItem(storageKey, "true");
          }
        }
      }
    };
    checkBirthday();
  }, [user?.emp_dob, user?.employee_id]);

  console.log("user", user);

  // Helper functions for CustomAlert
  const showCustomAlert = (
    type: "success" | "error" | "warning" | "info",
    title: string,
    message: string,
    onConfirm?: () => void
  ) => {
    setCustomAlertType(type);
    setCustomAlertTitle(title);
    setCustomAlertMessage(message);
    customAlertOnConfirmRef.current = onConfirm || null;
    setCustomAlertVisible(true);
  };

  const showSuccessAlert = (
    title: string,
    message: string,
    onConfirm?: () => void
  ) => showCustomAlert("success", title, message, onConfirm);
  const showErrorAlert = (
    title: string,
    message: string,
    onConfirm?: () => void
  ) => showCustomAlert("error", title, message, onConfirm);
  const showWarningAlert = (
    title: string,
    message: string,
    onConfirm?: () => void
  ) => showCustomAlert("warning", title, message, onConfirm);
  const showInfoAlert = (
    title: string,
    message: string,
    onConfirm?: () => void
  ) => showCustomAlert("info", title, message, onConfirm);

  const closeCustomAlert = () => {
    setCustomAlertVisible(false);
    customAlertOnConfirmRef.current = null;
  };

  const [attendanceSessions, setAttendanceSessions] = useState<
    AttendanceSession[]
  >([]);
  const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
  const [onBreak, setOnBreak] = useState(false);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [breaks, setBreaks] = useState<Array<{ start: Date; end?: Date }>>([]);

  // Loading states
  const [isCheckInLoading, setIsCheckInLoading] = useState(false);
  const [isCheckOutLoading, setIsCheckOutLoading] = useState(false);
  const [isBreakLoading, setIsBreakLoading] = useState(false);
  const [isSplashLoading, setIsSplashLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [lastCheckInTime, setLastCheckInTime] = useState<Date | null>(null);
  const [lastCheckInTimeString, setLastCheckInTimeString] = useState<
    string | null
  >(null);
  const [lastCheckOutTime, setLastCheckOutTime] = useState<Date | null>(null);
  const [lastCheckOutTimeString, setLastCheckOutTimeString] = useState<
    string | null
  >(null);

  const [liveDuration, setLiveDuration] = useState<number | null>(null);
  const [todayCompletedNetDuration, setTodayCompletedNetDuration] = useState<
    number | null
  >(null);

  const [remarks, setRemarks] = useState("");
  const [showRemarksInput, setShowRemarksInput] = useState(false);
  const [currentActionTypeForRemarks, setCurrentActionTypeForRemarks] =
    useState<string | null>(null);
  const actionTypeRef = useRef<string | null>(null);

  const [checkDate, setCheckDate] = useState("");
  const [showNotification, setShowNotification] = useState(false);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [showBirthday, setShowBirthday] = useState(false);

  // New state for "Last working details" message box
  const [lastDetailsMessage, setLastDetailsMessage] = useState({
    show: false,
    lastCheckInTime: "",
    lastCheckOutTime: "",
    totalDuration: "",
  });

  const [showAllRecentActivity, setShowAllRecentActivity] = useState(false);

  const { isTabsContentReady, setTabsContentReady } = useTabsLoading();

  // Refs for timers
  const workTimerRef = useRef<NodeJS.Timeout | null>(null);
  const breakTimerRef = useRef<NodeJS.Timeout | null>(null);
  const syncInProgress = useRef(false);

  // --- Constants ---
  const today = getTodayString();
  const {
    SESSIONS_KEY,
    SESSIONS_DATE_KEY,
    BREAK_STATUS_KEY,
    BREAK_START_TIME_KEY,
    BREAKS_KEY,
  } = user?.employee_id
      ? getStorageKeys(user.employee_id)
      : {
        SESSIONS_KEY: "",
        SESSIONS_DATE_KEY: "",
        BREAK_STATUS_KEY: "",
        BREAK_START_TIME_KEY: "",
        BREAKS_KEY: "",
      };

  const closeNotification = () => setShowNotification(false);
  const closeHolidayModal = () => setShowHolidayModal(false);

  // --- Timer Functions ---

  const stopWorkTimer = () => {
    if (workTimerRef.current) {
      clearInterval(workTimerRef.current);
      workTimerRef.current = null;
    }
  };

  const startBreakTimer = (initialSeconds = 0) => {
    if (breakTimerRef.current) clearInterval(breakTimerRef.current);
    setBreakSeconds(initialSeconds);
    breakTimerRef.current = setInterval(() => {
      setBreakSeconds((prev: number) => prev + 1);
    }, 1000) as unknown as NodeJS.Timeout;
  };

  const stopBreakTimer = () => {
    if (breakTimerRef.current) {
      clearInterval(breakTimerRef.current);
      breakTimerRef.current = null;
    }
  };

  const stopAllTimers = () => {
    stopWorkTimer();
    stopBreakTimer();
  };

  const resetAllAttendanceStateAndStorage = async (empId?: string) => {
    const targetEmpId = empId || user?.employee_id;
    console.log("[resetAllAttendanceStateAndStorage] Resetting state for:", targetEmpId);

    setIsCheckedIn(false);
    setLastCheckInTime(null);
    setLastCheckInTimeString(null);
    setLastCheckOutTime(null);
    setLastCheckOutTimeString(null);
    setAttendanceSessions([]);
    setOnBreak(false);
    setBreaks([]);
    stopAllTimers();
    setTodayCompletedNetDuration(null);
    setLiveDuration(null);
    setLastDetailsMessage({
      show: false,
      lastCheckInTime: "",
      lastCheckOutTime: "",
      totalDuration: "",
    });

    if (targetEmpId) {
      const keys = getStorageKeys(targetEmpId);
      await Promise.all([
        AsyncStorage.setItem(keys.SESSIONS_KEY, JSON.stringify([])),
        AsyncStorage.setItem(keys.SESSIONS_DATE_KEY, getTodayString()),
        AsyncStorage.setItem(keys.BREAK_STATUS_KEY, "false"),
        AsyncStorage.removeItem(keys.BREAK_START_TIME_KEY),
        AsyncStorage.setItem(keys.BREAKS_KEY, JSON.stringify([]))
      ]);
    }
  };

  // --- Initialization & Data Fetching ---

  const fetchRecentActivity = async (employeeId: string) => {
    try {
      const response = await getEmpAttendanceDetailsByEmpID(employeeId);
      let records: any[] = [];
      if (response && Array.isArray(response.message)) records = response.message;
      else if (response && Array.isArray(response.data)) records = response.data;
      else if (response && Array.isArray(response)) records = response;

      const filteredData = records.filter((record: any) => record.attendance_status !== "Absent");
      setAttendanceData(filteredData);
    } catch (error) {
      console.error("Error fetching recent activity:", error);
      setAttendanceData([]);
    }
  };

  const initializeAttendanceState = async (
    employeeId: string,
    userId: string,
    isSilent: boolean = false
  ) => {
    if (syncInProgress.current) return; // Prevent any concurrent syncs

    const keys = getStorageKeys(employeeId);
    console.log(`[Sync] Starting (Silent: ${isSilent}) for ${employeeId}.`);

    syncInProgress.current = true;
    if (!isSilent) setIsSplashLoading(true);

    try {
      // 1. PRE-SYNC: Try to load from Local Storage immediately
      const [localSessionsStr, localSessionsDate, localBreaksStr, localBreakStatus] = await Promise.all([
        AsyncStorage.getItem(keys.SESSIONS_KEY),
        AsyncStorage.getItem(keys.SESSIONS_DATE_KEY),
        AsyncStorage.getItem(keys.BREAKS_KEY),
        AsyncStorage.getItem(keys.BREAK_STATUS_KEY)
      ]);

      const isLocalFromToday = localSessionsDate === today;
      const localSessions = localSessionsStr ? JSON.parse(localSessionsStr) : [];
      const activeLocalSession = localSessions.find((s: any) => !s.checkOutTime);
      const localBreaks = localBreaksStr ? JSON.parse(localBreaksStr) : [];
      const isCurrentlyOnBreakLocal = localBreakStatus === "true";

      console.log(`[Sync] STEP 1 Local: Fresh? ${isLocalFromToday}, Active? ${!!activeLocalSession}`);

      if (isLocalFromToday && activeLocalSession) {
        console.log("[Sync] Restoration: Using local session data");
        const localCheckIn = parseAPIDateString(activeLocalSession.checkInTime);
        if (localCheckIn) {
          setIsCheckedIn(true);
          setLastCheckInTime(localCheckIn);
          setLastCheckInTimeString(formatDateToAPIString(localCheckIn));
          setAttendanceSessions([{ checkInTime: localCheckIn, checkOutTime: null }]);

          const parsedLocalBreaks = localBreaks.map((b: any) => ({
            start: parseAPIDateString(b.start) || new Date(b.start),
            end: b.end ? parseAPIDateString(b.end) || new Date(b.end) : undefined
          })).filter((b: any) => b.start && !isNaN(b.start.getTime()));
          setBreaks(parsedLocalBreaks);
          setOnBreak(isCurrentlyOnBreakLocal);

          const totalBreakMs = calculateTotalBreaksDurationMs(parsedLocalBreaks, isCurrentlyOnBreakLocal, breakSeconds, localCheckIn, new Date());
          const initialRawDuration = Date.now() - localCheckIn.getTime();
          const finalDuration = Math.max(0, initialRawDuration - totalBreakMs);
          console.log(`[Sync] Local Duration: ${finalDuration}ms`);
          if (!isNaN(finalDuration)) setLiveDuration(finalDuration);

          if (!isSilent) {
            setIsSplashLoading(false);
            setTabsContentReady(true);
          }
        }
      }

      // 2. MAIN SYNC: Fetch from Server
      console.log("[Sync] STEP 2: API Fetch...");
      const currentStatusResponse = await getCurrentDayActiveAttendance(employeeId, userId);
      await fetchRecentActivity(employeeId);

      const hasApiResponse = currentStatusResponse.status === 200 && currentStatusResponse.data?.currentCheckInTime;

      if (hasApiResponse) {
        const checkInTimeString = currentStatusResponse.data!.currentCheckInTime;
        const parsedCheckInTime = parseAPIDateString(checkInTimeString);

        if (parsedCheckInTime) {
          const now = new Date();
          const gapMs = now.getTime() - parsedCheckInTime.getTime();
          const gapHours = gapMs / (3600 * 1000);

          console.log(`[Sync] Gap Status: API=${parsedCheckInTime.toISOString()}, Now=${now.toISOString()}, Gap=${gapHours.toFixed(2)}h`);

          if (gapHours > 24) {
            console.warn("[Sync] API Session is > 24 hours old. Proceeding but logging warning.");
          }

          // SERVER DATA IS GOOD (or at least the only source we have)
          setIsCheckedIn(true);
          setLastCheckInTime(parsedCheckInTime);
          setLastCheckInTimeString(checkInTimeString);
          setAttendanceSessions([{ checkInTime: parsedCheckInTime, checkOutTime: null }]);

          const apiBreaks = currentStatusResponse.data!.todayBreaks || [];
          const parsedApiBreaks = apiBreaks.map((b) => ({
            start: createDateFromTimeString(b.start)!,
            end: b.end ? createDateFromTimeString(b.end) || undefined : undefined,
          })).filter(b => b.start !== null);
          const sortedBreaks = sortBreaksByStartTimeDesc(parsedApiBreaks);
          setBreaks(sortedBreaks);

          const activeBreak = sortedBreaks.find((b) => !b.end);
          const isCurrentlyOnBreak = !!activeBreak;
          setOnBreak(isCurrentlyOnBreak);

          if (isCurrentlyOnBreak && activeBreak) {
            const breakStart = activeBreak.start;
            if (breakStart) startBreakTimer(Math.floor((Date.now() - breakStart.getTime()) / 1000));
          } else {
            stopBreakTimer();
          }
          await AsyncStorage.setItem(keys.BREAKS_KEY, JSON.stringify(sortedBreaks));

          const totalBreakMs = calculateTotalBreaksDurationMs(sortedBreaks, isCurrentlyOnBreak, breakSeconds, parsedCheckInTime, new Date());
          const nowMs = Date.now();
          const checkInMs = parsedCheckInTime.getTime();
          const initialNetDuration = Math.max(0, (nowMs - checkInMs) - totalBreakMs);

          console.log(`[Sync] Duration Debug: NowMs=${nowMs}, CheckInMs=${checkInMs}, DiffMs=${nowMs - checkInMs}, Net=${initialNetDuration}ms`);
          setLiveDuration(initialNetDuration);
        }
      } else {
        if (isLocalFromToday && activeLocalSession) {
          console.log("[Sync] Preserving local session (API 404).");
        } else {
          await resetAllAttendanceStateAndStorage(employeeId);
          // Restore last session summary if available
          const summaryStr = await AsyncStorage.getItem(`last_session_summary_${employeeId}`);
          if (summaryStr) setLastDetailsMessage(JSON.parse(summaryStr));
        }
      }

      // After server sync, if local sessions are empty but summary exists,
      // it means an optimistic checkout was done — honour it over server data
      if (isSilent) {
        const localSessionsStr = await AsyncStorage.getItem(keys.SESSIONS_KEY);
        const localSessions = localSessionsStr ? JSON.parse(localSessionsStr) : [];
        const hasLocalActiveSession = localSessions.some((s: any) => !s.checkOutTime);
        const summaryStr = await AsyncStorage.getItem(`last_session_summary_${employeeId}`);
        if (!hasLocalActiveSession && summaryStr) {
          console.log("[Sync] Optimistic checkout detected. Restoring 'Not Working' state.");
          setIsCheckedIn(false);
          setLastCheckInTime(null);
          setLastCheckInTimeString(null);
          setLiveDuration(null);
          stopAllTimers();
          setLastDetailsMessage(JSON.parse(summaryStr));
        }
      }
    } catch (apiError) {
      console.error("[Sync] Error:", apiError);
      if (!isSilent && !isTabsContentReady) showErrorAlert("Network Issue", "Could not connect to the server.");
    } finally {
      syncInProgress.current = false;
      setIsSplashLoading(false);
      setTabsContentReady(true);
      console.log("[Sync] Finished.");
    }
  };

  const onRefresh = async () => {
    if (user?.employee_id) {
      setRefreshing(true);
      await initializeAttendanceState(user.employee_id, user.user_id, true);
      setRefreshing(false);
    }
  };



  useEffect(() => {
    const init = async () => {
      if (isAuthInitializing) return;

      if (user?.employee_id) {
        setTabsContentReady(false);
        await initializeAttendanceState(user.employee_id, user?.user_id);
      } else {
        stopAllTimers();
        setIsSplashLoading(false);
        setTabsContentReady(true);
      }
    };
    init();
    return () => stopAllTimers();
  }, [user?.employee_id, isAuthInitializing]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", async (nextAppState) => {
      if (nextAppState === "active" && user?.employee_id) {
        console.log("[AppState] Resumed. Starting silent sync...");
        await initializeAttendanceState(user.employee_id, user.user_id, true);
      }
    });
    return () => subscription.remove();
  }, [user?.employee_id]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') showErrorAlert("Location Required", "Please enable location.");
    })();
  }, []);

  const handleAutoCheckoutAtMidnight = async () => {
    if (!user?.employee_id) return;
    
    // Fallback safe keys in case they are needed for storage updates
    const keys = getStorageKeys(user.employee_id);
    
    try {
      // 1. Optimistic UI update (matching standard check-out behavior)
      const checkOutTimeNow = new Date();
      const raw = checkOutTimeNow.getTime() - lastCheckInTime!.getTime();
      const breaksMs = calculateTotalBreaksDurationMs(breaks, onBreak, breakSeconds, lastCheckInTime!, checkOutTimeNow);
      const netDuration = Math.max(0, raw - breaksMs);
      
      const summary = {
        show: true,
        lastCheckInTime: formatTimeFromAPI(lastCheckInTimeString, lastCheckInTime!),
        lastCheckOutTime: formatTimeFromAPI(formatDateToAPIString(checkOutTimeNow), checkOutTimeNow),
        totalDuration: formatDuration(netDuration)
      };

      setLastDetailsMessage(summary);
      setIsCheckedIn(false);
      setLastCheckInTime(null);
      setLastCheckInTimeString(null);
      setLastCheckOutTime(null);
      setLastCheckOutTimeString(null);
      setLiveDuration(null);
      setTodayCompletedNetDuration(null);
      setBreaks([]);
      setOnBreak(false);
      setBreakSeconds(0);
      stopAllTimers();

      await Promise.all([
        AsyncStorage.setItem(`last_session_summary_${user.employee_id}`, JSON.stringify(summary)),
        AsyncStorage.setItem(keys.SESSIONS_KEY, JSON.stringify([])),
        AsyncStorage.setItem(keys.SESSIONS_DATE_KEY, getTodayString()),
        AsyncStorage.setItem(keys.BREAK_STATUS_KEY, "false"),
        AsyncStorage.removeItem(keys.BREAK_START_TIME_KEY),
        AsyncStorage.setItem(keys.BREAKS_KEY, JSON.stringify([]))
      ]);

      // 2. Perform API request using the standard flow
      await handleAttendanceAction("2", setIsCheckOutLoading, async (locationData) => {
        try {
          const response = await setAttendance(
            user.employee_id, 
            locationData.coords.latitude, 
            locationData.coords.longitude, 
            "2", 
            "System Auto-Checkout at 11:59 PM", 
            1
          );
          if (response?.status === 0 || response?.status === 200) {
            showSuccessAlert("Automatic Check-Out", "Your session was automatically checked out at 11:59 PM.");
            await fetchRecentActivity(user.employee_id);
          }
          await safeStopLocationUpdates();
          await AsyncStorage.removeItem("pending_attendance_action");
        } catch (err) {
          console.error("API error during auto-checkout:", err);
        } finally {
          setIsCheckOutLoading(false);
        }
      });
    } catch(err) {
       console.error("Auto-Checkout error:", err);
       setIsCheckOutLoading(false);
    }
  };

  // --- Work Timer Effect: Only responsibility is to TICK correctly ---
  useEffect(() => {
    if (workTimerRef.current) clearInterval(workTimerRef.current);

    if (isCheckedIn && lastCheckInTime) {
      console.log("[Timer] Starting work timer. Check-in:", lastCheckInTime.toLocaleString());

      const updateLiveDuration = () => {
        const now = new Date();
        const rawDurationMs = now.getTime() - lastCheckInTime.getTime();

        const totalBreakMs = calculateTotalBreaksDurationMs(
          breaks,
          onBreak,
          breakSeconds,
          lastCheckInTime,
          now
        );

        const netDurationMs = Math.max(0, rawDurationMs - totalBreakMs);
        setLiveDuration(netDurationMs);

        // --- 11:59 PM Automatic Checkout Logic ---
        if (now.getHours() === 23 && now.getMinutes() >= 59) {
          if (!autoCheckoutTriggeredRef.current) {
            autoCheckoutTriggeredRef.current = true;
            console.log("[Timer] 11:59 PM reached. Triggering Auto Checkout.");
            handleAutoCheckoutAtMidnight();
          }
        }
      };

      updateLiveDuration();
      workTimerRef.current = setInterval(updateLiveDuration, 1000) as unknown as NodeJS.Timeout;
    } else {
      console.log("[Timer] Stopped (Not checked in or no time).");
      setLiveDuration(null);
    }

    return () => {
      if (workTimerRef.current) clearInterval(workTimerRef.current);
    };
  }, [isCheckedIn, lastCheckInTime?.getTime(), breaks, onBreak, breakSeconds]);


  const isMockLocation = async (
    location: Location.LocationObject
  ): Promise<boolean> => {
    try {
      if (Platform.OS === "android") {
        // @ts-ignore
        if (location.mocked === true) {
          console.warn("[Location] Mock location detected via 'mocked' flag.");
          return true;
        }
      }
      
      // Increased tolerance for emulators/slow fixes (from 3 mins to 15 mins)
      const timestampDiff = Math.abs(Date.now() - location.timestamp);
      const isSuspiciousTimestamp = timestampDiff > 900000; // 15 minutes
      
      // Accuracy check: Only fail if accuracy is exactly 0 and it's not an emulator-like environment
      // (Some emulators return 0 accuracy)
      const isSuspiciousAccuracy = location.coords.accuracy === 0 && Platform.OS !== "android";

      if (isSuspiciousTimestamp) {
        console.warn(`[Location] Suspicious timestamp: ${timestampDiff}ms diff`);
      }
      if (isSuspiciousAccuracy) {
        console.warn("[Location] Suspicious accuracy: 0");
      }

      return isSuspiciousAccuracy || (isSuspiciousTimestamp && Platform.OS !== "android");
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
      // Check if running in Expo Go
      const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
      if (isExpoGo && Platform.OS === "android") {
        showInfoAlert(
          "Expo Go Limitation",
          "Background attendance tracking is not supported in Expo Go on Android. Please use a Development Build or a signed APK to test this feature."
        );
      }

      // 1. Save data to AsyncStorage first to ensure it's available for background task
      const actionTimestamp = Date.now();
      const actionPayload = {
        emp_id: user?.employee_id,
        actionType,
        remarks,
        timestamp: actionTimestamp
      };
      const lockKey = `processed_${actionType}_${actionTimestamp}`;
      await AsyncStorage.setItem(lockKey, "processing_foreground_" + Date.now());
      await AsyncStorage.setItem("pending_attendance_action", JSON.stringify(actionPayload));

      // 2. Start Background Location Service (Foreground Service for Android)
      // This ensures that even if the app goes to background NOW, the task will run.
      await Location.startLocationUpdatesAsync(BACKGROUND_ATTENDANCE_TASK, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 5000,
        distanceInterval: 1,
        foregroundService: {
          notificationTitle: "Attendance Update",
          notificationBody: `Processing your ${actionType === "1" ? "Check-In" : "Check-Out"}...`,
          notificationColor: "#6366f1",
        },
        pausesUpdatesAutomatically: false,
      });

      // 3. Keep the foreground logic as well for better UX when app is ACTIVE
      const permissionStatus = await Location.getForegroundPermissionsAsync();

      if (!permissionStatus.granted) {
        showErrorAlert(
          "Location Access Required",
          "This action requires location access. Please enable it in your device settings."
        );
        return;
      }

      let location: Location.LocationObject | null = null;
      try {
        location = await Location.getLastKnownPositionAsync({});
      } catch (e) {
        console.log("Error getting last known position:", e);
      }

      // Check if location is older than 2 minutes
      const isOldLocation = location ? (Date.now() - location.timestamp > 120000) : true;

      if (!location || isOldLocation) {
        try {
          location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 10000, maximumAge: 60000 });
        } catch (e) {
          console.error("Error getting Balanced location:", e);
          try {
            location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest, timeInterval: 15000, maximumAge: 120000 });
          } catch (err) {
            console.error("Error getting Lowest location fallback:", err);
          }
        }
      }

      if (!location) {
        showErrorAlert(
          "Location Error",
          "Could not get your location at this time. Please try again."
        );
        return;
      }

      const isMocked = await isMockLocation(location);
      if (isMocked) {
        showErrorAlert(
          "GPS Verification Failed",
          "Unable to verify your location. Please ensure you are not using mock location apps."
        );
        return;
      }

      await successCallback(location);
    } catch (error) {
      showErrorAlert(
        "Application Error",
        "An unexpected error occurred. Please try again or contact support."
      );
      console.error(error);
    } finally {
      loadingStateSetter(false);
    }
  };


  const handleClear = async () => {
    setLastDetailsMessage({
      show: false,
      lastCheckInTime: "",
      lastCheckOutTime: "",
      totalDuration: "",
    });
    if (user?.employee_id) {
      await AsyncStorage.removeItem(`last_session_summary_${user.employee_id}`);
    }
  };

  const handleCheckInPress = () => {
    if (isCheckedIn) {
      showWarningAlert("Session Active", "You are already checked in. Please check out before starting a new session.");
      return;
    }
    handleClear();
    setCurrentActionTypeForRemarks("1");
    actionTypeRef.current = "1";
    setRemarks("");
    setShowRemarksInput(true);
  };

  const handleCheckOutPress = () => {
    if (!isCheckedIn) {
      showWarningAlert("Session Required", "You must be checked in before you can perform a check-out.");
      return;
    }
    if (onBreak) {
      showWarningAlert("Active Break", "Please end your current break session before checking out.");
      return;
    }

    const now = new Date();
    const dayOfWeek = now.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isEarly = now.getHours() < 18;

    if (isWeekend || isEarly) {
      setRemarks("");
      setCurrentActionTypeForRemarks("2");
      actionTypeRef.current = "2";
      setShowRemarksInput(true);
    } else {
      // Direct checkout after 6:00 PM on weekdays
      setRemarks("");
      setCurrentActionTypeForRemarks("2");
      actionTypeRef.current = "2";
      // We call the confirm action logic directly
      // Since setCurrentActionTypeForRemarks is async, we pass "2" explicitly to a helper if needed
      // but here we can just trigger the same logic.
      // To avoid state lag issues, we'll use a separate helper or just pass parameters.
      setTimeout(() => {
        confirmAttendanceAction();
      }, 100);
    }
  };

  const cancelRemarksInput = () => {
    setRemarks("");
    setShowRemarksInput(false);
    setCurrentActionTypeForRemarks(null);
    actionTypeRef.current = null;
  };



  const confirmAttendanceAction = async () => {
    const activeActionType = actionTypeRef.current || currentActionTypeForRemarks;
    const empId = user?.employee_id || user?.user_id;

    if (!activeActionType || !empId) {
      showErrorAlert("Service Unavailable", "Unable to process the request due to missing user details. Please try logging in again.");
      return;
    }
    const actionType = activeActionType as "1" | "2";
    const loadingSetter = actionType === "1" ? setIsCheckInLoading : setIsCheckOutLoading;

    await handleAttendanceAction(actionType, loadingSetter, async (locationData) => {
      try {
        const now = new Date();
        let remarksRequired = false;
        let remarksMessage = "";
        const nowTime = now.getTime();
        const dayOfWeek = now.getDay(); // 0 = Sun, 6 = Sat
        const isSaturday = dayOfWeek === 6;
        const isSunday = dayOfWeek === 0;
        const isMonToFri = dayOfWeek >= 1 && dayOfWeek <= 5;

        // Build today's times
        const today_09_16 = new Date(now);
        today_09_16.setHours(9, 16, 0, 0); // Grace period for 9:00 AM shift
        const today_18_00 = new Date(now);
        today_18_00.setHours(18, 0, 0, 0);
        
        // Build next day 06:00
        const nextDay = new Date(now);
        nextDay.setDate(nextDay.getDate() + 1);
        const nextDay_06_00 = new Date(nextDay);
        nextDay_06_00.setHours(6, 0, 0, 0);

        // Convert to ms
        const startLate = today_09_16.getTime(); // 9:16 AM
        const shiftEnd = today_18_00.getTime(); // 18:00 PM
        const nextShiftStart = nextDay_06_00.getTime(); // Next day 06:00 AM

        const today_6_01 = new Date(now);
        today_6_01.setHours(6, 1, 0, 0);

        const isWeekdayNormalWindow =
          isMonToFri &&
          (nowTime >= today_6_01.getTime() &&
            nowTime <= today_09_16.getTime());

        if (isSaturday || isSunday) {
          remarksRequired = true;
          remarksMessage = `Please provide a remark for weekend ${actionType === "1" ? "check-in" : "check-out"}.`;
        } else if (isMonToFri) {
          if (actionType === "1") {
            if (nowTime >= startLate && nowTime < shiftEnd) {
              remarksRequired = true;
              remarksMessage = "Please provide a remark for late check-in.";
            } else if (!isWeekdayNormalWindow && (nowTime >= shiftEnd || nowTime < nextShiftStart)) {
              remarksRequired = true;
              remarksMessage = "Please provide a remark for after-shift check-in.";
            }
          } else if (actionType === "2") {
            if (nowTime < shiftEnd) {
              remarksRequired = true;
              remarksMessage = "Please provide a remark for early check-out.";
            }
          }
        }

        if (remarksRequired && (!remarks || remarks.trim().length === 0)) {
          showWarningAlert("Remark Required", remarksMessage);
          return;
        }

        if (actionType === "1") {
          const newSessions = [...attendanceSessions, { checkInTime: now, checkOutTime: null }];
          setCheckDate(getTodayString());

          const pendingActionStr = await AsyncStorage.getItem("pending_attendance_action");
          const pendingAction = pendingActionStr ? JSON.parse(pendingActionStr) : null;
          const lockKey = pendingAction ? `processed_${actionType}_${pendingAction.timestamp}` : null;

          if (lockKey) {
            const alreadyProcessed = await AsyncStorage.getItem(lockKey);
            if (alreadyProcessed === "true") {
              console.log("[Foreground] Action already successfully processed by background task.");
              return;
            }
            // Set lock and wait a moment to ensure no background race
            const fgLock = "processing_foreground_" + Date.now();
            await AsyncStorage.setItem(lockKey, fgLock);
            
            // Give background task time to either finish or claim the lock
            await new Promise(resolve => setTimeout(resolve, 400));
            
            const verifyLock = await AsyncStorage.getItem(lockKey);
            if (verifyLock === "true") {
              console.log("[Foreground] Already processed by background task during delay.");
              return;
            }
            
            if (verifyLock !== fgLock && verifyLock?.startsWith("processing_background_")) {
               console.log("[Foreground] Background task took over lock, waiting for completion...");
               // Wait up to 3 seconds for BG to finish
               for (let i = 0; i < 6; i++) {
                 await new Promise(resolve => setTimeout(resolve, 500));
                 if (await AsyncStorage.getItem(lockKey) === "true") return;
               }
            }
          }

          const keys = getStorageKeys(empId);
          const [attendanceResponse] = await Promise.all([
            setAttendance(empId, locationData.coords.latitude, locationData.coords.longitude, "1", remarks, 1),
            AsyncStorage.setItem(keys.SESSIONS_KEY, JSON.stringify(newSessions)),
            AsyncStorage.setItem(keys.SESSIONS_DATE_KEY, getTodayString())
          ]);

          if (attendanceResponse?.status === 0 || attendanceResponse?.status === 200) {
            if (lockKey) await AsyncStorage.setItem(lockKey, "true");
            setAttendanceSessions(newSessions);
            setIsCheckedIn(true);
            setLastCheckInTime(now);
            setLastCheckInTimeString(formatDateToAPIString(now));
            setLastCheckOutTime(null);
            setLastCheckOutTimeString(null);
            setLiveDuration(Math.max(0, Date.now() - now.getTime()));
            setTodayCompletedNetDuration(null);
            showSuccessAlert("Check-In Successful", "Have a productive day!");
            await fetchRecentActivity(empId);
          } else {
            if (lockKey) await AsyncStorage.removeItem(lockKey);
            showErrorAlert("Check-In Failed", attendanceResponse?.message || "Server error occurred.");
          }
        } else {
          const checkOutTimeNow = now;
          let netDuration = 0;
          if (lastCheckInTime) {
            const raw = checkOutTimeNow.getTime() - lastCheckInTime.getTime();
            const breaksMs = calculateTotalBreaksDurationMs(breaks, onBreak, breakSeconds, lastCheckInTime, checkOutTimeNow);
            netDuration = Math.max(0, raw - breaksMs);
          }

          setLastDetailsMessage({
            show: true,
            lastCheckInTime: formatTimeFromAPI(lastCheckInTimeString, lastCheckInTime),
            lastCheckOutTime: formatTimeFromAPI(formatDateToAPIString(checkOutTimeNow), checkOutTimeNow),
            totalDuration: formatDuration(netDuration)
          });

          const pendingActionStr = await AsyncStorage.getItem("pending_attendance_action");
          const pendingAction = pendingActionStr ? JSON.parse(pendingActionStr) : null;
          const lockKey = pendingAction ? `processed_${actionType}_${pendingAction.timestamp}` : null;

          if (lockKey) {
            const alreadyProcessed = await AsyncStorage.getItem(lockKey);
            if (alreadyProcessed === "true") {
              console.log("[Foreground] Action already successfully processed by background task.");
              return;
            }
            // Set lock and wait a moment to ensure no background race
            const fgLock = "processing_foreground_" + Date.now();
            await AsyncStorage.setItem(lockKey, fgLock);
             
            // Give background task time to either finish or claim the lock
            await new Promise(resolve => setTimeout(resolve, 400));
          
            
            const verifyLock = await AsyncStorage.getItem(lockKey);
            if (verifyLock === "true") {
              console.log("[Foreground] Already processed by background task during delay.");
              return;
            }
            
            if (verifyLock !== fgLock && verifyLock?.startsWith("processing_background_")) {
               console.log("[Foreground] Background task took over lock, waiting for completion...");
               // Wait up to 3 seconds for BG to finish
               for (let i = 0; i < 6; i++) {
                 await new Promise(resolve => setTimeout(resolve, 500));
                 if (await AsyncStorage.getItem(lockKey) === "true") return;
               }
            }
          }

          const [checkOutResponse] = await Promise.all([
            setAttendance(empId, locationData.coords.latitude, locationData.coords.longitude, "2", remarks, 1),
          ]);

          if (checkOutResponse?.status === 0 || checkOutResponse?.status === 200) {
            if (lockKey) await AsyncStorage.setItem(lockKey, "true");
            
            // Session Summary Update - Only on Success
            setLastDetailsMessage({
              show: true,
              lastCheckInTime: formatTimeFromAPI(lastCheckInTimeString, lastCheckInTime),
              lastCheckOutTime: formatTimeFromAPI(formatDateToAPIString(checkOutTimeNow), checkOutTimeNow),
              totalDuration: formatDuration(netDuration)
            });

            const summary = {
              show: true,
              lastCheckInTime: formatTimeFromAPI(lastCheckInTimeString, lastCheckInTime),
              lastCheckOutTime: formatTimeFromAPI(formatDateToAPIString(checkOutTimeNow), checkOutTimeNow),
              totalDuration: formatDuration(netDuration)
            };
            
            await AsyncStorage.setItem(`last_session_summary_${empId}`, JSON.stringify(summary));

            setIsCheckedIn(false);
            setLastCheckInTime(null);
            setLastCheckInTimeString(null);
            setLastCheckOutTime(null);
            setLastCheckOutTimeString(null);
            setLiveDuration(null);
            setTodayCompletedNetDuration(null);
            setBreaks([]);
            setOnBreak(false);
            setBreakSeconds(0);
            const keys = getStorageKeys(empId);
            await Promise.all([
              AsyncStorage.setItem(keys.SESSIONS_KEY, JSON.stringify([])),
              AsyncStorage.setItem(keys.SESSIONS_DATE_KEY, getTodayString()),
              AsyncStorage.setItem(keys.BREAK_STATUS_KEY, "false"),
              AsyncStorage.removeItem(keys.BREAK_START_TIME_KEY),
              AsyncStorage.setItem(keys.BREAKS_KEY, JSON.stringify([]))
            ]);

            showSuccessAlert("Check-Out Successful", "Great work today!");
            await fetchRecentActivity(empId);
          } else {
             if (lockKey) await AsyncStorage.removeItem(lockKey);
             showErrorAlert("Check-Out Failed", checkOutResponse?.message || "Server error occurred.");
          }
        }

        // Successfully processed in foreground, stop background updates
        await safeStopLocationUpdates();
        await AsyncStorage.removeItem("pending_attendance_action");

      } catch (err) {
        console.error("Foreground attendance error:", err);
        showErrorAlert("System Error", "An error occurred during attendance registration. Our background service will continue trying.");
      } finally {
        setRemarks("");
        setShowRemarksInput(false);
        setCurrentActionTypeForRemarks(null);
        loadingSetter(false);
      }
    });
  };



  const handleStartBreak = async () => {
    if (!isCheckedIn) { showWarningAlert("Session Required", "You must be checked in to start a break."); return; }
    if (onBreak) { showWarningAlert("Active Break", "You are already on a break."); return; }

    await handleAttendanceAction("3", setIsBreakLoading, async (locationData) => {
      const now = new Date();
      
      const pendingActionStr = await AsyncStorage.getItem("pending_attendance_action");
      const pendingAction = pendingActionStr ? JSON.parse(pendingActionStr) : null;
      const lockKey = pendingAction ? `processed_3_${pendingAction.timestamp}` : null;

      if (lockKey) {
        const alreadyProcessed = await AsyncStorage.getItem(lockKey);
        if (alreadyProcessed === "true") {
          console.log("[Foreground] Action already successfully processed by background task.");
          return;
        }
        await AsyncStorage.setItem(lockKey, "processing_foreground_" + Date.now());
      }

      const newBreaks = sortBreaksByStartTimeDesc([...breaks, { start: now }]);
      const [apiResponse] = await Promise.all([
        setAttendance(user?.employee_id || "", locationData.coords.latitude, locationData.coords.longitude, "3", "", 1),
        AsyncStorage.setItem(BREAK_STATUS_KEY, "true"),
        AsyncStorage.setItem(BREAK_START_TIME_KEY, now.toISOString()),
        AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(newBreaks))
      ]);
      
      if (apiResponse?.status === 0 || apiResponse?.status === 200) {
        if (lockKey) await AsyncStorage.setItem(lockKey, "true");
        setOnBreak(true);
        setBreaks(newBreaks);
        startBreakTimer(0);
        showInfoAlert("Break Started", "Enjoy your break!");
      }
    });
  };

  const handleStopBreak = async () => {
    if (!onBreak) { showWarningAlert("No Active Break", "You do not have an active break session."); return; }
    await handleAttendanceAction("4", setIsBreakLoading, async (locationData) => {
      const now = new Date();
      
      const pendingActionStr = await AsyncStorage.getItem("pending_attendance_action");
      const pendingAction = pendingActionStr ? JSON.parse(pendingActionStr) : null;
      const lockKey = pendingAction ? `processed_4_${pendingAction.timestamp}` : null;

      if (lockKey) {
        const alreadyProcessed = await AsyncStorage.getItem(lockKey);
        if (alreadyProcessed === "true") {
          console.log("[Foreground] Action already successfully processed by background task.");
          return;
        }
        await AsyncStorage.setItem(lockKey, "processing_foreground_" + Date.now());
      }

      const updatedBreaks = breaks.map((b: { start: Date; end?: Date }) => !b.end ? { ...b, end: now } : b);
      const sorted = sortBreaksByStartTimeDesc(updatedBreaks);

      const [apiResponse] = await Promise.all([
        setAttendance(user?.employee_id || "", locationData.coords.latitude, locationData.coords.longitude, "4", "", 1),
        AsyncStorage.setItem(BREAK_STATUS_KEY, "false"),
        AsyncStorage.removeItem(BREAK_START_TIME_KEY),
        AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(sorted))
      ]);

      if (apiResponse?.status === 0 || apiResponse?.status === 200) {
        if (lockKey) await AsyncStorage.setItem(lockKey, "true");
        setOnBreak(false);
        setBreaks(sorted);
        stopBreakTimer();
        showSuccessAlert("Break Ended", "Welcome back!");
      }
    });
  };

  return (
    <>
      {isFocused && <StatusBar style="dark" />}
      <BirthdayAlert
        visible={showBirthday}
        onClose={() => setShowBirthday(false)}
        name={user?.user_full_name || "Colleague"}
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
        <HomeHeader
          user={user}
          colors={colors}
          setShowHolidayModal={() => setShowHolidayModal(true)}
          setShowNotification={() => setShowNotification(true)}
          formattedDate={getCurrentDate()}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
        >
          <ScrollView
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[colors.primary]} // Hex/Color from theme
                tintColor={colors.primary} // For iOS
              />
            }
          >
          <View style={[
            styles.mainCard,
            colors.card === "#1E293B" ? { borderWidth: 1, borderColor: colors.border } : {}
          ]}>
            <LinearGradient
              colors={[colors.card, colors.card]}
              style={styles.cardGradient}
            >
              <AttendanceStatus
                isCheckedIn={isCheckedIn}
                onBreak={onBreak}
                colors={colors}
              />

              <TimeTrackingSummary
                isCheckedIn={isCheckedIn}
                onBreak={onBreak}
                lastCheckInTimeString={lastCheckInTimeString}
                lastCheckInTime={lastCheckInTime}
                lastCheckOutTimeString={lastCheckOutTimeString}
                lastCheckOutTime={lastCheckOutTime}
                todayCompletedNetDuration={todayCompletedNetDuration}
                liveDuration={liveDuration}
                colors={colors}
              />

              <LastSessionReport
                lastDetailsMessage={lastDetailsMessage}
                colors={colors}
              />

              {isCheckedIn && (
                <BreakTracker
                  breaks={breaks}
                  onBreak={onBreak}
                  breakSeconds={breakSeconds}
                  colors={colors}
                />
              )}

              <AttendanceActions
                isCheckedIn={isCheckedIn}
                onBreak={onBreak}
                isCheckInLoading={isCheckInLoading}
                isCheckOutLoading={isCheckOutLoading}
                isBreakLoading={isBreakLoading}
                showRemarksInput={showRemarksInput}
                remarks={remarks}
                setRemarks={setRemarks}
                handleCheckInPress={handleCheckInPress}
                handleCheckOutPress={handleCheckOutPress}
                handleStartBreak={handleStartBreak}
                handleStopBreak={handleStopBreak}
                cancelRemarksInput={cancelRemarksInput}
                confirmAttendanceAction={confirmAttendanceAction}
                handleClear={handleClear}
                lastDetailsMessageShow={lastDetailsMessage.show}
                currentActionTypeForRemarks={currentActionTypeForRemarks || "1"}
                colors={colors}
              />
            </LinearGradient>
          </View>

          <View style={styles.statsContainer}>
            <AttendanceStats refreshing={refreshing} />
          </View>

          <RecentActivitySection
            attendanceData={attendanceData}
            showAllRecentActivity={showAllRecentActivity}
            setShowAllRecentActivity={setShowAllRecentActivity}
            colors={colors}
          />

          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      <CustomAlert
        visible={customAlertVisible}
        type={customAlertType}
        title={customAlertTitle}
        message={customAlertMessage}
        onClose={closeCustomAlert}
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
  },
  scrollView: {
    flex: 1,
    marginTop: 5,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  blurContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    justifyContent: "center",
    alignItems: "center",
  },
  loaderOverlay: {
    padding: 30,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    width: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 12,
    borderWidth: 1,
  },
  loaderText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  mainCard: {
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 20,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  cardGradient: {
    padding: 24,
    borderRadius: 20,
  },
  statsContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
  }
});
