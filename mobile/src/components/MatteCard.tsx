import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface MatteCardProps {
  children: React.ReactNode;
  variant?: 'card' | 'panel';
  style?: ViewStyle;
}

/**
 * Dark minimalist matte container with subtle metallic specular top rim depth.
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
    borderTopColor: COLORS.metallicRimTop,
    borderBottomColor: COLORS.metallicRimBottom,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
});
