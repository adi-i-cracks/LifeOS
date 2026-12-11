import React, { useEffect, useState } from 'react';
import { Archive, X } from 'lucide-react';
import type { Tracker, TrackerType } from '@/types/lifeos';
import { addTracker, checkTrackerExists, updateTracker } from '@/services/database';
import { POPULAR_ICONS, TRACKER_COLORS } from '@/constants/trackers';
import { TrackerIcon } from '@/utils/icons';

interface TrackerFormModalProps {
  open: boolean;
  editingTracker: Tracker | null;
  onClose: () => void;
  onSaved: () => void;
  onArchive?: (tracker: Tracker) => void;
}

const TYPES: { label: string; value: TrackerType; icon: string }[] = [
  { label: 'Boolean', value: 'boolean', icon: 'calendar-check' },
  { label: '1-10 Scale', value: 'scalar', icon: 'yoga' },
  { label: 'Counter', value: 'counter', icon: 'fire' },
  { label: 'Journal', value: 'text', icon: 'book-open-variant' },
];

export const TrackerFormModal: React.FC<TrackerFormModalProps> = ({
  open,
  editingTracker,
  onClose,
  onSaved,
  onArchive,
}) => {
  const isEditMode = Boolean(editingTracker);
  const [name, setName] = useState('');
  const [type, setType] = useState<TrackerType>('boolean');
  const [color, setColor] = useState<string>(TRACKER_COLORS[0]);
  const [icon, setIcon] = useState<string>(POPULAR_ICONS[0]);
  const [goalInput, setGoalInput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (editingTracker) {
        setName(editingTracker.name);
        setType(editingTracker.type);
        setColor(editingTracker.color);
        setIcon(editingTracker.icon);
        setGoalInput(editingTracker.goal > 0 ? String(editingTracker.goal) : '');
      } else {
        setName('');
        setType('boolean');
        setColor(TRACKER_COLORS[0]);
        setIcon(POPULAR_ICONS[0]);
        setGoalInput('');
      }
      setError(null);
    }
  }, [open, editingTracker]);

  if (!open) return null;

  const isFormValid = name.trim().length > 0;
  const supportsGoal = type === 'counter' || type === 'scalar';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    if (checkTrackerExists(name, editingTracker?.id)) {
      setError(
        `A tracker named "${name.trim()}" already exists. Please choose a unique name.`,
      );
      return;
    }

    let parsedGoal = 0;
    if (supportsGoal && goalInput.trim() !== '') {
      const n = Number(goalInput);
      if (!Number.isFinite(n) || n < 0) {
        setError('Daily target must be a valid positive number.');
        return;
      }
      parsedGoal =
        type === 'scalar' ? Math.min(10, Math.max(1, Math.round(n))) : Math.round(n);
    }

    if (isEditMode && editingTracker) {
      updateTracker(editingTracker.id, { name, type, color, icon, goal: parsedGoal });
    } else {
      addTracker({ name, type, color, icon, goal: parsedGoal });
    }

    onSaved();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">
            {isEditMode ? 'Edit Tracker' : 'New Tracker'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-[#888] transition hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label className="mb-2 block text-xs font-semibold text-[#A0A0A0]">
              Tracker Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Morning Meditation"
              autoFocus
              className="w-full rounded-xl border bg-[#121212] px-4 py-3 text-sm text-white placeholder-[#555] outline-none transition"
              style={{ borderColor: color }}
            />
            {error && <p className="mt-2 text-xs font-medium text-[#CF6679]">{error}</p>}
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-[#A0A0A0]">
              Tracker Type {isEditMode && '(Locked)'}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {TYPES.map((t) => {
                const selected = type === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    disabled={isEditMode}
                    onClick={() => {
                      setType(t.value);
                      setGoalInput('');
                      setError(null);
                    }}
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                      isEditMode ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    }`}
                    style={{
                      borderColor: selected ? color : '#2A2A2A',
                      backgroundColor: selected ? `${color}22` : 'rgba(255,255,255,0.03)',
                      color: selected ? color : '#CCC',
                      fontWeight: selected ? 700 : 500,
                    }}
                  >
                    <TrackerIcon
                      name={t.icon}
                      size={20}
                      color={selected ? color : '#888'}
                    />
                    <span className="whitespace-nowrap">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {supportsGoal && (
            <div>
              <label className="mb-2 block text-xs font-semibold text-[#A0A0A0]">
                {type === 'counter'
                  ? 'Daily Target (optional)'
                  : 'Target Rating 1–10 (optional)'}
              </label>
              <input
                type="number"
                min={1}
                max={type === 'scalar' ? 10 : undefined}
                step={1}
                value={goalInput}
                onChange={(e) => {
                  setGoalInput(e.target.value);
                  setError(null);
                }}
                placeholder={type === 'counter' ? 'e.g. 8' : 'e.g. 7'}
                className="w-full rounded-xl border border-[#2A2A2A] bg-[#121212] px-4 py-2.5 font-mono text-sm text-white placeholder-[#555] tabular-nums outline-none transition focus:border-[#BB86FC]"
              />
              <p className="mt-1.5 text-xs text-[#777]">
                {type === 'counter'
                  ? 'Used for daily progress bars, streak completion, and chart target lines.'
                  : 'Days meeting or exceeding this rating count toward your streak.'}
              </p>
            </div>
          )}

          <div>
            <label className="mb-2.5 block text-xs font-semibold text-[#A0A0A0]">
              Accent Color
            </label>
            <div className="flex flex-wrap justify-center gap-2.5">
              {TRACKER_COLORS.map((c) => {
                const selected = color === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Select color ${c}`}
                    onClick={() => setColor(c)}
                    className={`h-9 w-9 rounded-full border-3 transition-transform ${
                      selected
                        ? 'scale-110 border-white shadow-lg'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2.5 block text-xs font-semibold text-[#A0A0A0]">
              Icon
            </label>
            <div className="flex flex-wrap justify-center gap-2">
              {POPULAR_ICONS.map((i) => {
                const selected = icon === i;
                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Select icon ${i}`}
                    onClick={() => setIcon(i)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border transition"
                    style={{
                      backgroundColor: selected ? color : 'rgba(255,255,255,0.03)',
                      borderColor: selected ? color : '#2A2A2A',
                    }}
                  >
                    <TrackerIcon
                      name={i}
                      size={22}
                      color={selected ? '#ffffff' : '#999'}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            {isEditMode && editingTracker && onArchive && (
              <button
                type="button"
                onClick={() => {
                  onArchive(editingTracker);
                  onClose();
                }}
                className="flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl border border-[#333] px-4 py-3 text-sm font-semibold text-[#CCC] transition hover:bg-white/5 hover:text-white"
              >
                <Archive size={16} />
                Archive
              </button>
            )}
            <button
              type="submit"
              disabled={!isFormValid}
              className="min-h-[46px] flex-1 rounded-xl py-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:bg-[#333] disabled:text-[#666]"
              style={isFormValid ? { backgroundColor: color } : undefined}
            >
              {isEditMode ? 'Save Changes' : 'Create Tracker'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
