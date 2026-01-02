
import { Clock, LogIn, LogOut } from "lucide-react-native";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatDuration, formatTimeFromAPI } from "./utils";

interface TimeTrackingSummaryProps {
    lastCheckInTimeString: string | null;
    lastCheckInTime: Date | null;
    lastCheckOutTimeString: string | null;
    lastCheckOutTime: Date | null;
    liveDuration: number | null;
    todayCompletedNetDuration: number | null;
    onBreak: boolean;
    isCheckedIn: boolean;
    colors: any;
}

const TimeTrackingSummary: React.FC<TimeTrackingSummaryProps> = ({
    lastCheckInTimeString,
    lastCheckInTime,
    lastCheckOutTimeString,
    lastCheckOutTime,
    liveDuration,
    todayCompletedNetDuration,
    onBreak,
    isCheckedIn,
    colors,
}) => {
    return (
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
                        style={[styles.consolidatedTimeLabel, { color: colors.text }]}
                    >
                        Check In
                    </Text>
                </View>
                <Text
                    style={[styles.consolidatedTimeValue, { color: colors.text }]}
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
                        style={[styles.consolidatedTimeLabel, { color: colors.text }]}
                    >
                        Check Out
                    </Text>
                </View>
                <Text
                    style={[styles.consolidatedTimeValue, { color: colors.text }]}
                >
                    {formatTimeFromAPI(lastCheckOutTimeString, lastCheckOutTime)}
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
                        style={[styles.consolidatedTimeLabel, { color: colors.text }]}
                    >
                        Total Duration
                    </Text>
                </View>
                {/* Ensure all rendered strings are within a <Text> component */}
                <Text
                    style={[styles.consolidatedTimeValue, { color: colors.text }]}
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
    );
};

const styles = StyleSheet.create({
    consolidatedTimeBox: {
        borderRadius: 16,
        paddingVertical: 15,
        paddingHorizontal: 20,
        marginBottom: 24,
        borderWidth: 1,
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
    },
    consolidatedTimeValue: {
        fontSize: 16,
        fontWeight: "700",
    },
});

export default TimeTrackingSummary;
