// src/components/alert/IndexAlert.tsx
import { AlertTriangle, CheckCircle, Info, X, XCircle } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTheme } from "../../context/theme-context";

const { width } = Dimensions.get("window");

export interface AlertConfig {
  type?: "success" | "error" | "warning" | "info";
  title?: string;
  message: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  onClose?: () => void;
  duration?: number;
}

interface CustomAlertProps {
  // Pattern 1: Direct props (often uncontrolled/conditional)
  type?: "success" | "error" | "warning" | "info";
  title?: string;
  message?: string;
  onConfirm?: () => void;
  onCancel?: () => void;

  // Pattern 2: Controlled / Hook pattern (explicit visible/onClose)
  visible?: boolean;
  onClose?: () => void;
  config?: AlertConfig | null;
}

export default function CustomAlert(props: CustomAlertProps) {
  const { colors, isDark } = useTheme();

  // Resolve values (config prop takes precedence if provided)
  const config = props.config;
  const type = config?.type || props.type || "info";
  const title = config?.title || props.title;
  const message = config?.message || props.message || "";
  const onConfirm = config?.onConfirm || props.onConfirm;
  const onCancel = config?.onCancel || props.onCancel;
  const onClose = config?.onClose || props.onClose;

  // Visibility logic
  // If props.visible is defined, we are in controlled mode.
  // Otherwise, we manage an internal state that defaults to true (uncontrolled/conditional mount mode).
  const isControlled = props.visible !== undefined;
  const [internalVisible, setInternalVisible] = useState(true);
  const isVisible = isControlled ? !!props.visible : internalVisible;

  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const getAlertConfig = (alertType: string) => {
    switch (alertType) {
      case "success":
        return { color: colors.success, Icon: CheckCircle, defaultTitle: "Success" };
      case "error":
        return { color: colors.error, Icon: XCircle, defaultTitle: "Error" };
      case "warning":
        return { color: colors.warning, Icon: AlertTriangle, defaultTitle: "Warning" };
      case "info":
      default:
        return { color: colors.primary, Icon: Info, defaultTitle: "Information" };
    }
  };

  const alertStyle = getAlertConfig(type);

  useEffect(() => {
    if (isVisible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.85);
      fadeAnim.setValue(0);
    }
  }, [isVisible]);

  const handleConfirm = () => {
    if (!isControlled) setInternalVisible(false);
    if (onClose) onClose();
    if (onConfirm) onConfirm();
  };

  const handleCancel = () => {
    if (!isControlled) setInternalVisible(false);
    if (onCancel) onCancel();
    if (onClose) onClose();
  };

  if (!isVisible) return null;

  return (
    <Modal
      transparent
      visible={isVisible}
      animationType="none"
      onRequestClose={handleConfirm}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.container,
            {
              backgroundColor: colors.card,
              transform: [{ scale: scaleAnim }],
              opacity: fadeAnim,
            },
          ]}
        >
          <View style={[styles.headerBar, { backgroundColor: alertStyle.color }]} />

          <View style={styles.content}>
            <View style={[styles.iconContainer, { backgroundColor: `${alertStyle.color}15` }]}>
              <alertStyle.Icon size={32} color={alertStyle.color} strokeWidth={2.5} />
            </View>

            <TouchableOpacity
              style={styles.closeIconButton}
              onPress={handleConfirm}
              activeOpacity={0.7}
            >
              <X size={20} color={colors.textSecondary} />
            </TouchableOpacity>

            <Text style={[styles.title, { color: colors.text }]}>
              {title || alertStyle.defaultTitle}
            </Text>

            <Text style={[styles.message, { color: colors.textSecondary }]}>
              {message}
            </Text>

            <View style={styles.buttonRow}>
              {onCancel && (
                <TouchableOpacity
                  style={[
                    styles.button,
                    styles.cancelButton,
                    { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }
                  ]}
                  onPress={handleCancel}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.buttonText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.button,
                  {
                    backgroundColor: alertStyle.color,
                    flex: onCancel ? 1 : 0,
                    width: onCancel ? undefined : "100%"
                  }
                ]}
                onPress={handleConfirm}
                activeOpacity={0.8}
              >
                <Text style={styles.buttonText}>
                  {onCancel ? "Confirm" : "OK"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(10, 14, 26, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    width: width * 0.85,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },
  headerBar: {
    height: 6,
    width: "100%",
  },
  content: {
    padding: 24,
    paddingTop: 32,
    alignItems: "center",
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  closeIconButton: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.03)",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 12,
    textAlign: "center",
    letterSpacing: 0.2,
  },
  message: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 28,
    lineHeight: 22,
    fontWeight: "500",
    paddingHorizontal: 10,
  },
  buttonRow: {
    flexDirection: "row",
    width: "100%",
    gap: 12,
  },
  button: {
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    minWidth: 100,
  },
  cancelButton: {
    flex: 1,
    elevation: 0,
    shadowOpacity: 0,
  },
  buttonText: {
    color: "white",
    fontWeight: "800",
    fontSize: 16,
    letterSpacing: 0.5,
  },
});