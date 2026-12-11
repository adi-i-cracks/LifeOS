import React, { useState } from 'react';

export interface ChartPoint {
  value: number;
  label: string;
  date: string;
}

interface AreaLineChartProps {
  data: ChartPoint[];
  color: string;
  maxValue: number;
  decimals?: number;
  goalLine?: number;
}

export const AreaLineChart: React.FC<AreaLineChartProps> = ({
  data,
  color,
  maxValue,
  decimals = 0,
  goalLine,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) return null;

  const width = Math.max(540, data.length * 36);
  const height = 220;
  const padLeft = 36;
  const padRight = 20;
  const padTop = 36;
  const padBottom = 34;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (index: number) =>
    data.length === 1
      ? padLeft + plotW / 2
      : padLeft + (index / (data.length - 1)) * plotW;

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(val, maxValue));
    return padTop + plotH - (clamped / (maxValue || 1)) * plotH;
  };

  const points = data.map((d, i) => ({
    x: getX(i),
    y: getY(d.value),
    ...d,
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const sections = 4;
  const yTicks = Array.from(
    { length: sections + 1 },
    (_, idx) => Math.round((maxValue / sections) * idx * 10) / 10,
  );

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const gradientId = `areaGrad-${color.replace('#', '')}`;
  const showGoalLine = goalLine !== undefined && goalLine > 0 && goalLine <= maxValue;
  const goalY = showGoalLine ? getY(goalLine) : null;

  return (
    <div className="w-full overflow-x-auto pb-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[220px] min-w-full"
        style={{ width: `${width}px` }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.4" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#333333"
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="#888888"
                fontSize={11}
                fontFamily="JetBrains Mono, monospace"
              >
                {Number.isInteger(tick) ? tick : tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {showGoalLine && goalY !== null && (
          <g>
            <line
              x1={padLeft}
              y1={goalY}
              x2={width - padRight}
              y2={goalY}
              stroke="#BB86FC"
              strokeOpacity={0.7}
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
            <text
              x={width - padRight}
              y={goalY - 5}
              textAnchor="end"
              fill="#BB86FC"
              fontSize={10}
              fontFamily="JetBrains Mono, monospace"
            >
              Goal {goalLine}
            </text>
          </g>
        )}

        {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {activePoint && (
          <line
            x1={activePoint.x}
            y1={padTop}
            x2={activePoint.x}
            y2={padTop + plotH}
            stroke="#AAAAAA"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
        )}

        {points.map((p, i) => {
          const isHovered = hoveredIdx === i;
          return (
            <g key={i}>
              {p.label && (
                <text
                  x={p.x}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#B0B0B0"
                  fontSize={10}
                >
                  {p.label}
                </text>
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 6 : 3.5}
                fill={isHovered ? '#FFFFFF' : color}
                stroke={color}
                strokeWidth={isHovered ? 2.5 : 0}
              />
              <rect
                x={p.x - 14}
                y={padTop}
                width={28}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => setHoveredIdx(i)}
              />
            </g>
          );
        })}

        {activePoint && (
          <g
            transform={`translate(${Math.min(
              Math.max(activePoint.x, padLeft + 40),
              width - padRight - 40,
            )}, ${Math.max(activePoint.y - 14, 24)})`}
          >
            <text x={0} y={-18} textAnchor="middle" fill="#CCCCCC" fontSize={11}>
              {activePoint.date}
            </text>
            <rect x={-26} y={-12} width={52} height={22} rx={10} fill="#FFFFFF" />
            <text
              x={0}
              y={3}
              textAnchor="middle"
              fill="#000000"
              fontSize={12}
              fontWeight="bold"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {activePoint.value.toFixed(decimals)}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
