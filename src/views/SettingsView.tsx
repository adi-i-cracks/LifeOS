import React, { useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Bell,
  BellRing,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Heart,
  Info,
  Link2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Tracker } from '@/types/lifeos';
import {
  clearAllData,
  deleteTracker,
  exportBackupJson,
  getArchivedTrackers,
  getTrackers,
  importBackupJson,
  restoreTracker,
  validateBackupJson,
} from '@/services/database';
import {
  dispatchReminderNotification,
  getNotificationPermissionStatus,
  getReminderSettings,
  requestReminderPermission,
  saveReminderEnabled,
  saveReminderTime,
} from '@/services/reminders';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { TrackerIcon } from '@/utils/icons';

interface SettingsViewProps {
  dataVersion: number;
  onDataChanged: () => void;
  onToast: (message: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  dataVersion,
  onDataChanged,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialSettings = getReminderSettings();

  const [reminderEnabled, setReminderEnabled] = useState<boolean>(
    initialSettings.enabled,
  );
  const [reminderTime, setReminderTime] = useState<string>(initialSettings.time);
  const [permissionStatus, setPermissionStatus] = useState(() =>
    getNotificationPermissionStatus(),
  );

  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [troubleshootOpen, setTroubleshootOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [archivedToDelete, setArchivedToDelete] = useState<Tracker | null>(null);

  const trackers = React.useMemo(() => {
    void dataVersion;
    return getTrackers();
  }, [dataVersion]);

  const archivedTrackers = React.useMemo(() => {
    void dataVersion;
    return getArchivedTrackers();
  }, [dataVersion]);

  const handleToggleReminder = async () => {
    const next = !reminderEnabled;
    if (next) {
      const perm = await requestReminderPermission();
      setPermissionStatus(perm);
    }
    setReminderEnabled(next);
    saveReminderEnabled(next);
    onToast(next ? `Daily reminder set for ${reminderTime}` : 'Daily reminder disabled');
  };

  const handleTimeChange = (newTime: string) => {
    if (!newTime) return;
    setReminderTime(newTime);
    saveReminderTime(newTime);
    if (reminderEnabled) {
      onToast(`Reminder time updated to ${newTime}`);
    }
  };

  const handleTestNotification = async () => {
    const perm = await requestReminderPermission();
    setPermissionStatus(perm);
    const mode = dispatchReminderNotification(
      'LifeOS Reminder Test',
      'Your daily reminder notifications are active.',
      onToast,
    );
    if (mode === 'browser') {
      onToast('Browser notification sent');
    }
  };

  const handleExport = () => {
    try {
      const json = exportBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lifeos_backup.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast('Backup downloaded as lifeos_backup.json');
    } catch {
      onToast('Failed to export data');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await file.text();
      validateBackupJson(content);
      setPendingImportJson(content);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid backup JSON file');
    }
  };

  const copyShortcutUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onToast('Quick-log link copied to clipboard!');
    } catch {
      onToast('Could not access clipboard');
    }
  };

  const permissionLabel =
    permissionStatus === 'granted'
      ? 'Browser permission granted'
      : permissionStatus === 'denied'
        ? 'Browser alerts blocked — in-app toast fallback active'
        : permissionStatus === 'unsupported'
          ? 'In-app toast alerts active'
          : 'Permission not yet requested';

  return (
    <div className="px-4 pb-24 md:pb-12">
      <div className="mb-6 mt-5">
        <h1 className="text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
          Settings
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Notifications */}
        <div>
          <h2 className="mb-2 ml-1 text-xs font-semibold text-[#888]">Notifications</h2>
          <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E]">
            <div className="flex min-h-[60px] items-center justify-between p-4">
              <div className="flex items-center gap-3.5 pr-3">
                <Bell size={20} color="#BBB" />
                <div>
                  <div className="text-sm font-semibold text-white">Daily Reminder</div>
                  <div className="text-xs text-[#888]">{permissionLabel}</div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reminderEnabled}
                aria-label="Toggle daily reminder"
                onClick={handleToggleReminder}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  reminderEnabled ? 'bg-[#663399]' : 'bg-[#444]'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform ${
                    reminderEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {reminderEnabled && (
              <>
                <div className="h-px bg-[#2c2c2c]" />
                <div className="flex min-h-[60px] items-center justify-between p-4">
                  <div className="flex items-center gap-3.5">
                    <Clock size={20} color="#BBB" />
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Reminder Time
                      </div>
                      <div className="font-mono text-xs text-[#888] tabular-nums">
                        {reminderTime}
                      </div>
                    </div>
                  </div>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => handleTimeChange(e.target.value)}
                    aria-label="Reminder time"
                    className="min-h-[40px] rounded-lg border border-[#333] bg-[#121212] px-3 py-1 font-mono text-xs text-white tabular-nums outline-none focus:border-[#BB86FC]"
                  />
                </div>
              </>
            )}

            <div className="h-px bg-[#2c2c2c]" />
            <button
              type="button"
              onClick={handleTestNotification}
              className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3.5">
                <BellRing size={18} color="#BB86FC" />
                <span className="text-sm font-semibold text-white">
                  Send Test Notification
                </span>
              </div>
              <ChevronRight size={18} color="#666" />
            </button>

            <div className="h-px bg-[#2c2c2c]" />
            <button
              type="button"
              onClick={() => setTroubleshootOpen(true)}
              className="min-h-[44px] w-full py-3 text-center text-xs text-[#888] underline hover:text-white"
            >
              Not working?
            </button>
          </div>
        </div>

        {/* Data Management */}
        <div>
          <h2 className="mb-2 ml-1 text-xs font-semibold text-[#888]">Data Management</h2>
          <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E]">
            <button
              type="button"
              onClick={() => setArchivedOpen(true)}
              className="flex min-h-[60px] w-full items-center justify-between p-4 text-left transition hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3.5">
                <Archive size={20} color="#BBB" />
                <div>
                  <div className="text-sm font-semibold text-white">
                    Archived Trackers
                  </div>
                  <div className="text-xs text-[#888] tabular-nums">
                    {archivedTrackers.length === 0
                      ? 'No paused trackers'
                      : `${archivedTrackers.length} paused ${
                          archivedTrackers.length === 1 ? 'tracker' : 'trackers'
                        }`}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} color="#666" />
            </button>

            <div className="h-px bg-[#2c2c2c]" />

            <button
              type="button"
              onClick={handleExport}
              className="flex min-h-[60px] w-full items-center justify-between p-4 text-left transition hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3.5">
                <Download size={20} color="#BBB" />
                <div>
                  <div className="text-sm font-semibold text-white">Export Data</div>
                  <div className="text-xs text-[#888]">
                    Backup your trackers and logs to a JSON file
                  </div>
                </div>
              </div>
              <ChevronRight size={18} color="#666" />
            </button>

            <div className="h-px bg-[#2c2c2c]" />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[60px] w-full items-center justify-between p-4 text-left transition hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3.5">
                <Upload size={20} color="#BBB" />
                <div>
                  <div className="text-sm font-semibold text-white">Import Data</div>
                  <div className="text-xs text-[#888]">
                    Restore your data from a backup file
                  </div>
                </div>
              </div>
              <ChevronRight size={18} color="#666" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="hidden"
            />

            <div className="h-px bg-[#2c2c2c]" />

            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="flex min-h-[60px] w-full items-center justify-between p-4 text-left transition hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3.5">
                <Trash2 size={20} color="#CF6679" />
                <div>
                  <div className="text-sm font-semibold text-[#CF6679]">
                    Clear All Data
                  </div>
                  <div className="text-xs text-[#888]">
                    Permanently delete all trackers and logs
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Automation & Info */}
      <div className="mt-6">
        <h2 className="mb-2 ml-1 text-xs font-semibold text-[#888]">Automation & Info</h2>
        <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E]">
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="flex min-h-[60px] w-full items-center justify-between p-4 text-left transition hover:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3.5">
              <Link2 size={20} color="#BBB" />
              <div>
                <div className="text-sm font-semibold text-white">
                  Shortcuts / Quick Log Links
                </div>
                <div className="text-xs text-[#888]">
                  Automate logging with bookmarks or NFC tags
                </div>
              </div>
            </div>
            <ChevronRight size={18} color="#666" />
          </button>

          <div className="h-px bg-[#2c2c2c]" />

          <div className="flex min-h-[60px] items-center gap-3.5 p-4">
            <Info size={20} color="#BBB" />
            <div>
              <div className="text-sm font-semibold text-white">Version</div>
              <div className="font-mono text-xs text-[#888] tabular-nums">1.0.0</div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 flex items-center justify-center gap-2 text-xs text-[#666]">
        <Heart size={14} color="#BB86FC" />
        <span>Built for privacy and performance</span>
      </div>

      {/* Archived Trackers Modal */}
      {archivedOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setArchivedOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Archived Trackers</h2>
              <button
                type="button"
                onClick={() => setArchivedOpen(false)}
                aria-label="Close archived trackers"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-[#888] hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {archivedTrackers.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#777]">
                No archived trackers. Archiving a tracker hides it from daily check-ins
                while preserving your historical stats.
              </p>
            ) : (
              <div className="divide-y divide-[#2c2c2c]">
                {archivedTrackers.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TrackerIcon name={t.icon} size={22} color={t.color} />
                      <span className="truncate text-sm font-semibold text-white">
                        {t.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          restoreTracker(t.id);
                          onDataChanged();
                          onToast(`Restored "${t.name}"`);
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#663399] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7a42b3]"
                      >
                        <ArchiveRestore size={13} />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setArchivedToDelete(t)}
                        aria-label={`Delete ${t.name} permanently`}
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[#888] transition hover:bg-white/10 hover:text-[#CF6679]"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Permanent Delete Archived Tracker Confirmation */}
      <ConfirmDialog
        open={Boolean(archivedToDelete)}
        title="Delete Permanently"
        description={`This will permanently remove "${archivedToDelete?.name ?? ''}" and all its historical logs.`}
        confirmLabel="Delete Everything"
        destructive
        onCancel={() => setArchivedToDelete(null)}
        onConfirm={() => {
          if (archivedToDelete) {
            deleteTracker(archivedToDelete.id);
            setArchivedToDelete(null);
            onDataChanged();
            onToast('Tracker deleted permanently');
          }
        }}
      />

      {/* Import Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingImportJson)}
        title="Confirm Import"
        description="This will DELETE all current data and replace it with the backup. This cannot be undone."
        confirmLabel="Restore Data"
        destructive
        onCancel={() => setPendingImportJson(null)}
        onConfirm={() => {
          if (pendingImportJson) {
            try {
              const res = importBackupJson(pendingImportJson);
              setPendingImportJson(null);
              onDataChanged();
              onToast(`Restored ${res.trackerCount} trackers and ${res.logCount} logs`);
            } catch (err) {
              setPendingImportJson(null);
              onToast(err instanceof Error ? err.message : 'Failed to restore backup');
            }
          }
        }}
      />

      {/* Clear All Confirmation */}
      <ConfirmDialog
        open={confirmClearOpen}
        title="Danger: Clear All Data"
        description="Are you absolutely sure? This will permanently delete all trackers and logs."
        confirmLabel="Delete Everything"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearAllData();
          setConfirmClearOpen(false);
          onDataChanged();
          onToast('All data cleared');
        }}
      />

      {/* Notification Troubleshooting Modal */}
      <ConfirmDialog
        open={troubleshootOpen}
        title="Notification Troubleshooting"
        description={
          'Browser notifications depend on site permission:\n\n1. Click the lock/site-settings icon in your address bar.\n2. Allow Notifications for this site.\n3. Keep the LifeOS tab open so scheduled daily reminders fire on time (if blocked, LifeOS displays an in-app alert).'
        }
        confirmLabel="Got it"
        hideCancel
        onCancel={() => setTroubleshootOpen(false)}
        onConfirm={() => setTroubleshootOpen(false)}
      />

      {/* Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Shortcuts / Quick Log</h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close shortcuts"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-[#888] hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mb-5 rounded-xl border border-[#2c2c2c] bg-white/[0.04] p-3 text-xs leading-relaxed text-[#CCC]">
              Copy a quick-log URL to bookmark, pin, or write to an NFC tag. Opening the
              URL logs the tracker automatically (for booleans, use{' '}
              <span className="font-mono text-white">value=0</span> to clear).
            </div>

            {trackers.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#777]">
                Create a tracker first to generate quick-log links.
              </p>
            ) : (
              <div className="divide-y divide-[#2c2c2c]">
                {trackers.map((t) => {
                  const defaultValue =
                    t.type === 'scalar' ? '5' : t.type === 'text' ? 'Quick note' : '1';
                  const buttonLabel =
                    t.type === 'scalar'
                      ? 'Copy (5/10)'
                      : t.type === 'counter' || t.type === 'boolean'
                        ? 'Copy (+1)'
                        : 'Copy Note Link';
                  const quickUrl = `${window.location.origin}/?log=1&tracker=${encodeURIComponent(
                    t.name,
                  )}&value=${encodeURIComponent(defaultValue)}`;

                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <TrackerIcon name={t.icon} size={22} color={t.color} />
                        <span className="truncate text-sm font-semibold text-white">
                          {t.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyShortcutUrl(quickUrl)}
                        className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90"
                        style={{ backgroundColor: t.color }}
                      >
                        <Copy size={12} />
                        {buttonLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
