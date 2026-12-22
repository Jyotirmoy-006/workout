import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS, EDITORIAL, RADII, SPACING } from '../theme/tokens';

interface MatteCardProps {
  children: React.ReactNode;
  variant?: 'card' | 'panel';
  style?: ViewStyle;
}

/**
 * Warm ivory / recessed linen studio container with soft diffused shadow.
 */
export const MatteCard: React.FC<MatteCardProps> = ({
  children,
  variant = 'card',
  style,
}) => {
  return (
    <View
      style={[
        styles.base,
        { backgroundColor: variant === 'card' ? COLORS.card : COLORS.panel },
        style,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: EDITORIAL.shadowInk,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 2,
  },
});
