import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  withSequence,
  Easing
} from 'react-native-reanimated';

interface SoulOrbProps {
  moodColor: string;
  pulseSpeed: number;
}

export const SoulOrb: React.FC<SoulOrbProps> = ({ moodColor, pulseSpeed }) => {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    scale.value = withRepeat(
      withTiming(1.15, { 
        duration: pulseSpeed, 
        easing: Easing.inOut(Easing.ease) 
      }),
      -1,
      true
    );
    
    opacity.value = withRepeat(
      withTiming(1, { 
        duration: pulseSpeed, 
        easing: Easing.inOut(Easing.ease) 
      }),
      -1,
      true
    );
  }, [pulseSpeed]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
      opacity: opacity.value,
      backgroundColor: moodColor,
      shadowColor: moodColor,
    };
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.orb, animatedStyle]} />
      {/* Outer Glow */}
      <Animated.View style={[styles.glow, { borderColor: moodColor, opacity: 0.3 }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 150,
    width: '100%',
    marginVertical: 20,
  },
  orb: {
    width: 80,
    height: 80,
    borderRadius: 40,
    elevation: 20,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
  },
  glow: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
  }
});
