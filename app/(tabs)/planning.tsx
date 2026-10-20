import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../../src/constants/theme';

export default function PlanningScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Planejamento</Text>
      <Text style={styles.subtitle}>Metas e cofrinhos - em breve</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textMuted,
  },
});
