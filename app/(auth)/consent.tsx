import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Camera, HardDrive, Map, MapPin, Lock } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  BackHandler,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ConsentScreen() {
  const [isChecked, setIsChecked] = useState(false);

  const handleAccept = async () => {
    // Save Consent
    await AsyncStorage.setItem('is_consent_accepted', 'true');

    // Navigate back to Login
    router.replace('/(auth)');
  };

  const handleDecline = () => {
    if (Platform.OS === 'android') {
      ToastAndroid.show('Consent is required to use this application.', ToastAndroid.LONG);
      BackHandler.exitApp();
    } else {
      alert('Consent is required to use this application.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Top Icon */}
        <View style={styles.topIconContainer}>
          <Lock size={60} color="#6366F1" />
        </View>

        {/* Title */}
        <Text style={styles.title}>Data Usage & User Consent</Text>
        <Text style={styles.subtitle}>(Prominent In-App Disclosure)</Text>

        {/* Content Card */}
        <View style={styles.card}>
          <Text style={styles.introText}>
            VIG Attendance collects and uses personal and sensitive data to perform official attendance and tracking activities:
          </Text>

          {/* Point 1: Foreground Location */}
          <View style={styles.pointRow}>
            <MapPin size={20} color="#6366F1" style={styles.icon} />
            <Text style={styles.pointText}>
              <Text style={{ fontWeight: 'bold' }}>Foreground location data</Text> to record the exact location of check-in and check-out activities while the app is open and in use.
            </Text>
          </View>

          {/* Point 2: Background Location (Most Important) */}
          <View style={styles.pointRow}>
            <Map size={20} color="#D32F2F" style={styles.icon} />
            <Text style={[styles.pointText, { color: '#102A43', fontWeight: 'bold' }]}>
              Background location data to track and verify attendance activity even when the app is minimized, closed, or not actively in use.
            </Text>
          </View>

          {/* Point 3: Camera */}
          <View style={styles.pointRow}>
            <Camera size={20} color="#6366F1" style={styles.icon} />
            <Text style={styles.pointText}>
              <Text style={{ fontWeight: 'bold' }}>Camera access</Text> to capture photographs during check-in and check-out for verification.
            </Text>
          </View>

          {/* Point 4: Storage */}
          <View style={styles.pointRow}>
            <HardDrive size={20} color="#6366F1" style={styles.icon} />
            <Text style={styles.pointText}>
              <Text style={{ fontWeight: 'bold' }}>Storage access</Text> to save and securely upload attendance images and related data to authorized servers.
            </Text>
          </View>

          {/* Footer Text */}
          <Text style={styles.footerText}>
            This data is used only for official operations, monitoring, and reporting purposes and is not shared with third-party advertisers.
          </Text>
        </View>

        {/* Checkbox */}
        <TouchableOpacity 
          style={styles.checkboxContainer} 
          onPress={() => setIsChecked(!isChecked)}
          activeOpacity={0.7}
        >
          <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
            {isChecked && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.checkboxLabel}>
            I have read and understood how my data will be collected and used.
          </Text>
        </TouchableOpacity>

        {/* Accept Button */}
        <TouchableOpacity
          style={[styles.acceptButton, !isChecked && styles.acceptButtonDisabled]}
          disabled={!isChecked}
          onPress={handleAccept}
          activeOpacity={0.8}
        >
          <Text style={styles.acceptButtonText}>Accept & Continue</Text>
        </TouchableOpacity>

        {/* Decline Button */}
        <TouchableOpacity
          style={styles.declineButton}
          onPress={handleDecline}
          activeOpacity={0.7}
        >
          <Text style={styles.declineButtonText}>Decline</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  topIconContainer: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#102A43',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#627D98',
    textAlign: 'center',
    marginTop: 8,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginTop: 24,
    marginBottom: 24,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 15,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
  },
  introText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#334E68',
    marginBottom: 16,
    lineHeight: 22,
  },
  pointRow: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  icon: {
    marginTop: 2,
    marginRight: 12,
  },
  pointText: {
    flex: 1,
    fontSize: 14,
    color: '#486581',
    lineHeight: 20,
  },
  footerText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#829AB1',
    marginTop: 6,
    lineHeight: 18,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 20,
    paddingRight: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#6366F1',
    borderRadius: 4,
    marginRight: 10,
    marginTop: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  checkmark: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: 'bold',
    color: '#102A43',
    lineHeight: 22,
  },
  acceptButton: {
    backgroundColor: '#6366F1',
    height: 55,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  acceptButtonDisabled: {
    backgroundColor: '#A5B4FC',
    elevation: 0,
    shadowOpacity: 0,
  },
  acceptButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  declineButton: {
    height: 50,
    marginTop: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineButtonText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
