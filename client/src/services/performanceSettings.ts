/**
 * Performance & Graphics Quality settings for IRIS BOMBER.
 * Allows switching between Balanced (smooth low-RAM default), Lite (lowest RAM/GPU),
 * and High (full animated RGB & extra particles).
 */

export type GraphicsQuality = 'lite' | 'balanced' | 'high';

export interface PerformanceSettings {
  quality: GraphicsQuality;
  fpsLimit: 0 | 30 | 60; // 0 = uncapped monitor refresh, 60 = smooth standard, 30 = power saver
}

const STORAGE_KEY = 'iris_bomber_perf_settings';

const DEFAULT_SETTINGS: PerformanceSettings = {
  quality: 'balanced',
  fpsLimit: 60,
};

let currentSettings: PerformanceSettings | null = null;
const listeners = new Set<(s: PerformanceSettings) => void>();

export function getPerformanceSettings(): PerformanceSettings {
  if (currentSettings) return currentSettings;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PerformanceSettings>;
      const quality: GraphicsQuality =
        parsed.quality === 'lite' || parsed.quality === 'balanced' || parsed.quality === 'high'
          ? parsed.quality
          : DEFAULT_SETTINGS.quality;
      const fpsLimit: 0 | 30 | 60 =
        parsed.fpsLimit === 0 || parsed.fpsLimit === 30 || parsed.fpsLimit === 60
          ? parsed.fpsLimit
          : DEFAULT_SETTINGS.fpsLimit;
      currentSettings = { quality, fpsLimit };
      return currentSettings;
    }
  } catch {
    // ignore storage errors
  }
  currentSettings = { ...DEFAULT_SETTINGS };
  return currentSettings;
}

export function applyPerformanceSettings(next: PerformanceSettings): void {
  currentSettings = { ...next };
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('perf-lite', next.quality === 'lite');
    document.body.classList.toggle('perf-balanced', next.quality === 'balanced');
    document.body.classList.toggle('perf-high', next.quality === 'high');
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSettings));
  } catch {
    // ignore storage errors
  }
  for (const cb of listeners) {
    cb(currentSettings);
  }
}

export function subscribePerformanceSettings(cb: (s: PerformanceSettings) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
