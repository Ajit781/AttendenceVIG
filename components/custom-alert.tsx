import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from "react-native";

const { width } = Dimensions.get("window");

type CustomAlertProps = {
  type?: "success" | "error";
  message: string;
  title?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
};

export default function CustomAlert({
  type = "success",
  message,
  title,
  onConfirm,
  onCancel,
}: CustomAlertProps) {
  const [visible, setVisible] = useState(true);
  const scaleAnim = new Animated.Value(0.8);

  const isSuccess = type === "success";
  const colors = {
    bg: isSuccess ? "#22C55E" : "#F87171", // green for success, red for error
    badge: isSuccess ? "#4ADE80" : "#FCA5A5", // lighter green/red for badge
    emoji: isSuccess ? "🎉" : "❌",
    fallbackTitle: isSuccess ? "Success!" : "Error!",
  };

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 6,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleConfirm = () => {
    setVisible(false);
    if (onConfirm) onConfirm();
  };

  const handleCancel = () => {
    setVisible(false);
    if (onCancel) onCancel();
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => {}} // disables Android back button close
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.container,
            { backgroundColor: colors.bg, transform: [{ scale: scaleAnim }] },
          ]}
        >
          {/* Badge Icon */}
          <View style={[styles.badge, { backgroundColor: colors.badge }]}>
            <Text style={styles.badgeEmoji}>{colors.emoji}</Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>
            {title ? title : colors.fallbackTitle}
          </Text>

          {/* Message */}
          <Text style={styles.message}>{message}</Text>

          {/* Buttons in horizontal layout */}
          <View style={styles.buttonRow}>
            {/* Main (OK) Button */}
            <TouchableOpacity
              style={styles.button}
              onPress={handleConfirm}
            >
              <Text style={styles.buttonText}>OK</Text>
            </TouchableOpacity>

            {/* Optional Cancel Button */}
            {onCancel && (
              <TouchableOpacity
                style={[styles.button, { marginLeft: 12, backgroundColor: "#e5e7eb" }]}
                onPress={handleCancel}
              >
                <Text style={[styles.buttonText, { color: "#1F2937" }]}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center", // vertical center
    alignItems: "center",     // horizontal center
  },
  container: {
    width: width * 0.8,        // 80% of screen width
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  badgeEmoji: {
    fontSize: 30,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "white",
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    color: "white",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    marginTop: 0
  },
  button: {
    backgroundColor: "white",
    paddingVertical: 10,
    paddingHorizontal: 35,
    borderRadius: 12,
  },
  buttonText: {
    color: "#111827",
    fontWeight: "600",
    fontSize: 15,
  },
});
