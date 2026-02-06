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
  getCurrentDate,
  getStorageKeys,
  getTodayString,
  parseAPIDateString,
  sortBreaksByStartTimeDesc
} from "@/components/home/utils";
import { useTabsLoading } from "@/context/TabsLoadingContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useIsFocused } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import React, { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Platform,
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
      // Map the simple API response to our internal structure
      result.status = 200;
      result.message = "Active session found";
      result.data = {
        currentCheckInTime:
          rawResponse.data.current_checkin_time === ""
            ? null
            : rawResponse.data.current_checkin_time,
        todayBreaks: Array.isArray(rawResponse.data.break_lists)
          ? rawResponse.data.break_lists.map((brk) => ({
            start: brk.break_start_time,
            end: brk.break_end_time,
          }))
          : [],
      };
    }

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

  const resetAllAttendanceState = async () => {
    setIsCheckedIn(false);
    setLastCheckInTime(null);
    setLastCheckInTimeString(null);
    setLastCheckOutTime(null);
    setLastCheckOutTimeString(null);
    setAttendanceSessions([]);
    setOnBreak(false);
    setBreaks([]);
    setLiveDuration(null);
    setTodayCompletedNetDuration(null);
    setLastDetailsMessage({
      show: false,
      lastCheckInTime: "",
      lastCheckOutTime: "",
      totalDuration: "",
    });
  };

  // --- Initialization & Data Fetching ---

  const fetchRecentActivity = async (employeeId: string) => {
    try {
      const response = await getEmpAttendanceDetailsByEmpID(employeeId);

      let records: any[] = [];

      if (response && Array.isArray(response.message)) {
        records = response.message;
      } else if (response && Array.isArray(response.data)) {
        records = response.data;
      } else if (response && Array.isArray(response)) {
        records = response;
      }

      const filteredData = records.filter(
        (record: any) => record.attendance_status !== "Absent"
      );
      setAttendanceData(filteredData);

    } catch (error) {
      console.error("Error fetching recent activity:", error);
      setAttendanceData([]);
    }
  };

  const initializeAttendanceState = async (
    employeeId: string,
    userId: string
  ) => {
    console.log(
      "[initializeAttendanceState] Starting initialization for:",
      employeeId
    );
    setIsSplashLoading(true);

    try {
      const currentStatusResponse = await getCurrentDayActiveAttendance(
        employeeId,
        userId
      );

      await fetchRecentActivity(employeeId);

      if (
        currentStatusResponse.status === 200 &&
        currentStatusResponse.data?.currentCheckInTime
      ) {
        // ACTIVE CHECK-IN FOUND
        console.log(
          "[initializeAttendanceState] Active check-in found:",
          currentStatusResponse.data.currentCheckInTime
        );

        const checkInTimeString = currentStatusResponse.data.currentCheckInTime;
        const parsedCheckInTime = parseAPIDateString(checkInTimeString);

        const apiBreaks = currentStatusResponse.data.todayBreaks || [];
        const parsedApiBreaks = apiBreaks.map((b) => ({
          start: createDateFromTimeString(b.start)!,
          end: b.end ? createDateFromTimeString(b.end) || undefined : undefined,
        })).filter(b => b.start !== null);

        const sortedBreaks = sortBreaksByStartTimeDesc(parsedApiBreaks);
        const activeBreak = sortedBreaks.find((b) => !b.end);
        const isCurrentlyOnBreak = !!activeBreak;

        let initialBreakSecondsForCalculation = 0;
        let parsedCurrentBreakStartTime: Date | null = null;

        if (isCurrentlyOnBreak && activeBreak) {
          parsedCurrentBreakStartTime = activeBreak.start;
          if (parsedCurrentBreakStartTime) {
            const now = new Date();
            initialBreakSecondsForCalculation = Math.floor(
              (now.getTime() - parsedCurrentBreakStartTime.getTime()) / 1000
            );
          }
        }

        // Set State
        setIsCheckedIn(true);
        setLastCheckInTime(parsedCheckInTime);
        setLastCheckInTimeString(checkInTimeString);
        setLastCheckOutTime(null);
        setLastCheckOutTimeString(null);
        setAttendanceSessions([{ checkInTime: parsedCheckInTime!, checkOutTime: null }]);
        setOnBreak(isCurrentlyOnBreak);
        setBreaks(sortedBreaks);

        if (parsedCheckInTime) {
          const initialTotalBreakMs = calculateTotalBreaksDurationMs(
            sortedBreaks,
            isCurrentlyOnBreak,
            initialBreakSecondsForCalculation,
            parsedCheckInTime,
            new Date()
          );
          const initialRawDuration = Date.now() - parsedCheckInTime.getTime();
          const initialNetDuration = Math.max(0, initialRawDuration - initialTotalBreakMs);
          setLiveDuration(initialNetDuration);
        } else {
          setLiveDuration(null);
        }

        if (isCurrentlyOnBreak && parsedCurrentBreakStartTime) {
          startBreakTimer(initialBreakSecondsForCalculation);
          await AsyncStorage.setItem(BREAK_STATUS_KEY, "true");
          await AsyncStorage.setItem(BREAK_START_TIME_KEY, parsedCurrentBreakStartTime.toISOString());
        } else {
          stopBreakTimer();
          await AsyncStorage.setItem(BREAK_STATUS_KEY, "false");
          await AsyncStorage.removeItem(BREAK_START_TIME_KEY);
        }
        await AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(sortedBreaks));

        setTodayCompletedNetDuration(null);

      } else {
        // NO ACTIVE CHECK-IN
        console.log("[initializeAttendanceState] No active check-in.");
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

        console.log("[initializeAttendanceState] No active session; keeping times null.");

        // Clear Async Storage
        await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify([]));
        await AsyncStorage.setItem(SESSIONS_DATE_KEY, today);
        await AsyncStorage.setItem(BREAK_STATUS_KEY, "false");
        await AsyncStorage.removeItem(BREAK_START_TIME_KEY);
        await AsyncStorage.setItem(BREAKS_KEY, JSON.stringify([]));
      }

    } catch (apiError) {
      console.error("[initializeAttendanceState] Error:", apiError);
      showErrorAlert("Network Issue", "Could not connect to the server. Please check your internet connection.");
      setIsCheckedIn(false);
      stopAllTimers();
    } finally {
      setIsSplashLoading(false);
      // Wait for 3 seconds to ensure the loading box is visible (premium feel)
      await new Promise(resolve => setTimeout(resolve, 3000));
      setTabsContentReady(true);
    }
  };

  useEffect(() => {
    const init = async () => {
      setTabsContentReady(false);
      if (user?.employee_id) {
        await initializeAttendanceState(user.employee_id, user?.user_id);
      } else {
        stopAllTimers();
        resetAllAttendanceState();
        setIsSplashLoading(false);
        await new Promise(resolve => setTimeout(resolve, 3000));
        setTabsContentReady(true);
      }
    };
    init();
    return () => stopAllTimers();
  }, [user?.employee_id]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showErrorAlert("Location Access Required", "Please enable location services to use attendance features.");
      }
    })();
  }, []);

  // Work Timer Effect
  useEffect(() => {
    if (workTimerRef.current) {
      clearInterval(workTimerRef.current);
      workTimerRef.current = null;
    }

    if (isCheckedIn && lastCheckInTime) {
      const checkInMs = lastCheckInTime.getTime();
      const updateLiveDuration = () => {
        const currentMs = Date.now();
        let activeRawDuration = currentMs - checkInMs;
        const currentTotalBreakMs = calculateTotalBreaksDurationMs(
          breaks,
          onBreak,
          breakSeconds,
          lastCheckInTime,
          new Date()
        );
        let netActiveDuration = Math.max(0, activeRawDuration - currentTotalBreakMs);
        setLiveDuration(netActiveDuration);
      };
      updateLiveDuration();
      workTimerRef.current = setInterval(updateLiveDuration, 1000) as unknown as NodeJS.Timeout;
    } else {
      setLiveDuration(null);
    }

    return () => {
      if (workTimerRef.current) clearInterval(workTimerRef.current);
    };
  }, [isCheckedIn, lastCheckInTime, breaks, onBreak, breakSeconds]);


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
        Math.abs(Date.now() - location.timestamp) > 60000;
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
          "Location Access Required",
          "This action requires location access. Please enable it in your device settings."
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


  const handleClear = () => {
    setLastDetailsMessage({
      show: false,
      lastCheckInTime: "",
      lastCheckOutTime: "",
      totalDuration: "",
    });
  };

  const handleCheckInPress = () => {
    if (isCheckedIn) {
      showWarningAlert("Session Active", "You are already checked in. Please check out before starting a new session.");
      return;
    }
    handleClear();
    setCurrentActionTypeForRemarks("1");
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
    setRemarks("");
    setCurrentActionTypeForRemarks("2");
    setShowRemarksInput(true);
  };

  const cancelRemarksInput = () => {
    setRemarks("");
    setShowRemarksInput(false);
    setCurrentActionTypeForRemarks(null);
  };

  const formatDateToAPIString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    return `${year} -${month} -${day} ${hours}:${minutes}:${seconds} `;
  };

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
          .padStart(2, "0")
          } ${ampm} `;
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
      .padStart(2, "0")
      }:${s.toString().padStart(2, "0")} `;
  };

  const confirmAttendanceAction = async () => {
    if (!currentActionTypeForRemarks || !user?.employee_id) {
      showErrorAlert("Service Unavailable", "Unable to process the request due to missing user details. Please try logging in again.");
      return;
    }
    const actionType = currentActionTypeForRemarks as "1" | "2";
    const loadingSetter = actionType === "1" ? setIsCheckInLoading : setIsCheckOutLoading;

    await handleAttendanceAction(actionType, loadingSetter, async (locationData) => {
      const now = new Date();

      let remarksRequired = false;
      let remarksMessage = "";

      const nowTime = now.getTime();


      const dayOfWeek = now.getDay(); // 0 = Sun, 6 = Sat


      const isSaturday = dayOfWeek === 6;


      const isSunday = dayOfWeek === 0;


      const isMonToFri = dayOfWeek >= 1 && dayOfWeek <= 5;


      // Build today's times
      const today_10_16 = new Date(now);
      today_10_16.setHours(10, 16, 0, 0);


      const today_19_00 = new Date(now);
      today_19_00.setHours(19, 0, 0, 0);


      // Build next day 06:00
      const nextDay = new Date(now);
      nextDay.setDate(nextDay.getDate() + 1);


      const nextDay_06_00 = new Date(nextDay);
      nextDay_06_00.setHours(6, 0, 0, 0);


      // Next day weekday check
      const nextDayOfWeek = nextDay.getDay();


      const nextDayIsMonToFri = nextDayOfWeek >= 1 && nextDayOfWeek <= 5;


      // Convert to ms
      const startLate = today_10_16.getTime(); // 10:16 AM


      const shiftEnd = today_19_00.getTime(); // 19:00 PM


      const nextShiftStart = nextDay_06_00.getTime(); // Next day 06:00 AM


      const today_10_15 = new Date(now);
      today_10_15.setHours(10, 16, 0, 0);

      const today_6_01 = new Date(now);
      today_6_01.setHours(6, 1, 0, 0);

      const isWeekdayNormalWindow =
        isMonToFri &&
        (nowTime >= today_6_01.getTime() &&
          nowTime <= today_10_15.getTime());

      if (isSaturday || isSunday) {
        remarksRequired = true;
        remarksMessage = `Please provide a remark for weekend ${actionType === "1" ? "check-in" : "check-out"}.`;
      } else if (isMonToFri) {
        if (actionType === "1") {
          if (nowTime >= startLate && nowTime < shiftEnd) {
            remarksRequired = true;
            remarksMessage = "Please provide a remark for late check-in.";
            console.log("Late check-in detected (Mon–Fri, 10:16–19:00).");
          }
          else if (!isWeekdayNormalWindow) {
            if (
              (nowTime >= shiftEnd || nowTime < nextShiftStart)
            ) {
              remarksRequired = true;
              remarksMessage =
                "Please provide a remark for after-shift check-in.";
              console.log(
                "After-shift check-in detected (19:00–06:00, Mon–Fri only)."
              );
            }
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

        await Promise.all([
          setAttendance(user?.employee_id || "", locationData.coords.latitude, locationData.coords.longitude, "1", remarks, 1),
          AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(newSessions)),
          AsyncStorage.setItem(SESSIONS_DATE_KEY, getTodayString())
        ]);

        setAttendanceSessions(newSessions);
        setIsCheckedIn(true);
        setLastCheckInTime(now);
        setLastCheckInTimeString(formatDateToAPIString(now));
        setLastCheckOutTime(null);
        setLastCheckOutTimeString(null);
        setLiveDuration(Math.max(0, Date.now() - now.getTime()));
        setTodayCompletedNetDuration(null);
        showSuccessAlert("Check-In Successful", "Have a productive day!");
        await fetchRecentActivity(user.employee_id);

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

        await Promise.all([
          setAttendance(user?.employee_id || "", locationData.coords.latitude, locationData.coords.longitude, "2", remarks, 1),
        ]);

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
        await Promise.all([
          AsyncStorage.setItem(BREAK_STATUS_KEY, "false"),
          AsyncStorage.removeItem(BREAK_START_TIME_KEY),
          AsyncStorage.setItem(BREAKS_KEY, JSON.stringify([]))
        ]);

        showSuccessAlert("Check-Out Successful", "Great work today!");
        await fetchRecentActivity(user.employee_id);
      }

      setRemarks("");
      setShowRemarksInput(false);
      setCurrentActionTypeForRemarks(null);
    });
  };



  const handleStartBreak = async () => {
    if (!isCheckedIn) { showWarningAlert("Session Required", "You must be checked in to start a break."); return; }
    if (onBreak) { showWarningAlert("Active Break", "You are already on a break."); return; }

    await handleAttendanceAction("3", setIsBreakLoading, async (locationData) => {
      const now = new Date();
      const newBreaks = sortBreaksByStartTimeDesc([...breaks, { start: now }]);
      await Promise.all([
        setAttendance(user?.employee_id || "", locationData.coords.latitude, locationData.coords.longitude, "3", "", 1),
        AsyncStorage.setItem(BREAK_STATUS_KEY, "true"),
        AsyncStorage.setItem(BREAK_START_TIME_KEY, now.toISOString()),
        AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(newBreaks))
      ]);
      setOnBreak(true);
      setBreaks(newBreaks);
      startBreakTimer(0);
      showInfoAlert("Break Started", "Enjoy your break!");
    });
  };

  const handleStopBreak = async () => {
    if (!onBreak) { showWarningAlert("No Active Break", "You do not have an active break session."); return; }
    await handleAttendanceAction("4", setIsBreakLoading, async (locationData) => {
      const now = new Date();
      const updatedBreaks = breaks.map((b: { start: Date; end?: Date }) => !b.end ? { ...b, end: now } : b);
      const sorted = sortBreaksByStartTimeDesc(updatedBreaks);

      await Promise.all([
        setAttendance(user?.employee_id || "", locationData.coords.latitude, locationData.coords.longitude, "4", "", 1),
        AsyncStorage.setItem(BREAK_STATUS_KEY, "false"),
        AsyncStorage.removeItem(BREAK_START_TIME_KEY),
        AsyncStorage.setItem(BREAKS_KEY, JSON.stringify(sorted))
      ]);

      setOnBreak(false);
      setBreaks(sorted);
      stopBreakTimer();
      showSuccessAlert("Break Ended", "Welcome back!");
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

        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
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
            <AttendanceStats />
          </View>

          <RecentActivitySection
            attendanceData={attendanceData}
            showAllRecentActivity={showAllRecentActivity}
            setShowAllRecentActivity={setShowAllRecentActivity}
            colors={colors}
          />

        </ScrollView>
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

