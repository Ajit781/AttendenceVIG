import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Image,
} from "react-native";

const { width } = Dimensions.get("window");

// You may use this component like:
// <BirthdayAlert visible={showBirthday} onClose={() => setShowBirthday(false)} name="John" />

export default function BirthdayAlert({
  visible,
  onClose,
  name = "Employee",
}) {
  const [modalVisible, setModalVisible] = useState(visible);
  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const confettiAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setModalVisible(true);
      // Animate popup
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 80,
        useNativeDriver: true,
      }).start();

      // Animate confetti burst (opacity)
      Animated.timing(confettiAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    } else {
      setModalVisible(false);
    }
  }, [visible]);

  const handlePress = () => {
    Animated.timing(scaleAnim, {
      toValue: 0.7,
      duration: 180,
      useNativeDriver: true,
    }).start(() => {
      setModalVisible(false);
      onClose && onClose();
    });
  };

  if (!modalVisible) return null;

  return (
    <Modal
      animationType="fade"
      visible={modalVisible}
      transparent
      onRequestClose={handlePress}
    >
      <View style={styles.overlay}>
        {/* Confetti Emoji Bg */}
        <Animated.View
          style={[
            styles.confettiBg,
            { opacity: confettiAnim, transform: [{ scale: scaleAnim }] },
          ]}
        >   
        </Animated.View>
        <Animated.View style={[styles.popup, { transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.cakeContainer}>
            <Text style={styles.cakeEmoji}>🎂</Text>
          </View>
          <Text style={styles.title}>Happy Birthday{ name ? `, ${name}` : "" }!</Text>
          <Text style={styles.subtext}>Wishing you a fantastic day filled with joy, success, and lots of cake! </Text>
          <TouchableOpacity style={styles.button} onPress={handlePress} activeOpacity={0.86}>
            <Text style={styles.buttonText}>Thank You 🎁</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(20, 18, 39, 0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  popup: {
    width: width * 0.8,
    backgroundColor: "#fff",
    borderRadius: 26,
    paddingHorizontal: 28,
    paddingTop: 32,
    paddingBottom: 24,
    alignItems: "center",
    shadowColor: "#68009B",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.16,
    shadowRadius: 17,
    elevation: 12,
    zIndex: 3,
  },
  cakeContainer: {
    backgroundColor: "#FFDADA",
    borderRadius: 36,
    width: 70,
    height: 70,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#FDE9EC",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  cakeEmoji: {
    fontSize: 36,
    marginBottom: 0,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#C026D3",
    textAlign: "center",
    marginBottom: 10,
    letterSpacing: 0.1,
    textShadowColor: "#FFD6F6",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  subtext: {
    fontSize: 15,
    lineHeight: 22,
    color: "#6D28D9",
    textAlign: "center",
    marginBottom: 22,
    paddingHorizontal: 4,
    opacity: 0.92,
  },
  button: {
    marginTop: 6,
    backgroundColor: "#F0ABFC",
    paddingVertical: 11,
    paddingHorizontal: 34,
    borderRadius: 24,
    shadowColor: "#E879F9",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 7,
    alignItems: "center",
  },
  buttonText: {
    fontWeight: "bold",
    color: "#fff",
    fontSize: 15.5,
    letterSpacing: 0.18,
  },
  confettiBg: {
    position: "absolute",
    top: "16%",
    left: 0,
    right: 0,
    width: "100%",
    alignItems: "center",
    zIndex: 1,
  },
  confettiEmoji: {
    fontSize: 32,
    textAlign: "center",
    textShadowColor: "#FFD6F6",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 16,
  },
});
