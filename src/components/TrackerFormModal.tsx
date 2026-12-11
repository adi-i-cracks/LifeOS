import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Tracker, TrackerType } from '@/types/lifeos';
import { addTracker, checkTrackerExists, updateTracker } from '@/services/database';
import { POPULAR_ICONS, TRACKER_COLORS } from '@/constants/trackers';
import { TrackerIcon } from '@/utils/icons';

interface TrackerFormModalProps {
  open: boolean;
  editingTracker: Tracker | null;
  onClose: () => void;
  onSaved: () => void;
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
}) => {
  const isEditMode = Boolean(editingTracker);
  const [name, setName] = useState('');
  const [type, setType] = useState<TrackerType>('boolean');
  const [color, setColor] = useState<string>(TRACKER_COLORS[0]);
  const [icon, setIcon] = useState<string>(POPULAR_ICONS[0]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (editingTracker) {
        setName(editingTracker.name);
        setType(editingTracker.type);
        setColor(editingTracker.color);
        setIcon(editingTracker.icon);
      } else {
        setName('');
        setType('boolean');
        setColor(TRACKER_COLORS[0]);
        setIcon(POPULAR_ICONS[0]);
      }
      setError(null);
    }
  }, [open, editingTracker]);

  if (!open) return null;

  const isFormValid = name.trim().length > 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    if (checkTrackerExists(name, editingTracker?.id)) {
      setError(
        `A tracker named "${name.trim()}" already exists. Please choose a unique name.`,
      );
      return;
    }

    if (isEditMode && editingTracker) {
      updateTracker(editingTracker.id, { name, type, color, icon });
    } else {
      addTracker({ name, type, color, icon });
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
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#2c2c2c] bg-[#1E1E1E] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">
            {isEditMode ? 'Edit Tracker' : 'New Tracker'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#888] hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#999]">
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
              className="w-full rounded-xl border bg-[#121212] px-4 py-3 text-white placeholder-[#555] outline-none transition"
              style={{ borderColor: color }}
            />
            {error && <p className="mt-2 text-xs font-medium text-[#CF6679]">{error}</p>}
          </div>

          <div>
            <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-[#999]">
              Type {isEditMode && '(Locked)'}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {TYPES.map((t) => {
                const selected = type === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    disabled={isEditMode}
                    onClick={() => setType(t.value)}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${
                      isEditMode ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    }`}
                    style={{
                      borderColor: selected ? color : 'transparent',
                      backgroundColor: selected ? `${color}22` : 'rgba(255,255,255,0.04)',
                      color: selected ? color : '#CCC',
                      fontWeight: selected ? 700 : 500,
                    }}
                  >
                    <TrackerIcon
                      name={t.icon}
                      size={20}
                      color={selected ? color : '#888'}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-[#999]">
              Color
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
            <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-[#999]">
              Icon
            </label>
            <div className="flex flex-wrap justify-center gap-2.5">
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
                      backgroundColor: selected ? color : 'rgba(255,255,255,0.04)',
                      borderColor: selected ? color : 'rgba(255,255,255,0.06)',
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

          <button
            type="submit"
            disabled={!isFormValid}
            className="w-full rounded-xl py-3.5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:bg-[#333] disabled:text-[#666]"
            style={isFormValid ? { backgroundColor: color } : undefined}
          >
            {isEditMode ? 'Save Changes' : 'Create Tracker'}
          </button>
        </form>
      </div>
    </div>
  );
};
