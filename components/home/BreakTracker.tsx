
import { Coffee } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import {
    calculateTotalBreaksDurationMs,
    formatDuration,
    formatTimeFromAPI,
} from "./utils";

interface BreakTrackerProps {
    breaks: Array<{ start: Date; end?: Date }>;
    onBreak: boolean;
    breakSeconds: number;
    colors: any;
}

const BreakTracker: React.FC<BreakTrackerProps> = ({
    breaks,
    onBreak,
    breakSeconds,
    colors,
}) => {
    return (
        <View style={[styles.breaksSection, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.breaksSectionHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Coffee size={18} color={colors.primaryLight} />
                    <Text
                        style={[
                            styles.breaksTitle,
                            {
                                textAlign: "left",
                                color: colors.text,
                                marginLeft: 8,
                            },
                        ]}
                    >
                        Break Summary
                    </Text>
                </View>
            </View>
            {breaks.length > 0 ? (
                <View style={styles.breaksContent}>
                    <Text style={[styles.breaksTotal, { color: colors.primaryLight }]}>
                        Total Break Time:{" "}
                        {(() => {
                            return formatDuration(
                                calculateTotalBreaksDurationMs(breaks, onBreak, breakSeconds)
                            );
                        })()}
                    </Text>
                    <ScrollView
                        style={styles.breaksScrollArea}
                        showsVerticalScrollIndicator={true}
                        nestedScrollEnabled={true}
                    >
                        {breaks.map((brk, index) => {
                            const isActiveBreak = onBreak && !brk.end;
                            let duration = "--:--";
                            if (isActiveBreak) {
                                duration = formatDuration(breakSeconds * 1000);
                            } else if (brk.end) {
                                duration = formatDuration(
                                    brk.end.getTime() - brk.start.getTime()
                                );
                            }
                            return (
                                <View
                                    key={brk.start.getTime() + (brk.end?.getTime() || index)}
                                    style={styles.breakItem}
                                >
                                    <View
                                        style={[styles.breakDot, { backgroundColor: colors.primaryLight }]}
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
                                                { color: colors.primaryLight },
                                            ]}
                                        >
                                            {" "}
                                            ({duration})
                                        </Text>
                                    </Text>
                                </View>
                            );
                        })}
                    </ScrollView>
                </View>
            ) : (
                <View
                    style={[
                        styles.noBreaksContainer,
                        { backgroundColor: colors.background, borderColor: colors.border },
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
    );
};

const styles = StyleSheet.create({
    breaksSection: {
        borderRadius: 16,
        padding: 16,
        marginTop: 16,
        marginBottom: 8,
        borderWidth: 1,
    },
    breaksSectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 12,
        justifyContent: "space-between",
    },
    breaksTitle: {
        fontSize: 16,
        fontWeight: "700",
    },
    breaksContent: {
        marginLeft: 4,
    },
    breaksScrollArea: {
        maxHeight: 72, // Fits 3 items (24px each) exactly
    },
    breaksTotal: {
        fontSize: 14,
        fontWeight: "600",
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
        marginRight: 10,
    },
    breakText: {
        fontSize: 13,
        fontWeight: "500",
    },
    breakDuration: {
        fontWeight: "600",
    },
    noBreaksContainer: {
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        alignItems: "center",
        borderWidth: 1,
        borderStyle: 'dashed',
    },
    noBreaksText: {
        fontSize: 13,
        fontWeight: "500",
    },
});

export default BreakTracker;
