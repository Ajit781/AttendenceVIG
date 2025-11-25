import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Building2, Clock, Users } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

export default function SplashScreen() {
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const iconPositions = useRef([
    new Animated.Value(-100),
    new Animated.Value(-100),
    new Animated.Value(-100),
  ]).current;

  useEffect(() => {
    // Start logo animation
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();

    // Animate text after logo
    setTimeout(() => {
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }).start();
    }, 400);

    // Animate floating icons
    setTimeout(() => {
      iconPositions.forEach((position, index) => {
        Animated.timing(position, {
          toValue: 0,
          duration: 800,
          delay: index * 200,
          useNativeDriver: true,
        }).start();
      });
    }, 800);
  }, []);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#6366F1', '#8B5CF6', '#EC4899']}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Floating Icons */}
        <Animated.View
          style={[
            styles.floatingIcon,
            styles.icon1,
            { transform: [{ translateX: iconPositions[0] }] },
          ]}
        >
          <Building2 size={32} color="rgba(255,255,255,0.3)" />
        </Animated.View>
        
        <Animated.View
          style={[
            styles.floatingIcon,
            styles.icon2,
            { transform: [{ translateY: iconPositions[1] }] },
          ]}
        >
          <Clock size={28} color="rgba(255,255,255,0.3)" />
        </Animated.View>
        
        <Animated.View
          style={[
            styles.floatingIcon,
            styles.icon3,
            { transform: [{ translateX: iconPositions[2] }] },
          ]}
        >
          <Users size={30} color="rgba(255,255,255,0.3)" />
        </Animated.View>

        {/* Main Content */}
        <View style={styles.content}>
          <Animated.View
            style={[
              styles.logoContainer,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <View style={styles.logo}>
              <Clock size={60} color="#FFFFFF" />
            </View>
          </Animated.View>

          <Animated.View style={[styles.textContainer, { opacity: textOpacity }]}>
            <Text style={styles.title}>AttendanceManager</Text>
            <Text style={styles.subtitle}>Smart Workforce Management</Text>
            
            <View style={styles.loadingContainer}>
              <View style={styles.loadingBar}>
                <Animated.View style={styles.loadingProgress} />
              </View>
              <Text style={styles.loadingText}>Loading...</Text>
            </View>
          </Animated.View>
        </View>

        {/* Version */}
        <View style={styles.footer}>
          <Text style={styles.version}>Version 1.0.0</Text>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  floatingIcon: {
    position: 'absolute',
  },
  icon1: {
    top: height * 0.15,
    left: width * 0.1,
  },
  icon2: {
    top: height * 0.2,
    right: width * 0.15,
  },
  icon3: {
    bottom: height * 0.25,
    right: width * 0.1,
  },
  content: {
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 40,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  textContainer: {
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 50,
    textAlign: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
  },
  loadingBar: {
    width: 200,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 16,
  },
  loadingProgress: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    width: '60%',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
  },
  footer: {
    position: 'absolute',
    bottom: 50,
  },
  version: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
  },
});