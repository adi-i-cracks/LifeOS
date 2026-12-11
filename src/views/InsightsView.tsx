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
        <h1 className="text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
          Insights
        </h1>
        <p className="mt-1 text-sm text-[#888]">
          Discover hidden connections in your daily data.
        </p>
      </div>

      {/* Desktop 2-Column Hero Summary: SoulOrb + Weekly Story */}
      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-12 md:items-stretch">
        <div className="flex flex-col items-center justify-center rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-5 shadow-lg md:col-span-4">
          <SoulOrb moodColor={orbState.moodColor} pulseSpeed={orbState.pulseSpeed} />
          <div className="mt-1 text-xs font-medium text-[#888]">Current State</div>
          <div
            className="mt-0.5 text-base font-bold tracking-tight"
            style={{ color: orbState.moodColor }}
          >
            {orbState.label}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-6 shadow-lg md:col-span-8">
          <div>
            <div className="mb-3 flex items-center gap-2.5">
              <div className="rounded-xl bg-[#663399]/20 p-2 text-[#BB86FC]">
                <Brain size={20} />
              </div>
              <h2 className="text-base font-bold text-white">Weekly Pattern Summary</h2>
            </div>
            <p className="text-sm leading-relaxed text-[#CCC] md:text-base">{summary}</p>
          </div>
          <div className="mt-5 border-t border-[#2A2A2A] pt-3 text-xs text-[#777]">
            Computed locally across your last 7–60 days of logs using same-day and
            next-day Pearson correlations.
          </div>
        </div>
      </div>

      <h2 className="mb-4 ml-1 text-xl font-bold text-white">Correlations</h2>

      {insights.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {insights.map((insight, index) => (
            <PatternCard key={index} insight={insight} />
          ))}
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-[#2A2A2A] bg-[#1A1A1A] px-6 py-10 text-center">
          <Link2 size={48} color="#3A3A3A" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#777]">
            Keep logging to unlock deep patterns. We need at least 5 overlapping days
            between two trackers to surface correlations.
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
    <div className="rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-5 shadow-md">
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

        <span className="font-mono text-xs font-semibold text-[#888] tabular-nums">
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

      <p className="text-sm leading-relaxed text-[#A0A0A0]">{insight.description}</p>
    </div>
  );
};
