import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@/context/theme-context';
import { Clock, Calendar, CircleCheck as CheckCircle, Circle as XCircle } from 'lucide-react-native';

type AttendanceCardProps = {
  date: string;
  checkIn: string;
  checkOut: string;
  duration: string;
  status: string;
};

export default function AttendanceCard({
  date,
  checkIn,
  checkOut,
  duration,
  status,
}: AttendanceCardProps) {
  const { colors } = useTheme();

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'present':
        return colors.success;
      case 'absent':
        return colors.error;
      case 'late':
        return colors.warning;
      default:
        return colors.textSecondary;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'present':
        return <CheckCircle size={18} color={colors.success} />;
      case 'absent':
        return <XCircle size={18} color={colors.error} />;
      default:
        return <Clock size={18} color={colors.warning} />;
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.header}>
        <View style={styles.dateContainer}>
          <Calendar size={18} color={colors.primary} />
          <Text style={[styles.date, { color: colors.text }]}>{date}</Text>
        </View>
        <View style={styles.statusContainer}>
          {getStatusIcon(status)}
          <Text style={[styles.status, { color: getStatusColor(status) }]}>
            {status}
          </Text>
        </View>
      </View>

      <View style={styles.timeRow}>
        <View style={styles.timeItem}>
          <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
            Check-in
          </Text>
          <Text style={[styles.timeValue, { color: colors.text }]}>
            {checkIn}
          </Text>
        </View>
        
        <View style={styles.timeItem}>
          <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
            Check-out
          </Text>
          <Text style={[styles.timeValue, { color: colors.text }]}>
            {checkOut}
          </Text>
        </View>
        
        <View style={styles.timeItem}>
          <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
            Duration
          </Text>
          <Text style={[styles.timeValue, { color: colors.text }]}>
            {duration}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  date: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  status: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
    textTransform: 'capitalize',
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeItem: {
    alignItems: 'center',
    flex: 1,
  },
  timeLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  timeValue: {
    fontSize: 14,
    fontWeight: '600',
  },
});