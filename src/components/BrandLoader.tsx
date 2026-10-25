import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { THEME } from '../constants/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export function BrandLoader() {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 2800,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const reveal = (start: number, end: number) =>
    progress.interpolate({
      inputRange: [0, start, start + 0.04, end, Math.min(end + 0.1, 1), 1],
      outputRange: [0, 0, 1, 1, 0, 0],
      extrapolate: 'clamp',
    });

  const coinScale = progress.interpolate({
    inputRange: [0, 0.18, 0.2, 0.24, 0.28, 0.3, 0.33, 0.35, 0.37, 0.41, 1],
    outputRange: [1, 1, 0.93, 1.02, 1, 0.94, 1.02, 1, 0.95, 1, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.container} accessibilityRole="progressbar" accessibilityLabel="Loading NumCrunch">
      <Animated.View style={[styles.mark, { transform: [{ scale: coinScale }] }]}>
        <Svg width={120} height={120} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={56} fill={THEME.colors.accent} />
          <AnimatedCircle cx={104} cy={24} r={17} fill={THEME.colors.background} opacity={reveal(0.18, 0.82)} />
          <AnimatedCircle cx={117} cy={47} r={11} fill={THEME.colors.background} opacity={reveal(0.29, 0.82)} />
          <AnimatedCircle cx={90} cy={7} r={11} fill={THEME.colors.background} opacity={reveal(0.36, 0.82)} />
          <AnimatedRect x={30} y={70} width={12} height={20} rx={3} fill={THEME.colors.background} opacity={reveal(0.46, 0.8)} />
          <AnimatedRect x={50} y={56} width={12} height={34} rx={3} fill={THEME.colors.background} opacity={reveal(0.5, 0.8)} />
          <AnimatedRect x={70} y={42} width={12} height={48} rx={3} fill={THEME.colors.background} opacity={reveal(0.54, 0.8)} />
        </Svg>
      </Animated.View>
      <Text style={styles.label}>NUMCRUNCH</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.background,
  },
  mark: {
    width: 120,
    height: 120,
  },
  label: {
    marginTop: 16,
    color: THEME.colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
  },
});
