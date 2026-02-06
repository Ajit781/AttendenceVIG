import { useTheme } from "@/context/theme-context";
import { Bell, CheckCircle2, Gift, Info } from "lucide-react-native";
import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface NotificationModalProps {
  visible: boolean;
  onClose: () => void;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  type: "attendance" | "holiday" | "birthday" | "system";
  isRead: boolean;
}

const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "1",
    title: "Attendance Reminder",
    body: "Don't forget to mark your attendance before 10:00 AM.",
    time: "Just now",
    type: "attendance",
    isRead: false,
  },
  {
    id: "2",
    title: "Leave Approved",
    body: "Your leave request for Oct 26-28 has been approved.",
    time: "2h ago",
    type: "holiday",
    isRead: false,
  },
  {
    id: "3",
    title: "Birthday Greeting",
    body: "Wishing you a very happy birthday, Alex! - From the VIG team.",
    time: "5h ago",
    type: "birthday",
    isRead: true,
  }
];

export const NotificationModal: React.FC<NotificationModalProps> = ({ visible, onClose }) => {
  const { colors, isDark } = useTheme();

  const getIcon = (type: string) => {
    switch (type) {
      case "attendance": return <CheckCircle2 size={16} color={colors.primary} />;
      case "holiday": return <CheckCircle2 size={16} color="#34d399" />; // Success green
      case "birthday": return <Gift size={16} color="#f472b6" />;
      default: return <Info size={16} color={colors.textSecondary} />;
    }
  };

  const renderItem = ({ item }: { item: NotificationItem }) => (
    <View style={[styles.notificationCard, {
      backgroundColor: isDark ? "rgba(30, 41, 59, 0.7)" : "rgba(255, 255, 255, 0.8)",
      borderColor: colors.border
    }]}>
      <View style={styles.cardHeader}>
        <View style={styles.appInfo}>
          <View style={[styles.appIconWrapper, { backgroundColor: colors.primary + '20' }]}>
            {getIcon(item.type)}
          </View>
          <Text style={[styles.appName, { color: colors.textSecondary }]}>VIG Attendance</Text>
        </View>
        <Text style={[styles.timestamp, { color: colors.textSecondary }]}>{item.time}</Text>
      </View>
      <View style={styles.cardContent}>
        <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{item.body}</Text>
      </View>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.dismissOverlay} activeOpacity={1} onPress={onClose} />
        <SafeAreaView style={[styles.drawerContainer, {
          backgroundColor: isDark ? "rgba(15, 23, 42, 0.95)" : "rgba(241, 245, 249, 0.95)"
        }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Notification Center</Text>
            <TouchableOpacity onPress={onClose} style={styles.clearAll}>
              <Text style={{ color: colors.primary, fontWeight: "600" }}>Clear All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.comingSoonContainer}>
            <Bell size={64} color={colors.textSecondary} opacity={0.3} />
            <Text style={[styles.comingSoonTitle, { color: colors.text }]}>Coming Soon</Text>
            <Text style={[styles.comingSoonText, { color: colors.textSecondary }]}>
              Notifications will be available here soon
            </Text>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "flex-end",
  },
  dismissOverlay: {
    flex: 1,
  },
  drawerContainer: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    maxHeight: "85%",
    minHeight: "40%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 20,
  },
  handle: {
    width: 40,
    height: 5,
    backgroundColor: "#cbd5e1",
    borderRadius: 3,
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  clearAll: {
    padding: 4,
  },
  listPadding: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    paddingTop: 8,
  },
  notificationCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  appInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  appIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  appName: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  timestamp: {
    fontSize: 12,
    fontWeight: "500",
  },
  cardContent: {
    paddingLeft: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.9,
  },
  emptyContainer: {
    alignItems: "center",
    paddingTop: 60,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: "600",
  },
  comingSoonContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 80,
  },
  comingSoonTitle: {
    marginTop: 24,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  comingSoonText: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: "500",
    textAlign: "center",
  },
});


