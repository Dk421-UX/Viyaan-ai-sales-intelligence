import React, { lazy, Suspense, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { SalesProvider } from './context/SalesContext';
import { AIProvider } from './context/AIContext';
import Authentication from './views/Authentication';
import { ViyaanLogo, NovaLogo } from './components/Logos';
import { apiRequest, clearEmployeeSession, getEmployeeSession } from './lib/api';
import './styles/design-tokens.css';

// Workspace screens are intentionally split from the authentication shell. This
// lets a user reach a usable login page without downloading dashboards, charts,
// administration, and customer tooling that they may never open.
const HomeWorkspace = lazy(() => import('./views/HomeWorkspace'));
const ConversationTimeline = lazy(() => import('./views/ConversationTimeline'));
const Settings = lazy(() => import('./views/Settings'));
const AdminControlCenter = lazy(() => import('./views/AdminControlCenter'));
const ConversationPage = lazy(() => import('./views/ConversationPage'));
const CustomerPage = lazy(() => import('./views/CustomerPage'));
const CustomerDirectory = lazy(() => import('./views/CustomerDirectory'));
const TaskDirectory = lazy(() => import('./views/TaskDirectory'));
const ProfessionalProfile = lazy(() => import('./views/ProfessionalProfile'));
const PerformanceDashboard = lazy(() => import('./views/PerformanceDashboard'));
const EmployeeTeamSelection = lazy(() => import('./components/EmployeeTeamSelection'));
const AgmWorkspace = lazy(() => import('./views/AgmWorkspace'));
const CustomerPulsePublicPage = lazy(() => import('./customer-pulse/CustomerPulsePublicPage'));
const SalesIntelligence = lazy(() => import('./views/SalesIntelligence'));

function WorkspaceLoadingFallback() {
  return (
    <div aria-live="polite" aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <div className="content-card" style={{ minHeight: 92, background: 'var(--bg-surface)' }}>
        <strong style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-primary)' }}>Loading workspace…</strong>
        <p style={{ marginTop: 6, fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}>Preparing the selected module.</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 'var(--sp-3)' }}>
        {[1, 2, 3].map((item) => <div key={item} className="content-card" style={{ minHeight: 116, background: 'var(--bg-surface)' }} />)}
      </div>
    </div>
  );
}

function MainAppShell() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return !!getEmployeeSession() && (!!localStorage.getItem('viyaan_auth_token') || !!sessionStorage.getItem('viyaan_auth_token'));
  });

  const [adminRouteActive, setAdminRouteActive] = useState(() => {
    return window.location.pathname === '/admin' || window.location.hash === '#/admin';
  });

  React.useEffect(() => {
    const handleLocationChange = () => {
      setAdminRouteActive(window.location.pathname === '/admin' || window.location.hash === '#/admin');
    };
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  // Auto-logout when the backend returns 401 (expired or invalid session)
  React.useEffect(() => {
    const handleUnauthorized = () => {
      handleLogout();
    };
    window.addEventListener('viyaan:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('viyaan:unauthorized', handleUnauthorized);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const session = getEmployeeSession();
  const loginType = sessionStorage.getItem('viyaan_login_type') || localStorage.getItem('viyaan_login_type') || 'employee';
  const isManagerMode = loginType === 'admin';
  const isAgmMode = loginType === 'manager';
  const [profileStatusLoading, setProfileStatusLoading] = useState(false);
  const [professionalProfileCompleted, setProfessionalProfileCompleted] = useState(true);
  const [agmTeamAssigned, setAgmTeamAssigned] = useState(true);

  // Navigation states: 'home' | 'timeline' | 'search' | 'settings' | 'admin' | 'new-analysis' | 'customer-profile'
  const [activeTab, setActiveTab] = useState(() => {
    if (isManagerMode) return 'admin';
    if (isAgmMode) return 'agm';
    return 'home';
  });
  
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [selectedConversation, setSelectedConversation] = useState(null);

  const handleLoginSuccess = () => {
    setIsLoggedIn(true);
    const updatedLoginType = sessionStorage.getItem('viyaan_login_type') || localStorage.getItem('viyaan_login_type') || 'employee';
    if (updatedLoginType === 'admin') {
      setActiveTab('admin');
    } else if (updatedLoginType === 'manager') {
      setActiveTab('agm');
    } else {
      setActiveTab('home');
    }
    setAdminRouteActive(window.location.pathname === '/admin' || window.location.hash === '#/admin');
    window.dispatchEvent(new Event('viyaan:login'));
  };

  React.useEffect(() => {
    if (!isLoggedIn || isManagerMode || isAgmMode) {
      setProfessionalProfileCompleted(true);
      setAgmTeamAssigned(true);
      return;
    }
    let active = true;
    setProfileStatusLoading(true);
    apiRequest('/professional-profile/status')
      .then((status) => {
        if (active) {
          setProfessionalProfileCompleted(Boolean(status?.professionalProfileCompleted));
          setAgmTeamAssigned(Boolean(status?.agmTeamId));
        }
      })
      .catch(() => {
        if (active) {
          setProfessionalProfileCompleted(true);
          setAgmTeamAssigned(true);
        }
      })
      .finally(() => {
        if (active) setProfileStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isLoggedIn, isManagerMode]);

  const handleLogout = () => {
    clearEmployeeSession();
    localStorage.removeItem('viyaan_login_type');
    sessionStorage.removeItem('viyaan_login_type');
    if (window.location.pathname === '/admin') {
      window.history.pushState(null, '', '/');
    }
    window.location.hash = '';
    setIsLoggedIn(false);
    setActiveTab('home');
  };

  if (!isLoggedIn || (adminRouteActive && !isManagerMode)) {
    return (
      <div className="app-viewport animate-fade-in">
        <Authentication onLoginSuccess={handleLoginSuccess} />
      </div>
    );
  }

  if (!isManagerMode && profileStatusLoading) {
    return (
      <div className="app-viewport animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
        <main className="scroll-y" style={{ flex: 1, padding: 'var(--sp-5)', background: 'var(--bg-app)' }}>
          <div className="content-card" style={{ background: 'var(--bg-surface)' }}>
            <h1 style={{ fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--text-primary)' }}>Professional Profile</h1>
            <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>Checking profile status...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!isManagerMode && !professionalProfileCompleted) {
    return (
      <div className="app-viewport animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
        <main className="scroll-y" style={{ flex: 1, padding: 'var(--sp-5)', background: 'var(--bg-app)' }}>
          <ProfessionalProfile
            mode="onboarding"
            onComplete={() => {
              setProfessionalProfileCompleted(true);
            }}
          />
        </main>
      </div>
    );
  }

  if (!isManagerMode && !agmTeamAssigned) {
    return (
      <div className="app-viewport animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
        <main className="scroll-y" style={{ flex: 1, padding: 'var(--sp-5)', background: 'var(--bg-app)' }}>
          <EmployeeTeamSelection
            onComplete={() => {
              setAgmTeamAssigned(true);
              setActiveTab('home');
            }}
          />
        </main>
      </div>
    );
  }

  const renderContent = () => {
    if (isManagerMode) {
      return <AdminControlCenter onLogout={handleLogout} />;
    }
    if (isAgmMode) {
      if (activeTab === 'sales-intelligence') return <SalesIntelligence />;
      return <AgmWorkspace onLogout={handleLogout} />;
    }

    switch (activeTab) {
      case 'home':
        return (
          <HomeWorkspace 
            onStartAnalysis={() => {
              setSelectedConversation(null);
              setActiveTab('new-interaction');
            }} 
            onOpenCustomer={(id) => {
              setSelectedCustomerId(id);
              setActiveTab('customer-profile');
            }}
            onOpenConversation={(c) => {
              setSelectedConversation(c);
              setActiveTab('new-interaction');
            }}
          />
        );
      case 'customers':
        return (
          <CustomerDirectory 
            onOpenCustomer={(id) => {
              setSelectedCustomerId(id);
              setActiveTab('customer-profile');
            }}
          />
        );
      case 'new-interaction':
        return (
          <ConversationPage 
            preloadedConversation={selectedConversation} 
            onBack={() => {
              setSelectedConversation(null);
              setActiveTab('home');
            }} 
          />
        );
      case 'customer-profile':
        return (
          <CustomerPage 
            customerId={selectedCustomerId} 
            onBack={() => {
              setSelectedCustomerId(null);
              setActiveTab('customers');
            }} 
            onOpenConversation={(c) => {
              setSelectedConversation(c);
              setActiveTab('new-interaction');
            }}
          />
        );
      case 'tasks':
        return <TaskDirectory />;
      case 'timeline':
        return <ConversationTimeline />;
      case 'settings':
        return <Settings onLogout={handleLogout} onOpenProfessionalProfile={() => setActiveTab('professional-profile')} />;
      case 'professional-profile':
        return <ProfessionalProfile onCancel={() => setActiveTab('settings')} />;
      case 'performance':
        return <PerformanceDashboard />;
      case 'sales-intelligence':
        return <SalesIntelligence />;
      default:
        return <HomeWorkspace />;
    }
  };

  return (
    <div className={`app-viewport animate-fade-in ${isAgmMode ? 'agm-mode' : ''}`} style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Top Header - Unified Branding Hierarchy */}
      <header className="app-header" style={{
        padding: 'var(--sp-4) var(--sp-4)',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-surface)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        zIndex: 5,
        gap: 'var(--sp-2)'
      }}>
        {/* Viyaan AI Primary Branding */}
        <div 
          style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: !isManagerMode ? 'pointer' : 'default' }}
          onClick={() => {
            if (!isManagerMode) {
              setSelectedCustomerId(null);
              setSelectedConversation(null);
              setActiveTab('home');
            }
          }}
        >
          <ViyaanLogo size={48} />
          <div>
            <h3 style={{ fontSize: 'var(--fs-sm)', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
              Viyaan AI
            </h3>
            <span style={{ fontSize: '9px', color: 'var(--text-tertiary)', display: 'block', whiteSpace: 'nowrap' }}>
              Sales Operating System
            </span>
          </div>
        </div>

        {/* Nova Lifespace Branding (Secondary) */}
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'flex-end', 
          gap: '2px',
          flexShrink: 0
        }}>
          <span style={{ 
            fontSize: '7.5px', 
            fontWeight: 700, 
            textTransform: 'uppercase', 
            letterSpacing: '0.08em', 
            color: 'var(--text-tertiary)' 
          }}>
            {isManagerMode ? 'Admin Portal' : 'Nova Lifespace Workspace'}
          </span>
          <NovaLogo height={36} />
        </div>
      </header>

      {/* Main Content scrollable viewport */}
      <main className="scroll-y" style={{ flex: 1, padding: 'var(--sp-5)', background: 'var(--bg-app)' }}>
        <Suspense fallback={<WorkspaceLoadingFallback />}>
          {renderContent()}
        </Suspense>
      </main>

      {/* Bottom Navigation Tabs - Only for standard employees */}
      {!isManagerMode && !isAgmMode && (
        <nav className="bottom-nav" style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', height: '64px', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}>
          <button 
            onClick={() => {
              setSelectedCustomerId(null);
              setSelectedConversation(null);
              setActiveTab('home');
            }}
            className={`nav-tab ${activeTab === 'home' ? 'active' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === 'home' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
              <polyline points="9 22 9 12 15 12 15 22"></polyline>
            </svg>
            <span style={{ fontSize: '9px', fontWeight: 700 }}>Dashboard</span>
          </button>

          <button 
            onClick={() => {
              setSelectedCustomerId(null);
              setSelectedConversation(null);
              setActiveTab('customers');
            }}
            className={`nav-tab ${(activeTab === 'customers' || activeTab === 'customer-profile') ? 'active' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', cursor: 'pointer', color: (activeTab === 'customers' || activeTab === 'customer-profile') ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            <span style={{ fontSize: '9px', fontWeight: 700 }}>Customers</span>
          </button>

          <button 
            onClick={() => {
              setSelectedConversation(null);
              setActiveTab('new-interaction');
            }}
            className={`nav-tab ${activeTab === 'new-interaction' ? 'active' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === 'new-interaction' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="12" y1="8" x2="12" y2="16"></line>
              <line x1="8" y1="12" x2="16" y2="12"></line>
            </svg>
            <span style={{ fontSize: '9px', fontWeight: 700 }}>Activity</span>
          </button>

          <button 
            onClick={() => setActiveTab('tasks')}
            className={`nav-tab ${activeTab === 'tasks' ? 'active' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === 'tasks' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="9 11 12 14 22 4"></polyline>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
            </svg>
            <span style={{ fontSize: '9px', fontWeight: 700 }}>Tasks</span>
          </button>

          <button 
            onClick={() => setActiveTab('timeline')}
            className={`nav-tab ${activeTab === 'timeline' ? 'active' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === 'timeline' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
            <span style={{ fontSize: '9px', fontWeight: 700 }}>Timeline</span>
          </button>

          <button 
            onClick={() => setActiveTab('performance')}
            className={`nav-tab ${activeTab === 'performance' ? 'active' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === 'performance' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="18" y1="20" x2="18" y2="10"></line>
              <line x1="12" y1="20" x2="12" y2="4"></line>
              <line x1="6" y1="20" x2="6" y2="14"></line>
            </svg>
            <span style={{ fontSize: '9px', fontWeight: 700 }}>Performance</span>
          </button>

          <button 
            onClick={() => setActiveTab('settings')}
            className={`nav-tab ${activeTab === 'settings' ? 'active' : ''}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === 'settings' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
            <span style={{ fontSize: '9px', fontWeight: 700 }}>Settings</span>
          </button>
        </nav>
      )}
    </div>
  );
}

export default function App() {
  const customerPulseMatch = window.location.pathname.match(/^\/customer-pulse\/([^/]+)$/);

  return (
    <ThemeProvider>
      <SalesProvider>
        <AIProvider>
          <Suspense fallback={<WorkspaceLoadingFallback />}>
            {customerPulseMatch ? (
              <CustomerPulsePublicPage token={decodeURIComponent(customerPulseMatch[1])} />
            ) : (
              <MainAppShell />
            )}
          </Suspense>
        </AIProvider>
      </SalesProvider>
    </ThemeProvider>
  );
}
