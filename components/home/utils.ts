
export const getTodayString = () => {
    const now = new Date();
    return now.toISOString().split("T")[0];
};

export const getStorageKeys = (employeeId: string) => {
    return {
        SESSIONS_KEY: `attendance_sessions_${employeeId}`,
        SESSIONS_DATE_KEY: `attendance_sessions_date_${employeeId}`,
        BREAK_STATUS_KEY: `break_status_${employeeId}`,
        BREAK_START_TIME_KEY: `break_start_time_${employeeId}`,
        BREAKS_KEY: `attendance_breaks_${employeeId}`,
    };
};

export const createDateFromTimeString = (timeString: string | null): Date | null => {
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

export const parseAPIDateString = (dateString: string | null): Date | null => {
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

export const formatDateToAPIString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

export const formatTimeFromAPI = (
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

export const formatDuration = (ms: number) => {
    if (ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, "0")}:${m
        .toString()
        .padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
};

export const sortBreaksByStartTimeDesc = (
    breaksArray: { start: Date; end?: Date }[]
) => {
    return [...breaksArray].sort(
        (a, b) => b.start.getTime() - a.start.getTime()
    );
};

export const calculateTotalBreaksDurationMs = (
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

export const getCurrentDate = () => {
    const options: Intl.DateTimeFormatOptions = {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    };
    return new Date().toLocaleDateString(undefined, options);
};

export const formatDisplayDate = (dateString: string) => {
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

export const formatDisplayTime = (timeString: string) => {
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
