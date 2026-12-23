/**
 * UI Theme preference storage ('dark' = Classic Cyber RGB, 'bright' = Bright Arcade Sky).
 * Switching back to 'dark' restores the original Cyber RGB theme 100%.
 */

export type UiThemeId = 'dark' | 'bright';

const STORAGE_KEY = 'iris_bomber_ui_theme';

export function getSavedUiTheme(): UiThemeId {
  try {
    const val = localStorage.getItem(STORAGE_KEY) as UiThemeId | null;
    if (val === 'dark' || val === 'bright') return val;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function applyUiTheme(theme: UiThemeId): void {
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('theme-bright', theme === 'bright');
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}
