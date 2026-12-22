import React, { useState, useEffect } from 'react';
import { ViyaanLogo } from '../components/Logos';

const TABS = [
  ['dashboard',    'Dashboard'],
  ['performance',  'Performance'],
  ['team-entries', 'Team Entries'],
  ['members',      'Team Members'],
  ['profiles',     'Profiles'],
  ['settings',     'Settings'],
  ['sales-intelligence', 'Sales Intelligence'],
  ['meetings',       'Meetings'],
  ['reports',        'Reports'],
  ['operations',     'Manager Operations'],
];

/**
 * AgmWorkspaceLayout
 * ──────────────────
 * Shared shell for AGM Workspace.
 * Automatically adapts between a mobile-first bottom-nav layout
 * and a traditional desktop top-tab layout.
 */
export default function AgmWorkspaceLayout({ teamName, activeTab, setActiveTab, children }) {
  const [isMobile, setIsMobile] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth < 768 : false;
  });
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        setIsMoreOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isMobile) {
      setScrolled(false);
      return;
    }
    const handleScroll = (e) => {
      const target = e.target;
      if (target && target.classList && target.classList.contains('scroll-y')) {
        setScrolled(target.scrollTop > 40);
      }
    };
    window.addEventListener('scroll', handleScroll, true);
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [isMobile]);

  const selectMobileTab = (tabId) => {
    setActiveTab(tabId);
    setIsMoreOpen(false);
  };

  const isMoreActive = ['performance', 'profiles', 'settings', 'sales-intelligence', 'meetings', 'reports', 'operations'].includes(activeTab);

  return (
    <div className="agm-shell animate-fade-in">
      {/* Dynamic Header */}
      <header className={`agm-nav ${isMobile ? 'agm-nav--mobile' : ''} ${scrolled ? 'agm-nav--collapsed' : ''}`}>
        <div className="agm-nav__brand">
          <div className="agm-nav__logo-wrapper">
            <ViyaanLogo size={isMobile ? 24 : 36} />
          </div>
          {isMobile ? (
            <>
              <span className="agm-nav__title" style={{ fontSize: '13px' }}>Workspace</span>
              {teamName && <span className="agm-nav__badge" style={{ marginTop: 0 }}>{teamName}</span>}
            </>
          ) : (
            <div className="agm-nav__brand-info">
              <span className="agm-nav__title">AGM Workspace</span>
              {teamName && <span className="agm-nav__badge">{teamName}</span>}
            </div>
          )}
        </div>

        {/* Desktop Navigation Tabs (Hidden on Mobile) */}
        {!isMobile && <span className="agm-nav__context">Management command center</span>}
      </header>

      {/* Main Content Area */}
      <div className="agm-workspace-frame">
        {!isMobile && <aside className="agm-sidebar" aria-label="Workspace navigation">
          <div className="agm-sidebar__heading">Workspace</div>
          {TABS.map(([tabId, label]) => <button key={tabId} className={`agm-sidebar__item ${activeTab === tabId ? 'agm-sidebar__item--active' : ''}`} onClick={() => setActiveTab(tabId)}><span className="agm-sidebar__dot" />{label}</button>)}
          <div className="agm-sidebar__attribution">Technology by Viyaan AI<br />Client workspace: Nova Life Space</div>
        </aside>}
        <main className="agm-workspace-main"><div className="agm-stack">{children}</div></main>
      </div>

      {/* Mobile Bottom Navigation (Hidden on Desktop) */}
      {isMobile && (
        <>
          <nav className="agm-mobile-bottom-nav" aria-label="Mobile workspace navigation">
            <button
              className={`agm-mobile-bottom-nav-item ${activeTab === 'dashboard' ? 'agm-mobile-bottom-nav-item--active' : ''}`}
              onClick={() => selectMobileTab('dashboard')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="9" />
                <rect x="14" y="3" width="7" height="5" />
                <rect x="14" y="12" width="7" height="9" />
                <rect x="3" y="16" width="7" height="5" />
              </svg>
              <span>Dashboard</span>
            </button>

            <button
              className={`agm-mobile-bottom-nav-item ${activeTab === 'team-entries' ? 'agm-mobile-bottom-nav-item--active' : ''}`}
              onClick={() => selectMobileTab('team-entries')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              <span>Entries</span>
            </button>

            <button
              className={`agm-mobile-bottom-nav-item ${activeTab === 'members' ? 'agm-mobile-bottom-nav-item--active' : ''}`}
              onClick={() => selectMobileTab('members')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              </svg>
              <span>Members</span>
            </button>

            <button
              className={`agm-mobile-bottom-nav-item ${isMoreActive ? 'agm-mobile-bottom-nav-item--active' : ''}`}
              onClick={() => setIsMoreOpen(true)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="19" cy="12" r="1.5" />
                <circle cx="5" cy="12" r="1.5" />
              </svg>
              <span>More</span>
            </button>
          </nav>

          {/* More Overlay Bottom Sheet */}
          {isMoreOpen && (
            <div className="agm-mobile-more-backdrop animate-fade-in" onClick={() => setIsMoreOpen(false)}>
              <div className="agm-mobile-more-drawer animate-slide-up" onClick={(e) => e.stopPropagation()}>
                <span className="agm-mobile-more-title">More Workspace Options</span>
                <div className="agm-mobile-more-list">
                  <button
                    className={`agm-mobile-more-option ${activeTab === 'performance' ? 'agm-tab-btn--active' : ''}`}
                    onClick={() => selectMobileTab('performance')}
                  >
                    <span className="agm-mobile-more-option-icon">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                      </svg>
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 800 }}>Performance Summary</div>
                      <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Analyze sales efficiency and overall metrics</div>
                    </div>
                  </button>

                  <button className={`agm-mobile-more-option ${activeTab === 'sales-intelligence' ? 'agm-tab-btn--active' : ''}`} onClick={() => selectMobileTab('sales-intelligence')}>
                    <span className="agm-mobile-more-option-icon">↗</span><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 800 }}>Sales Intelligence</div><div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Import reports and review verified metrics</div></div>
                  </button>

                  <button className={`agm-mobile-more-option ${activeTab === 'meetings' ? 'agm-tab-btn--active' : ''}`} onClick={() => selectMobileTab('meetings')}>
                    <span className="agm-mobile-more-option-icon">✓</span><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 800 }}>Meeting Command Center</div><div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Prepare meetings and track actions</div></div>
                  </button>

                  <button className={`agm-mobile-more-option ${activeTab === 'reports' ? 'agm-tab-btn--active' : ''}`} onClick={() => selectMobileTab('reports')}>
                    <span className="agm-mobile-more-option-icon">▤</span><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 800 }}>Reports & Exports</div><div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Download filtered business reports</div></div>
                  </button>

                  <button className={`agm-mobile-more-option ${activeTab === 'operations' ? 'agm-tab-btn--active' : ''}`} onClick={() => selectMobileTab('operations')}>
                    <span className="agm-mobile-more-option-icon">⌁</span><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 800 }}>Manager Operations</div><div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Monitor team execution and follow-ups</div></div>
                  </button>

                  <button
                    className={`agm-mobile-more-option ${activeTab === 'profiles' ? 'agm-tab-btn--active' : ''}`}
                    onClick={() => selectMobileTab('profiles')}
                  >
                    <span className="agm-mobile-more-option-icon">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="7" />
                        <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
                      </svg>
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 800 }}>Professional Profiles</div>
                      <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Review capability profiles of team members</div>
                    </div>
                  </button>

                  <button
                    className={`agm-mobile-more-option ${activeTab === 'settings' ? 'agm-tab-btn--active' : ''}`}
                    onClick={() => selectMobileTab('settings')}
                  >
                    <span className="agm-mobile-more-option-icon">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                      </svg>
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 800 }}>Workspace Settings</div>
                      <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Configure visual themes and user session</div>
                    </div>
                  </button>

                  <a
                    href="https://nova-property-explorer.onrender.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="agm-mobile-more-option"
                    style={{ textDecoration: 'none', color: 'inherit' }}
                  >
                    <span className="agm-mobile-more-option-icon" style={{ color: 'var(--accent-secondary)' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
                        <line x1="9" y1="3" x2="9" y2="18" />
                        <line x1="15" y1="6" x2="15" y2="21" />
                      </svg>
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>Plot Explorer</span>
                        <span className="agm-badge agm-badge--completed" style={{ fontSize: 8 }}>Live</span>
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 400 }}>Interactive master layouts and plot inventory</div>
                    </div>
                    <span style={{ fontSize: 12, opacity: 0.6 }}>↗</span>
                  </a>
                </div>
                <button className="agm-btn agm-btn--secondary agm-mobile-more-close" onClick={() => setIsMoreOpen(false)}>
                  Close Menu
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
