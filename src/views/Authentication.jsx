import React, { useMemo, useState, useEffect } from 'react';
import { ViyaanLogo, NovaLogo } from '../components/Logos';
import { API_BASE_URL, getEmployeeSession, persistEmployeeSession } from '../lib/api';

const EMPLOYEE_POSITIONS = [
  'Sales Manager',
  'AGM'
];

// fetch() rejects with a TypeError ("Failed to fetch") when the API server is
// unreachable (not running, wrong URL, or blocked by CORS). Turn that into an
// actionable message instead of the raw browser error.
function describeLoginError(err, fallback) {
  if (err instanceof TypeError && /failed to fetch|networkerror|load failed/i.test(err.message || '')) {
    return `Unable to reach the Viyaan API server (${API_BASE_URL}). Please make sure the backend is running and try again.`;
  }
  return err?.message || fallback;
}

function getOrCreateDeviceId() {
  const existing = localStorage.getItem('viyaan_device_id');
  if (existing) return existing;
  const id = `device_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem('viyaan_device_id', id);
  return id;
}

export default function Authentication({ onLoginSuccess }) {
  const savedSession = useMemo(() => getEmployeeSession(), []);
  
  // mode: 'employee' | 'admin' | 'admin-setup' | 'select_profile'
  const [mode, setMode] = useState(() => {
    return window.location.pathname === '/admin' || window.location.hash === '#/admin' ? 'admin' : 'employee';
  });

  // Employee Login States
  const [name, setName] = useState(savedSession?.employee?.name || '');
  const [position, setPosition] = useState(EMPLOYEE_POSITIONS[0]);
  const [department, setDepartment] = useState(savedSession?.employee?.department || '');
  const [office, setOffice] = useState(savedSession?.employee?.office || '');
  const [profilesList, setProfilesList] = useState([]);
  const [rememberDevice, setRememberDevice] = useState(() => localStorage.getItem('viyaan_remember_device') !== 'false');
  
  // Admin Login States
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  
  // Admin Setup States
  const [companyName, setCompanyName] = useState('');
  const [brandColorPrimary, setBrandColorPrimary] = useState('#E31C25');
  const [brandColorSecondary, setBrandColorSecondary] = useState('#0A2E5C');

  const [entryState, setEntryState] = useState('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleFastLogin = () => {
    if (!savedSession?.accessToken) return;
    const savedRole = savedSession.employee?.role;
    const storage = localStorage.getItem('viyaan_remember_device') !== 'false' ? localStorage : sessionStorage;
    const loginType = savedRole === 'manager' ? 'manager' : ['admin', 'owner'].includes(savedRole) ? 'admin' : 'employee';
    storage.setItem('viyaan_login_type', loginType);
    persistEmployeeSession(savedSession, localStorage.getItem('viyaan_remember_device') !== 'false');
    onLoginSuccess();
  };

  // Keyboard shortcut listener for hidden Admin portal (Ctrl+Shift+A)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        window.history.pushState(null, '', '/admin');
        setMode('admin');
        setErrorMsg('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const handleLocationChange = () => {
      if (window.location.pathname === '/admin' || window.location.hash === '#/admin') {
        setMode('admin');
        setErrorMsg('');
      } else {
        setMode('employee');
        setErrorMsg('');
      }
    };
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  const handleEmployeeLogin = async (event, selectedEmployeeId = undefined, forceCreate = false) => {
    if (event) event.preventDefault();
    setErrorMsg('');

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMsg('Enter your employee name to continue.');
      return;
    }

    setEntryState('loading');
    try {
      const res = await fetch(`${API_BASE_URL}/employees/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          position,
          department: department.trim() || undefined,
          office: office.trim() || undefined,
          deviceId: rememberDevice ? getOrCreateDeviceId() : undefined,
          employeeId: selectedEmployeeId,
          forceCreate
        })
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error?.message || json.message || 'Authentication failed.');
      }

      if (json.data.status === 'multiple_matches') {
        setProfilesList(json.data.profiles);
        setMode('select_profile');
        setEntryState('idle');
        return;
      }

      // Success
      const storage = rememberDevice ? localStorage : sessionStorage;
      
      // Clear other storage to avoid conflict
      const otherStorage = rememberDevice ? sessionStorage : localStorage;
      otherStorage.removeItem('viyaan_remember_device');
      otherStorage.removeItem('viyaan_login_type');

      storage.setItem('viyaan_remember_device', rememberDevice ? 'true' : 'false');
      const loginType = json.data.employee?.role === 'manager' ? 'manager' : ['admin', 'owner'].includes(json.data.employee?.role) ? 'admin' : 'employee';
      storage.setItem('viyaan_login_type', loginType);
      persistEmployeeSession(json.data, rememberDevice);
      onLoginSuccess();
    } catch (err) {
      setEntryState('idle');
      setErrorMsg(describeLoginError(err, 'Login failed. Please verify inputs.'));
    }
  };

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    setErrorMsg('');

    if (!adminUser.trim() || !adminPass.trim()) {
      setErrorMsg('Enter administrator username and password.');
      return;
    }

    setEntryState('loading');
    try {
      const res = await fetch(`${API_BASE_URL}/admin-public/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUser.trim(),
          password: adminPass.trim()
        })
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error?.message || json.message || 'Admin authentication failed.');
      }

      if (json.data.setupRequired) {
        setMode('admin-setup');
        setEntryState('idle');
        return;
      }

      sessionStorage.setItem('viyaan_login_type', 'admin');
      
      // Store a minimal mock employee session for admin role verification
      const adminSession = {
        accessToken: json.data.token,
        workspace: { id: json.data.workspaceId, name: 'System Workspace' },
        employee: { id: '00000000-0000-0000-0000-000000000000', name: 'Admin', role: 'admin' }
      };
      persistEmployeeSession(adminSession, false);

      onLoginSuccess();
    } catch (err) {
      setEntryState('idle');
      setErrorMsg(describeLoginError(err, 'Admin login failed.'));
    }
  };

  const handleAdminSetup = async (event) => {
    event.preventDefault();
    setErrorMsg('');

    const trimmedCompany = companyName.trim();
    if (!trimmedCompany) {
      setErrorMsg('Enter the company name.');
      return;
    }

    setEntryState('loading');
    try {
      const res = await fetch(`${API_BASE_URL}/admin-public/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: trimmedCompany,
          brandColorPrimary,
          brandColorSecondary
        })
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error?.message || json.message || 'Setup failed.');
      }

      sessionStorage.setItem('viyaan_login_type', 'admin');

      const adminSession = {
        accessToken: json.data.token,
        workspace: { id: json.data.workspaceId, name: trimmedCompany },
        employee: { id: '00000000-0000-0000-0000-000000000000', name: 'Admin', role: 'admin' }
      };
      persistEmployeeSession(adminSession, false);

      onLoginSuccess();
    } catch (err) {
      setEntryState('idle');
      setErrorMsg(describeLoginError(err, 'Setup failed.'));
    }
  };

  return (
    <div style={shellStyle}>
      <div style={brandBlockStyle}>
        <ViyaanLogo size={120} />
        <div style={{ textAlign: 'center' }}>
          <h1 style={titleStyle}>Viyaan AI</h1>
          <p style={subtitleStyle}>Sales Operating System</p>
        </div>
      </div>

      {mode === 'employee' && (
        <form onSubmit={(e) => handleEmployeeLogin(e)} style={formStyle}>
          <div style={headerSectionStyle}>
            <h2 style={modeTitleStyle}>Employee Login</h2>
            <p style={modeSubStyle}>Enter your details to open your workspace.</p>
          </div>

          {errorMsg && <div style={messageStyle}>{errorMsg}</div>}

          {savedSession?.employee?.name && (
            <button type="button" onClick={handleFastLogin} style={fastLoginStyle}>
              Continue as {savedSession.employee.name}
              <span>{savedSession.employee.employee_code || savedSession.employee.position || 'Saved employee profile'}</span>
            </button>
          )}

          <label style={labelStyle}>
            Name
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter your full name"
              autoComplete="name"
              required
              style={inputStyle}
            />
          </label>

          <label style={labelStyle}>
            Designation / Role
            <select
              value={position}
              onChange={(event) => setPosition(event.target.value)}
              style={inputStyle}
            >
              {EMPLOYEE_POSITIONS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>

          <label style={labelStyle}>
            Department (optional)
            <input
              type="text"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              placeholder="e.g. Sales, CRM, Marketing"
              style={inputStyle}
            />
          </label>

          <label style={labelStyle}>
            Branch Office (optional)
            <input
              type="text"
              value={office}
              onChange={(event) => setOffice(event.target.value)}
              placeholder="e.g. Head Office, OMR"
              style={inputStyle}
            />
          </label>

          <label style={checkboxStyle}>
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(event) => setRememberDevice(event.target.checked)}
            />
            Remember this device for fast login
          </label>

          <button type="submit" disabled={entryState === 'loading'} style={primaryButtonStyle}>
            {entryState === 'loading' ? 'Verifying Workspace...' : 'Open Workspace'}
          </button>
        </form>
      )}

      {mode === 'select_profile' && (
        <div style={formStyle}>
          <div style={headerSectionStyle}>
            <h2 style={modeTitleStyle}>Verify Profile</h2>
            <p style={modeSubStyle}>Multiple employees found with this name. Select your profile to load your workspace.</p>
          </div>

          {errorMsg && <div style={messageStyle}>{errorMsg}</div>}

          <div style={profileGridStyle}>
            {profilesList.map((profile) => {
              const formatLastLogin = (ts) => {
                if (!ts) return 'Never';
                const d = new Date(ts);
                const now = new Date();
                const isToday = d.getDate() === now.getDate() && 
                                d.getMonth() === now.getMonth() && 
                                d.getFullYear() === now.getFullYear();
                const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return isToday ? `Today ${timeStr}` : `${d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })} ${timeStr}`;
              };

              return (
                <div 
                  key={profile.id} 
                  onClick={(e) => handleEmployeeLogin(null, profile.id)}
                  style={{
                    ...profileCardStyle,
                    border: '1px solid var(--border-strong)',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    position: 'relative'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center', width: '100%' }}>
                    <div style={{ fontWeight: 800, fontSize: '15px', color: 'var(--text-primary)' }}>{profile.name}</div>
                    <span style={{ 
                      fontSize: '9px', 
                      fontWeight: 700, 
                      padding: '2px 6px', 
                      borderRadius: '4px',
                      background: 'rgba(16, 185, 129, 0.1)', 
                      color: 'var(--status-success)',
                      marginLeft: 'auto'
                    }}>
                      {profile.status ? profile.status.toUpperCase() : 'ACTIVE'}
                    </span>
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Employee Code: <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-primary)' }}>{profile.employee_code || ('EMP-' + profile.id.slice(0, 6).toUpperCase())}</span>
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {profile.designation}
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {profile.department} Department
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {profile.branch}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'between', fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px', borderTop: '1px solid var(--border-subtle)', paddingTop: '6px' }}>
                    <span>Joined: {new Date(profile.created_at).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    <span style={{ marginLeft: 'auto' }}>Last Login: {formatLastLogin(profile.last_login)}</span>
                  </div>

                  <button 
                    type="button"
                    style={{
                      marginTop: '10px',
                      height: '32px',
                      background: 'var(--text-primary)',
                      color: 'var(--bg-surface)',
                      border: 'none',
                      borderRadius: 'var(--radius-xs)',
                      fontSize: '11px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      width: '100%'
                    }}
                  >
                    Continue
                  </button>
                </div>
              );
            })}
          </div>

          <button 
            type="button" 
            onClick={() => handleEmployeeLogin(null, undefined, true)}
            style={{
              ...primaryButtonStyle,
              marginTop: '16px',
              height: '40px',
              fontSize: '11px',
              fontWeight: 800,
              background: 'var(--accent-primary)',
              color: '#FFFFFF',
              width: '100%'
            }}
          >
            ➕ None of these belong to me (Create New Profile)
          </button>

          <button 
            type="button" 
            onClick={() => {
              setMode('employee');
              setProfilesList([]);
            }} 
            style={{ ...cancelButtonStyle, marginTop: '8px' }}
          >
            Go Back
          </button>
        </div>
      )}

      {mode === 'admin' && (
        <form onSubmit={handleAdminLogin} style={formStyle}>
          <div style={headerSectionStyle}>
            <h2 style={modeTitleStyle}>Admin Portal</h2>
            <p style={modeSubStyle}>System operations and platform setup.</p>
          </div>

          {errorMsg && <div style={messageStyle}>{errorMsg}</div>}

          <label style={labelStyle}>
            Admin Username
            <input
              type="text"
              value={adminUser}
              onChange={(e) => setAdminUser(e.target.value)}
              placeholder="Username"
              required
              style={inputStyle}
            />
          </label>

          <label style={labelStyle}>
            Admin Password
            <input
              type="password"
              value={adminPass}
              onChange={(e) => setAdminPass(e.target.value)}
              placeholder="Password"
              required
              style={inputStyle}
            />
          </label>

          <button type="submit" disabled={entryState === 'loading'} style={primaryButtonStyle}>
            {entryState === 'loading' ? 'Authenticating Admin...' : 'Authenticate'}
          </button>

          <button 
            type="button" 
            onClick={() => {
              window.location.hash = '';
              setMode('employee');
            }} 
            style={cancelButtonStyle}
          >
            Cancel
          </button>
        </form>
      )}

      {mode === 'admin-setup' && (
        <form onSubmit={handleAdminSetup} style={formStyle}>
          <div style={headerSectionStyle}>
            <h2 style={modeTitleStyle}>Company Setup</h2>
            <p style={modeSubStyle}>Viyaan AI database is empty. Configure your organization workspace.</p>
          </div>

          {errorMsg && <div style={messageStyle}>{errorMsg}</div>}

          <label style={labelStyle}>
            Company/Workspace Name
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Nova Lifespace Private Limited"
              required
              style={inputStyle}
            />
          </label>

          <div style={{ display: 'flex', gap: '8px' }}>
            <label style={{ ...labelStyle, flex: 1 }}>
              Primary Brand Color
              <input
                type="color"
                value={brandColorPrimary}
                onChange={(e) => setBrandColorPrimary(e.target.value)}
                style={{ ...inputStyle, padding: '0 4px', height: '40px', cursor: 'pointer' }}
              />
            </label>

            <label style={{ ...labelStyle, flex: 1 }}>
              Secondary Brand Color
              <input
                type="color"
                value={brandColorSecondary}
                onChange={(e) => setBrandColorSecondary(e.target.value)}
                style={{ ...inputStyle, padding: '0 4px', height: '40px', cursor: 'pointer' }}
              />
            </label>
          </div>

          <button type="submit" disabled={entryState === 'loading'} style={primaryButtonStyle}>
            {entryState === 'loading' ? 'Configuring Organization...' : 'Finish Setup & Open Dashboard'}
          </button>
        </form>
      )}

      <div style={footerStyle}>
        <span style={footerLabelStyle}>Authorized Workspace</span>
        <NovaLogo height={48} />
      </div>
    </div>
  );
}

const shellStyle = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  padding: 'var(--sp-8) var(--sp-6)',
  gap: 'var(--sp-6)',
  background: 'var(--bg-surface)',
  height: '100%',
  boxSizing: 'border-box',
  maxWidth: '420px',
  margin: '0 auto'
};

const brandBlockStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 'var(--sp-4)'
};

const titleStyle = {
  fontSize: 'var(--fs-xl)',
  fontWeight: 800,
  color: 'var(--text-primary)',
  lineHeight: 1.15,
  letterSpacing: '-0.03em'
};

const subtitleStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-secondary)',
  marginTop: 4
};

const headerSectionStyle = {
  marginBottom: 'var(--sp-2)'
};

const modeTitleStyle = {
  fontSize: 'var(--fs-md)',
  fontWeight: 800,
  color: 'var(--text-primary)',
  letterSpacing: '-0.02em'
};

const modeSubStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-secondary)',
  marginTop: '4px',
  lineHeight: '1.4'
};

const formStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--sp-3)'
};

const labelStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  fontSize: 11,
  fontWeight: 700,
  color: 'var(--text-secondary)'
};

const inputStyle = {
  width: '100%',
  height: 44,
  padding: '0 12px',
  background: 'var(--bg-surface-elevated)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-xs)',
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-primary)',
  boxSizing: 'border-box',
  outline: 'none'
};

const primaryButtonStyle = {
  height: 48,
  background: 'var(--text-primary)',
  color: 'var(--bg-surface)',
  borderRadius: 'var(--radius-sm)',
  fontSize: 12,
  fontWeight: 800,
  cursor: 'pointer',
  border: 'none',
  marginTop: 8,
  boxShadow: 'var(--shadow-card)',
  opacity: 1
};

const fastLoginStyle = {
  minHeight: 52,
  background: 'var(--bg-surface-elevated)',
  color: 'var(--text-primary)',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border-strong)',
  padding: '10px 12px',
  fontSize: 12,
  fontWeight: 800,
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 3
};

const checkboxStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  fontSize: 11,
  fontWeight: 700,
  color: 'var(--text-secondary)'
};

const cancelButtonStyle = {
  height: 44,
  background: 'transparent',
  color: 'var(--text-secondary)',
  borderRadius: 'var(--radius-sm)',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  border: '1px solid var(--border-subtle)',
  marginTop: 4
};

const profileGridStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  maxHeight: '260px',
  overflowY: 'auto',
  paddingRight: '4px'
};

const profileCardStyle = {
  padding: '12px',
  background: 'var(--bg-surface-elevated)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-sm)',
  cursor: 'pointer',
  transition: 'border-color var(--tr-fast)',
  textAlign: 'left'
};

const messageStyle = {
  padding: '10px 12px',
  background: 'rgba(239, 68, 68, 0.08)',
  color: 'var(--status-error)',
  borderRadius: 'var(--radius-xs)',
  fontSize: 11,
  fontWeight: 600,
  borderLeft: '3px solid var(--status-error)',
  lineHeight: 1.4
};

const footerStyle = {
  marginTop: 'var(--sp-4)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 6
};

const footerLabelStyle = {
  fontSize: 8,
  fontWeight: 700,
  textTransform: 'uppercase',
  color: 'var(--text-tertiary)'
};
