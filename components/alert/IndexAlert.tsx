// src/components/CustomAlert.tsx
import React, { useState, useEffect, useRef } from "react";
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

// Define the types for the alert (success, error, warning, info)
type AlertType = "success" | "error" | "warning" | "info";

interface CustomAlertProps {
  type: AlertType;
  title?: string; // Optional title, will default if not provided
  message: string;
  onConfirm?: () => void;
  visible: boolean;
  onClose: () => void; // Added for external control
}

export default function CustomAlert({
  type = "info", // Default to info if not specified
  title,
  message,
  onConfirm,
  visible,
  onClose, // Use this prop to control visibility
}: CustomAlertProps) {
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  // Define colors, emojis, and default titles based on type
  const alertConfig = (alertType: AlertType) => {
    switch (alertType) {
      case "success":
        return {
          bg: "#22C55E", // Green
          badge: "#4ADE80",
          emoji: "🎉",
          defaultTitle: "Success!",
        };
      case "error":
        return {
          bg: "#F87171", // Red
          badge: "#FCA5A5",
          emoji: "❌",
          defaultTitle: "Error!",
        };
      case "warning":
        return {
          bg: "#F59E0B", // Orange
          badge: "#FCD34D",
          emoji: "⚠️",
          defaultTitle: "Warning!",
        };
      case "info":
      default:
        return {
          bg: "#3B82F6", // Blue
          badge: "#60A5FA",
          emoji: "💡",
          defaultTitle: "Information",
        };
    }
  };

  const config = alertConfig(type);

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0.8); // Reset scale for re-opening
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 100,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, scaleAnim]);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose} // Allows Android back button to call onClose
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.container,
            { backgroundColor: config.bg, transform: [{ scale: scaleAnim }] },
          ]}
        >
          {/* Badge Icon */}
          <View style={[styles.badge, { backgroundColor: config.badge }]}>
            <Text style={styles.badgeEmoji}>{config.emoji}</Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>{title || config.defaultTitle}</Text>

          {/* Message */}
          <Text style={styles.message}>{message}</Text>

          {/* Button */}
          <TouchableOpacity
            style={styles.button}
            onPress={() => {
              onClose(); // Call the onClose prop to hide the modal
              onConfirm && onConfirm();
            }}
          >
            <Text style={styles.buttonText}>OK</Text>
          </TouchableOpacity>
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