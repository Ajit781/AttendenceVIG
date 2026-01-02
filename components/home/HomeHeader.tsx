
import { LinearGradient } from "expo-linear-gradient";
import { Bell, Download } from "lucide-react-native";
import React from "react";
import {
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface HomeHeaderProps {
    user: any; // Using any to match the context user object loosely for display
    colors: any;
    setShowNotification: (show: boolean) => void;
    setShowHolidayModal: (show: boolean) => void;
    formattedDate: string;
}

const HomeHeader: React.FC<HomeHeaderProps> = ({
    user,
    colors,
    setShowNotification,
    setShowHolidayModal,
    formattedDate,
}) => {
    return (
        <>
            <StatusBar barStyle="light-content" backgroundColor="#667eea" />
            <LinearGradient
                colors={["#667eea", "#764ba2"]}
                style={styles.headerGradient}
            >
                <SafeAreaView edges={["top"]}>
                    <View style={styles.headerContent}>
                        <View style={styles.headerTop}>
                            <View style={styles.userInfo}>
                                <View style={styles.userDetails}>
                                    <Text style={styles.greeting}>
                                        Hi, {user?.user_full_name?.split(" ")[0] || "Employee"}!
                                    </Text>
                                    <Text style={styles.date}>{formattedDate}</Text>
                                </View>
                            </View>

                            <View style={styles.statusIndicator}>
                                <TouchableOpacity
                                    style={{
                                        marginLeft: 12,
                                        padding: 8,
                                        borderRadius: 20,
                                        backgroundColor: colors.card,
                                        justifyContent: "center",
                                        alignItems: "center",
                                    }}
                                    activeOpacity={0.7}
                                    onPress={() => {
                                        setShowNotification(true);
                                    }}
                                    accessibilityLabel="Notifications"
                                >
                                    <View>
                                        <Bell size={20} color={colors.text} />
                                        <View
                                            style={{
                                                position: "absolute",
                                                top: -2,
                                                right: -2,
                                                width: 10,
                                                height: 10,
                                                borderRadius: 5,
                                                backgroundColor: "#ef4444",
                                                borderWidth: 1.5,
                                                borderColor: colors.card,
                                                zIndex: 10,
                                            }}
                                        />
                                    </View>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.statusIndicator}>
                                <TouchableOpacity
                                    style={{
                                        marginLeft: 12,
                                        padding: 8,
                                        borderRadius: 20,
                                        backgroundColor: colors.card,
                                        justifyContent: "center",
                                        alignItems: "center",
                                    }}
                                    activeOpacity={0.7}
                                    onPress={() => {
                                        setShowHolidayModal(true);
                                    }}
                                    accessibilityLabel="HolidayList"
                                >
                                    <View>
                                        <Download size={20} color={colors.text} />
                                    </View>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </SafeAreaView>
            </LinearGradient>
        </>
    );
};

const styles = StyleSheet.create({
    headerGradient: {
        paddingBottom: 20,
    },
    headerContent: {
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    headerTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    userInfo: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    userDetails: {
        flex: 1,
    },
    greeting: {
        fontSize: 24,
        fontWeight: "700",
        color: "#ffffff",
        marginBottom: 2,
    },
    date: {
        fontSize: 14,
        color: "rgba(255, 255, 255, 0.8)",
        fontWeight: "500",
    },
    statusIndicator: {
        padding: 8,
    },
});

export default HomeHeader;
