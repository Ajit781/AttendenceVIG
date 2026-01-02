
export interface AttendanceRecord {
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

export interface AttendanceSession {
    checkInTime: Date;
    checkOutTime: Date | null;
}

export interface SimpleCheckInAPIResponseData {
    current_checkin_time: string | null;
    break_lists: Array<{
        break_start_time: string;
        break_end_time: string | null;
    }>;
}

export interface GetCheckInTimeRawResponse {
    data: SimpleCheckInAPIResponseData | null;
    message: string;
    status: number;
    version: string;
}

export interface CurrentDayStatusAPIResponse {
    status: number;
    message?: string;
    data?: {
        currentCheckInTime: string | null;
        todayBreaks: Array<{ start: string; end: string | null }>;
    };
}
