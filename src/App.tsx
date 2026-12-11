import React, { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { BarChart3, Brain, History, LayoutDashboard, Plus, Settings } from 'lucide-react';
import type { TabId, Tracker } from '@/types/lifeos';
import {
  addLog,
  archiveTracker,
  deleteBooleanLogsForDate,
  getTrackers,
} from '@/services/database';
import { checkAndFireScheduledReminder } from '@/services/reminders';
import { TrackersView } from '@/views/TrackersView';
import { HistoryView } from '@/views/HistoryView';
import { StatsView } from '@/views/StatsView';
import { InsightsView } from '@/views/InsightsView';
import { SettingsView } from '@/views/SettingsView';
import { TrackerFormModal } from '@/components/TrackerFormModal';

const TABS: {
  id: TabId;
  title: string;
  Icon: React.FC<{ size?: number; color?: string }>;
}[] = [
  { id: 'trackers', title: 'Trackers', Icon: LayoutDashboard },
  { id: 'history', title: 'History', Icon: History },
  { id: 'stats', title: 'Stats', Icon: BarChart3 },
  { id: 'insights', title: 'Insights', Icon: Brain },
  { id: 'settings', title: 'Settings', Icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('trackers');
  const [dataVersion, setDataVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTracker, setEditingTracker] = useState<Tracker | null>(null);

  const triggerDataRefresh = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Foreground daily reminder scheduler (checks every 15s while tab is open)
  useEffect(() => {
    checkAndFireScheduledReminder(showToast);
    const interval = setInterval(() => {
      checkAndFireScheduledReminder(showToast);
    }, 15000);
    return () => clearInterval(interval);
  }, [showToast]);

  // Sync state automatically when another tab updates localStorage (e.g. Quick-Log bookmark)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === null ||
        e.key === 'lifeos_trackers_v1' ||
        e.key === 'lifeos_logs_v1'
      ) {
        triggerDataRefresh();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [triggerDataRefresh]);

  // Support quick-log URL parameters (?log=1&tracker=...&value=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const trackerParam = params.get('tracker');
    const trackerIdParam = params.get('tracker_id');
    const isLogAction =
      params.get('log') === '1' || Boolean(trackerParam) || Boolean(trackerIdParam);

    if (!isLogAction) return;

    const rawValue = params.get('value');
    const allTrackers = getTrackers(true);
    const matched = trackerIdParam
      ? allTrackers.find((t) => String(t.id) === trackerIdParam)
      : allTrackers.find(
          (t) => t.name.toLowerCase() === (trackerParam || '').trim().toLowerCase(),
        );

    if (!matched) {
      const label = trackerParam || trackerIdParam || 'unknown';
      showToast(`Quick log failed: tracker "${label}" not found`);
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (matched.archived === 1) {
      showToast(`"${matched.name}" is archived — restore it in Settings`);
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    const now = new Date();
    if (matched.type === 'text') {
      const textVal = (rawValue ?? '').trim();
      if (!textVal) {
        showToast(`Provide a value for journal tracker "${matched.name}"`);
      } else {
        addLog(matched.id, textVal, now, matched.type, 'Logged via Shortcut');
        triggerDataRefresh();
        showToast(`Successfully logged ${matched.name}`);
      }
    } else if (matched.type === 'boolean') {
      const lower = (rawValue ?? '1').trim().toLowerCase();
      if (lower === 'false' || lower === '0') {
        deleteBooleanLogsForDate(matched.id, format(now, 'yyyy-MM-dd'));
        triggerDataRefresh();
        showToast(`Cleared ${matched.name} for today`);
      } else {
        addLog(matched.id, 'true', now, matched.type, 'Logged via Shortcut');
        triggerDataRefresh();
        showToast(`Successfully logged ${matched.name}`);
      }
    } else {
      const parsedNum = rawValue !== null ? Number(rawValue) : 1;
      if (!Number.isFinite(parsedNum)) {
        showToast(`Invalid numeric value "${rawValue}" for ${matched.name}`);
      } else {
        const finalNum =
          matched.type === 'scalar'
            ? Math.min(10, Math.max(1, Math.round(parsedNum)))
            : parsedNum;
        addLog(matched.id, String(finalNum), now, matched.type, 'Logged via Shortcut');
        triggerDataRefresh();
        showToast(`Successfully logged ${matched.name}`);
      }
    }

    window.history.replaceState({}, '', window.location.pathname);
  }, [triggerDataRefresh, showToast]);

  const openNewTrackerModal = () => {
    setEditingTracker(null);
    setFormOpen(true);
  };

  const openEditTrackerModal = (tracker: Tracker) => {
    setEditingTracker(tracker);
    setFormOpen(true);
  };

  const handleArchiveFromModal = (tracker: Tracker) => {
    archiveTracker(tracker.id);
    triggerDataRefresh();
    showToast(`Archived "${tracker.name}" — restore anytime in Settings`);
  };

  const currentTabTitle = TABS.find((t) => t.id === activeTab)?.title ?? 'LifeOS';

  return (
    <div className="min-h-screen bg-[#121212] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col bg-[#121212]">
        {/* Top App Bar */}
        <header className="sticky top-0 z-20 flex h-[53px] items-center justify-between gap-8 border-b border-[#242424] bg-[#121212]/95 px-4 backdrop-blur-xs md:px-6">
          {/* Zone 1: Brand / Mobile Section Title */}
          <span className="shrink-0 whitespace-nowrap text-lg font-semibold tracking-tight text-white">
            <span className="md:hidden">{currentTabTitle}</span>
            <span className="hidden md:inline">LifeOS</span>
          </span>

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 md:flex"
          >
            {TABS.map(({ id, title }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-3.5 text-sm font-medium transition ${
                    isActive
                      ? 'border-[#BB86FC] text-white'
                      : 'border-transparent text-[#888] hover:text-white'
                  }`}
                >
                  {title}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Desktop Primary Action */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={openNewTrackerModal}
              className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#663399] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#7a42b3] md:inline-flex"
            >
              <Plus size={14} />
              New Tracker
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex flex-1 flex-col md:px-2">
          {activeTab === 'trackers' && (
            <TrackersView
              dataVersion={dataVersion}
              onDataChanged={triggerDataRefresh}
              onNewTracker={openNewTrackerModal}
              onEditTracker={openEditTrackerModal}
              onToast={showToast}
            />
          )}
          {activeTab === 'history' && (
            <HistoryView dataVersion={dataVersion} onDataChanged={triggerDataRefresh} />
          )}
          {activeTab === 'stats' && (
            <StatsView
              dataVersion={dataVersion}
              onNavigateInsights={() => setActiveTab('insights')}
            />
          )}
          {activeTab === 'insights' && <InsightsView dataVersion={dataVersion} />}
          {activeTab === 'settings' && (
            <SettingsView
              dataVersion={dataVersion}
              onDataChanged={triggerDataRefresh}
              onToast={showToast}
            />
          )}
        </main>

        {/* Snackbar Toast */}
        {toast && (
          <div
            role="status"
            className="fixed bottom-20 left-1/2 z-50 max-w-sm -translate-x-1/2 rounded-xl border border-[#333] bg-[#282828] px-4 py-2.5 text-center text-sm font-medium text-white shadow-2xl md:bottom-6"
          >
            {toast}
          </div>
        )}

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#333] bg-[#121212]/95 backdrop-blur-xs md:hidden"
        >
          <div className="grid grid-cols-5">
            {TABS.map(({ id, title, Icon }) => {
              const isActive = activeTab === id;
              const color = isActive ? '#663399' : '#888888';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="flex min-h-[56px] flex-col items-center justify-center py-2 transition hover:bg-white/[0.03]"
                >
                  <Icon size={21} color={color} />
                  <span
                    className="mt-1 whitespace-nowrap text-[11px] font-medium"
                    style={{ color: isActive ? '#BB86FC' : '#888888' }}
                  >
                    {title}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Shared Create / Edit Tracker Modal */}
        <TrackerFormModal
          open={formOpen}
          editingTracker={editingTracker}
          onClose={() => setFormOpen(false)}
          onSaved={triggerDataRefresh}
          onArchive={handleArchiveFromModal}
        />
      </div>
    </div>
  );
}
