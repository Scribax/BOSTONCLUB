import React, { useEffect, useRef } from 'react';
import { Animated, ViewStyle } from 'react-native';

interface FadeInViewProps {
  delay?: number;
  children: React.ReactNode;
  className?: string;
  style?: ViewStyle;
}

export const FadeInView = React.memo(({ delay = 0, children, className = "", style = {} }: FadeInViewProps) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;
  const effectiveDelay = Math.min(delay, 180);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        delay: effectiveDelay,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 240,
        delay: effectiveDelay,
        useNativeDriver: true,
      })
    ]).start();
  }, [effectiveDelay]);

  return (
    <Animated.View 
      className={className}
      style={{
        ...style,
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }]
      }}
    >
      {children}
    </Animated.View>
  );
});
