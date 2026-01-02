
import { Coffee } from "lucide-react-native";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface AttendanceStatusProps {
    isCheckedIn: boolean;
    onBreak: boolean;
    colors: any;
}

const AttendanceStatus: React.FC<AttendanceStatusProps> = ({
    isCheckedIn,
    onBreak,
    colors,
}) => {
    return (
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
    );
};

const styles = StyleSheet.create({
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
});

export default AttendanceStatus;
