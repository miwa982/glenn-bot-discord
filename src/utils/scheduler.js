import { getVietnamTimeParts } from './time.js';

/**
 * Lightweight GMT+7 (Asia/Bangkok) scheduler with a short grace window and daily deduplication.
 */
export class VietnamScheduler {
  constructor({ jobs = [], now = () => Date.now(), intervalMs = 20_000, graceMinutes = 5 } = {}) {
    this.jobs = jobs;
    this.now = now;
    this.intervalMs = intervalMs;
    this.graceMinutes = graceMinutes;
    this.firedKeys = new Set();
    this.timer = null;
  }

  async tick() {
    const parts = getVietnamTimeParts(this.now());
    const dateKey = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;

    for (const job of this.jobs) {
      if (
        parts.hour !== job.hour ||
        parts.minute < job.minute ||
        parts.minute >= job.minute + this.graceMinutes
      ) {
        continue;
      }

      const key = `${job.id}:${dateKey}`;
      if (this.firedKeys.has(key)) continue;

      this.firedKeys.add(key);
      if (this.firedKeys.size > 200) {
        const oldest = this.firedKeys.values().next().value;
        this.firedKeys.delete(oldest);
      }

      try {
        await job.run({ ...parts, dateKey });
      } catch (error) {
        console.error(`[Scheduler] Lỗi khi chạy job ${job.id}:`, error);
      }
    }
  }

  start() {
    if (this.timer) return;
    void this.tick();
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
  }
}
