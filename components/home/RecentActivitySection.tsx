
import AttendanceCard from "@/components/attendance-card"; // Preserving original import
import { Activity, Calendar } from "lucide-react-native";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AttendanceRecord } from "./types";
import { formatDisplayDate, formatDisplayTime } from "./utils";

interface RecentActivitySectionProps {
    attendanceData: AttendanceRecord[];
    showAllRecentActivity: boolean;
    setShowAllRecentActivity: React.Dispatch<React.SetStateAction<boolean>>;
    colors: any;
}

const RecentActivitySection: React.FC<RecentActivitySectionProps> = ({
    attendanceData,
    showAllRecentActivity,
    setShowAllRecentActivity,
    colors,
}) => {
    const displayedActivityData = showAllRecentActivity
        ? attendanceData
        : attendanceData.slice(0, 6);

    const showShowMoreButton =
        attendanceData.length > 6 && !showAllRecentActivity;
    const showShowLessButton =
        attendanceData.length > 6 && showAllRecentActivity;

    return (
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
                                record.duration === "Invalid time" ? "--:--" : record.duration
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
    );
};

const styles = StyleSheet.create({
    activitySection: {
        marginHorizontal: 20,
        marginBottom: 20,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 16,
        paddingHorizontal: 4,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "700",
        marginLeft: 10,
    },
    activityList: {
        gap: 16,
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
    emptyState: {
        borderRadius: 16,
        padding: 32,
        alignItems: "center",
        justifyContent: "center",
        borderStyle: "dashed",
        borderWidth: 2,
        borderColor: "#e2e8f0",
    },
    emptyStateTitle: {
        fontSize: 18,
        fontWeight: "700",
        marginTop: 16,
        marginBottom: 8,
    },
    emptyStateText: {
        textAlign: "center",
        fontSize: 15,
        lineHeight: 22,
        maxWidth: 250,
    },
});

export default RecentActivitySection;
