import React from 'react';

/**
 * AgmSettings
 * ───────────
 * Presentation component for the Settings tab.
 * Arranges workspace visual states in a touch-friendly list.
 */
export default function AgmSettings({ theme, toggleTheme, onLogout }) {
  return (
    <div className="agm-stack">
      <div className="content-card" style={{ padding: 'var(--sp-4)' }}>
        <div className="agm-section-header">
          <h4 className="agm-section-header__title">Workspace Settings</h4>
          <p className="agm-section-header__sub">
            Configure your visual theme preference and manage your active workspace session.
          </p>
        </div>

        <div className="agm-settings-section" style={{ marginTop: 'var(--sp-4)' }}>
          <div className="agm-setting-row" style={{ minHeight: 64 }}>
            <div style={{ flex: 1 }}>
              <span className="agm-setting-row__label">Visual Theme</span>
              <p className="agm-setting-row__value">
                {theme === 'light' ? 'Light Theme Canvas' : 'Dark obsidian Theme'}
              </p>
            </div>
            <button
              onClick={toggleTheme}
              className="agm-btn agm-btn--secondary"
              style={{ minHeight: 48, minWidth: 120 }}
            >
              Toggle Mode
            </button>
          </div>

          <div className="agm-setting-row" style={{ minHeight: 64 }}>
            <div>
              <span className="agm-setting-row__label">Your Workspace Role</span>
              <p className="agm-setting-row__value">Assistant General Manager (AGM)</p>
            </div>
          </div>

          <div className="agm-setting-row" style={{ minHeight: 64 }}>
            <div>
              <span className="agm-setting-row__label">Assigned Organization</span>
              <p className="agm-setting-row__value">Nova Lifespace Private Limited</p>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="agm-sign-out-btn"
            style={{ width: '100%', minHeight: 48, marginTop: 'var(--sp-5)' }}
          >
            Sign Out of Session
          </button>
        </div>
      </div>
    </div>
  );
}
