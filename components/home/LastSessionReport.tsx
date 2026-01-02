
import { Clock, LogIn, LogOut } from "lucide-react-native";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface LastSessionReportProps {
    lastDetailsMessage: {
        show: boolean;
        lastCheckInTime: string;
        lastCheckOutTime: string;
        totalDuration: string;
    };
    colors: any;
}

const LastSessionReport: React.FC<LastSessionReportProps> = ({
    lastDetailsMessage,
    colors,
}) => {
    if (!lastDetailsMessage.show) return null;

    return (
        <View
            style={[
                styles.consolidatedTimeBox,
                {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderWidth: 2,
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
    );
};

const styles = StyleSheet.create({
    consolidatedTimeBox: {
        borderRadius: 14,
        shadowColor: "#000",
        shadowOpacity: 0.13,
        shadowOffset: { width: 0, height: 3 },
        shadowRadius: 7,
        marginVertical: 16,
        padding: 20,
        elevation: 3,
    },
    consolidatedTimeRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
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
    },
    consolidatedTimeValue: {
        fontSize: 16,
    },
});

export default LastSessionReport;
