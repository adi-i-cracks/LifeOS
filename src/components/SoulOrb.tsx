import React from 'react';

interface SoulOrbProps {
  moodColor: string;
  pulseSpeed: number;
}

export const SoulOrb: React.FC<SoulOrbProps> = ({ moodColor, pulseSpeed }) => {
  return (
    <div className="my-4 flex h-[150px] w-full items-center justify-center">
      <div className="relative flex items-center justify-center">
        {/* Outer Glow Ring */}
        <div
          className="absolute h-[108px] w-[108px] rounded-full border-2 opacity-30 transition-colors duration-700"
          style={{ borderColor: moodColor }}
        />
        {/* Breathing Core */}
        <div
          className="animate-orb-pulse h-20 w-20 rounded-full transition-colors duration-700"
          style={
            {
              backgroundColor: moodColor,
              boxShadow: `0 0 36px ${moodColor}B3`,
              '--orb-duration': `${pulseSpeed}ms`,
            } as React.CSSProperties
          }
        />
      </div>
    </div>
  );
};
