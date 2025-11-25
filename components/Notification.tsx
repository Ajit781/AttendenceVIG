import React, { useState } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet, FlatList, ScrollView } from "react-native";
import { Bell, CheckCircle, AlertCircle } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Notification = {
  id: string;
  title: string;
  message: string;
  time: string;
  read?: boolean;
  type?: "info" | "success" | "warning";
};

const DUMMY_NOTIFICATIONS: Notification[] = [
  {
    id: "1",
    title: "Check-in Successful",
    message: "You checked in at 09:01 AM today.",
    time: "2 min ago",
    type: "success",
  },
  {
    id: "2",
    title: "Company Notice",
    message: "Don't forget the all-hands meeting at 4pm.",
    time: "1 hour ago",
    type: "info",
  },
  {
    id: "3",
    title: "Check-out Reminder",
    message: "Remember to check out before you leave.",
    time: "yesterday",
    type: "warning",
  },
];

interface NotificationModalProps {
  visible: boolean;
  onClose: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({ visible, onClose }) => {
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.header}>
            <Bell size={22} color="#6366f1" />
            <Text style={styles.headerTitle}>Notifications</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton} accessibilityLabel="Close notifications">
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={DUMMY_NOTIFICATIONS}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <View style={styles.notificationCard}>
                <View style={styles.iconWrap}>
                  {item.type === "success" && <CheckCircle size={18} color="#10b981" />}
                  {item.type === "info" && <Bell size={18} color="#6366f1" />}
                  {item.type === "warning" && <AlertCircle size={18} color="#f59e42" />}
                </View>
                <View style={styles.contentWrap}>
                  <Text style={styles.titleText}>{item.title}</Text>
                  <Text style={styles.messageText}>{item.message}</Text>
                  <Text style={styles.timeText}>{item.time}</Text>
                </View>
              </View>
            )}
            contentContainerStyle={{ paddingBottom: 30 }}
            ListEmptyComponent={
              <View style={{ padding: 32, alignItems: "center" }}>
                <Text style={{ color: "#a1a1aa" }}>No notifications to display.</Text>
              </View>
            }
            showsVerticalScrollIndicator={false}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(30, 41, 59, 0.7)", // Dark overlay
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 18,
    paddingHorizontal: 18,
    maxHeight: "85%",
    minHeight: "55%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 6,
    borderBottomColor: "#e5e7eb",
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  headerTitle: {
    flex: 1,
    marginLeft: 10,
    fontSize: 18,
    fontWeight: "700",
    color: "#334155",
  },
  closeButton: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: "#eff6ff",
  },
  closeText: {
    color: "#6366f1",
    fontWeight: "bold",
    fontSize: 14,
  },
  notificationCard: {
    flexDirection: "row",
    backgroundColor: "#f9fafb",
    borderRadius: 10,
    marginBottom: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "flex-start",
  },
  iconWrap: {
    marginRight: 12,
    marginTop: 3,
  },
  contentWrap: {
    flex: 1,
  },
  titleText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 2,
  },
  messageText: {
    fontSize: 14,
    color: "#475569",
    marginBottom: 2,
  },
  timeText: {
    fontSize: 12,
    color: "#94a3b8",
  },
});

