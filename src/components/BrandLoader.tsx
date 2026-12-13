import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { THEME } from '../constants/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export function BrandLoader({
  variant = 'light',
  size = 120,
  label,
  style,
  loop = true,
  duration = 2800,
  onAnimationEnd,
}: {
  variant?: 'light' | 'brand';
  size?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
  loop?: boolean;
  duration?: number;
  onAnimationEnd?: () => void;
}) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const timing = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    const animation = loop ? Animated.loop(timing) : timing;
    animation.start(({ finished }) => {
      if (finished && !loop) onAnimationEnd?.();
    });
    return () => animation.stop();
  }, [duration, loop, onAnimationEnd, progress]);

  const reveal = (start: number, end: number) =>
    progress.interpolate({
      inputRange: [0, start, start + 0.04, end, Math.min(end + 0.1, 1), 1],
      outputRange: [0, 0, 1, 1, loop ? 0 : 1, loop ? 0 : 1],
      extrapolate: 'clamp',
    });

  const coinScale = progress.interpolate({
    inputRange: [0, 0.18, 0.2, 0.24, 0.28, 0.3, 0.33, 0.35, 0.37, 0.41, 1],
    outputRange: [1, 1, 0.93, 1.02, 1, 0.94, 1.02, 1, 0.95, 1, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.container, variant === 'brand' && styles.brandContainer, style]} accessibilityRole="progressbar" accessibilityLabel={label || 'Loading NumCrunch'}>
      <Animated.View style={{ width: size, height: size, transform: [{ scale: coinScale }] }}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={56} fill={variant === 'brand' ? '#FFFFFF' : THEME.colors.accent} />
          <AnimatedCircle cx={104} cy={24} r={17} fill={variant === 'brand' ? THEME.colors.accent : THEME.colors.background} opacity={reveal(0.18, 0.82)} />
          <AnimatedCircle cx={117} cy={47} r={11} fill={variant === 'brand' ? THEME.colors.accent : THEME.colors.background} opacity={reveal(0.29, 0.82)} />
          <AnimatedCircle cx={90} cy={7} r={11} fill={variant === 'brand' ? THEME.colors.accent : THEME.colors.background} opacity={reveal(0.36, 0.82)} />
          <AnimatedRect x={30} y={70} width={12} height={20} rx={3} fill={variant === 'brand' ? THEME.colors.accent : THEME.colors.background} opacity={reveal(0.46, 0.8)} />
          <AnimatedRect x={50} y={56} width={12} height={34} rx={3} fill={variant === 'brand' ? THEME.colors.accent : THEME.colors.background} opacity={reveal(0.5, 0.8)} />
          <AnimatedRect x={70} y={42} width={12} height={48} rx={3} fill={variant === 'brand' ? THEME.colors.accent : THEME.colors.background} opacity={reveal(0.54, 0.8)} />
        </Svg>
      </Animated.View>
      {label ? <Text style={[styles.label, variant === 'brand' && styles.brandLabel]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandContainer: {
    backgroundColor: THEME.colors.accent,
  },
  label: {
    marginTop: 18,
    color: THEME.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  brandLabel: {
    color: '#FFFFFF',
  },
});
