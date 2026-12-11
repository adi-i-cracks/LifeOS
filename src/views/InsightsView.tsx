import React, { useMemo } from 'react';
import { ArrowRight, Brain, Link2 } from 'lucide-react';
import {
  calculateCorrelations,
  generateWeeklyStory,
  getOrbState,
} from '@/services/analysis';
import type { Insight } from '@/types/lifeos';
import { SoulOrb } from '@/components/SoulOrb';
import { TrackerIcon } from '@/utils/icons';

interface InsightsViewProps {
  dataVersion: number;
}

export const InsightsView: React.FC<InsightsViewProps> = ({ dataVersion }) => {
  const { insights, orbState, summary } = useMemo(() => {
    void dataVersion;
    return {
      insights: calculateCorrelations(),
      orbState: getOrbState(),
      summary: generateWeeklyStory(),
    };
  }, [dataVersion]);

  return (
    <div className="px-4 pb-24 md:pb-12">
      <div className="mb-6 mt-5">
        <h1 className="text-3xl font-bold text-white">Insights</h1>
        <p className="mt-1 text-sm text-[#888]">
          Discover hidden connections in your daily data.
        </p>
      </div>

      {/* SoulOrb State */}
      <div className="mb-8 flex flex-col items-center">
        <SoulOrb
          moodColor={orbState.moodColor}
          pulseSpeed={orbState.pulseSpeed}
        />
        <div
          className="-mt-3 text-sm font-bold uppercase tracking-wider"
          style={{ color: orbState.moodColor }}
        >
          Current State: {orbState.label}
        </div>
      </div>

      {/* Weekly Summary */}
      <div className="mb-8 rounded-3xl bg-[#1E1E1E] p-5 shadow-lg">
        <div className="mb-3 flex items-center gap-2.5">
          <Brain size={22} color="#BB86FC" />
          <h2 className="text-base font-bold text-white">
            LifeOS Intelligence
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-[#CCC]">{summary}</p>
      </div>

      <h2 className="mb-4 ml-1 text-xl font-bold text-white">Correlations</h2>

      {insights.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {insights.map((insight, index) => (
            <PatternCard key={index} insight={insight} />
          ))}
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center px-6 text-center">
          <Link2 size={56} color="#333333" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#666]">
            Keep logging to unlock deep patterns. We look for correlations
            between different areas of your life.
          </p>
        </div>
      )}
    </div>
  );
};

const PatternCard: React.FC<{ insight: Insight }> = ({ insight }) => {
  const isPositive = insight.type === 'Positive';
  const strength = Math.abs(insight.score);
  const strengthText = strength > 0.8 ? 'Strong' : 'Moderate';

  return (
    <div className="rounded-3xl bg-[#1E1E1E] p-5 shadow-md">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${insight.trackerA.color}20` }}
          >
            <TrackerIcon
              name={insight.trackerA.icon}
              size={22}
              color={insight.trackerA.color}
            />
          </div>
          <ArrowRight size={18} color="#555555" className="mx-2" />
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${insight.trackerB.color}20` }}
          >
            <TrackerIcon
              name={insight.trackerB.icon}
              size={22}
              color={insight.trackerB.color}
            />
          </div>
        </div>

        <span className="text-xs font-semibold tabular-nums text-[#888]">
          r = {insight.score.toFixed(2)}
        </span>
      </div>

      <h3 className="text-lg font-bold text-white">
        {insight.trackerA.name} & {insight.trackerB.name}
      </h3>

      <div className="mt-1 mb-2.5 flex flex-wrap items-center gap-2 text-xs">
        <span
          className="font-semibold"
          style={{ color: isPositive ? '#4CAF50' : '#CF6679' }}
        >
          {strengthText} {insight.type}
        </span>
        {insight.lag === 1 && (
          <>
            <span aria-hidden="true" className="text-[#555]">
              ·
            </span>
            <span className="font-medium text-[#BB86FC]">Delayed Effect</span>
          </>
        )}
        {(insight.trackerA.type === 'text' || insight.trackerB.type === 'text') && (
          <>
            <span aria-hidden="true" className="text-[#555]">
              ·
            </span>
            <span className="text-[#999]">Word Count</span>
          </>
        )}
      </div>

      <p className="text-sm leading-relaxed text-[#999]">
        {insight.description}
      </p>
    </div>
  );
};
