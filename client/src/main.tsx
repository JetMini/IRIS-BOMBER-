import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { LandscapeGuard } from './components/LandscapeGuard';
import { LanguageProvider } from './i18n/LanguageContext';
import { applyUiTheme, getSavedUiTheme } from './services/themeSettings';
import { applyPerformanceSettings, getPerformanceSettings } from './services/performanceSettings';
import './styles/index.css';
import './styles/rgb-lobby.css';
import './styles/theme-bright.css';

applyUiTheme(getSavedUiTheme());
applyPerformanceSettings(getPerformanceSettings());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider>
      <LandscapeGuard />
      <App />
    </LanguageProvider>
  </React.StrictMode>
);
