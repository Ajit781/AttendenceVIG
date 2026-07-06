import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@/context/theme-context';
import { useAuth } from '@/context/auth-context';
import { getEmployeeDashboardDetails } from '@/api';
import { TrendingUp, Clock, Calendar, Award } from 'lucide-react-native';

export default function AttendanceStats({ refreshing }: { refreshing?: boolean }) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    const fetchStats = async () => {
      if (user) {
        try {
          const data = await getEmployeeDashboardDetails(
            user.employee_id,
            new Date().getMonth() + 1,
            new Date().getFullYear()
          );
          setStats(data?.data);
        } catch (error) {
          console.log('Error fetching stats:', error);
        }
      }
    };

    if (user && (refreshing || !stats)) {
      fetchStats();
    }
  }, [user, refreshing]);



  const statsData = [
    {
      icon: <Calendar size={24} color={colors.primary} />, // Calendar for Present
      label: 'Present ',
      value: stats?.present_count || '0',
    },
    {
      icon: <Award size={24} color={colors.error} />, // Award for Absent
      label: 'Absent ',
      value: stats?.absent_count || '0',
    },
    {
      icon: <Clock size={24} color={colors.warning} />, // Clock for Late
      label: 'Late ',
      value: stats?.late_count || '0',
    },
  ];

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.text }]}>This Month</Text>
      <View style={styles.statsGrid}>
        {statsData.map((stat, index) => (
          <View
            key={index}
            style={[styles.statCard, { backgroundColor: colors.card }]}
          >
            <View style={styles.iconContainer}>
              {stat.icon}
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stat.value}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {stat.label}
            </Text>
           
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'stretch',
    gap: 8,
  },
  statCard: {
    flex: 1,
    maxWidth: '32%', // ensure three fit side by side
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginHorizontal: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  iconContainer: {
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  statSubtitle: {
    fontSize: 10,
    textAlign: 'center',
    marginTop: 2,
  },
});