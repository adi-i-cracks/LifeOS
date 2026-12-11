import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkAndFireScheduledReminder,
  dispatchReminderNotification,
  getReminderSettings,
  saveReminderEnabled,
  saveReminderTime,
} from '@/services/reminders';

describe('reminders service', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists reminder toggle and time settings and guards retroactive same-day triggers', () => {
    const afternoon = new Date(2026, 11, 11, 15, 30, 0);

    saveReminderTime('09:00', afternoon);
    saveReminderEnabled(true, afternoon);

    expect(getReminderSettings()).toEqual({ enabled: true, time: '09:00' });

    const toast = vi.fn();
    // Should not fire retroactively today because 09:00 already passed at 15:30
    expect(checkAndFireScheduledReminder(toast, afternoon)).toBe(false);
    expect(toast).not.toHaveBeenCalled();

    // Rescheduling to a later time today (18:00) arms today's reminder
    saveReminderTime('18:00', afternoon);
    expect(checkAndFireScheduledReminder(toast, new Date(2026, 11, 11, 17, 59, 0))).toBe(
      false,
    );

    // Fires at or slightly after target time (e.g., 18:02 after browser timer throttling)
    expect(checkAndFireScheduledReminder(toast, new Date(2026, 11, 11, 18, 2, 0))).toBe(
      true,
    );
    expect(toast).toHaveBeenCalledTimes(1);

    // Deduplicates for the rest of the same calendar day
    expect(checkAndFireScheduledReminder(toast, new Date(2026, 11, 11, 19, 0, 0))).toBe(
      false,
    );
    expect(toast).toHaveBeenCalledTimes(1);

    // Fires again the next day at target time
    expect(checkAndFireScheduledReminder(toast, new Date(2026, 11, 12, 18, 0, 0))).toBe(
      true,
    );
    expect(toast).toHaveBeenCalledTimes(2);
  });

  it('falls back to in-app toast when browser notifications are unavailable', () => {
    const toast = vi.fn();
    const mode = dispatchReminderNotification('Test Title', 'Test Body', toast);
    expect(mode).toBe('toast');
    expect(toast).toHaveBeenCalledWith('Test Title — Test Body');
  });
});
