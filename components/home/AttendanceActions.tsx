
import { LinearGradient } from "expo-linear-gradient";
import { Coffee, LogIn, LogOut, Trash2 } from "lucide-react-native";
import React from "react";
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

interface AttendanceActionsProps {
    showRemarksInput: boolean;
    currentActionTypeForRemarks: string;
    remarks: string;
    setRemarks: (text: string) => void;
    cancelRemarksInput: () => void;
    confirmAttendanceAction: () => void;
    isCheckInLoading: boolean;
    isCheckOutLoading: boolean;
    isCheckedIn: boolean;
    handleCheckInPress: () => void;
    handleCheckOutPress: () => void;
    handleClear: () => void;
    lastDetailsMessageShow: boolean;
    onBreak: boolean;
    handleStartBreak: () => void;
    handleStopBreak: () => void;
    isBreakLoading: boolean;
    colors: any;
}

const AttendanceActions: React.FC<AttendanceActionsProps> = ({
    showRemarksInput,
    currentActionTypeForRemarks,
    remarks,
    setRemarks,
    cancelRemarksInput,
    confirmAttendanceAction,
    isCheckInLoading,
    isCheckOutLoading,
    isCheckedIn,
    handleCheckInPress,
    handleCheckOutPress,
    handleClear,
    lastDetailsMessageShow,
    onBreak,
    handleStartBreak,
    handleStopBreak,
    isBreakLoading,
    colors,
}) => {
    // Check-in and Check-out Action Buttons logic with Remarks Input inside
    return (
        <>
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
                                (isCheckInLoading && currentActionTypeForRemarks === "1") ||
                                (isCheckOutLoading && currentActionTypeForRemarks === "2")
                            }
                            activeOpacity={0.8}
                        >
                            {(isCheckInLoading && currentActionTypeForRemarks === "1") ||
                                (isCheckOutLoading && currentActionTypeForRemarks === "2") ? (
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
                            {lastDetailsMessageShow && (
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

            {/* Note Warning */}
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
                    Note: Please make sure to check out at the end of your shift or it
                    will automatically checkout at 11:59 PM
                </Text>
            </View>
        </>
    );
};

const styles = StyleSheet.create({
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
    actionButtons: {
        marginTop: 8,
    },
    checkInClearButtonRow: {
        flexDirection: "row",
        justifyContent: "center", // Center buttons horizontally
        alignItems: "stretch", // Ensure equal height if implied, but explicitly flex:1 below helps
        width: "100%",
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
    buttonGradient: {
        flex: 1,
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 20,
        borderRadius: 20,
        overflow: "hidden",
    },
    buttonText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#ffffff",
        letterSpacing: 0.5,
    },
    buttonRow: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    secondaryButton: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        overflow: "hidden",
    },
    buttonTextSmall: {
        fontSize: 16,
        fontWeight: "600",
        color: "#ffffff",
        marginLeft: 8,
    },
});

export default AttendanceActions;
