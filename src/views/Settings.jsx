import React, { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';
import { getEmployeeSession } from '../lib/api';

export default function Settings({ onLogout, onOpenProfessionalProfile }) {
  const { theme, toggleTheme } = useTheme();
  const session = useMemo(() => getEmployeeSession(), []);
  const employee = session?.employee || {
    name: sessionStorage.getItem('viyaan_employee_name') || localStorage.getItem('viyaan_employee_name') || 'Workspace User',
    email: sessionStorage.getItem('viyaan_user_email') || localStorage.getItem('viyaan_user_email') || '',
    position: sessionStorage.getItem('viyaan_employee_position') || localStorage.getItem('viyaan_employee_position') || 'Employee',
    office: sessionStorage.getItem('viyaan_employee_office') || localStorage.getItem('viyaan_employee_office') || ''
  };

  const initials = employee.name
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'VA';

  return (
    <div style={pageStyle}>
      <div>
        <h1 style={titleStyle}>Settings</h1>
        <p style={subheadStyle}>Manage your employee profile and workspace preferences.</p>
      </div>

      <div className="content-card" style={profileStyle}>
        <div style={avatarStyle}>{initials}</div>
        <div>
          <h4 style={profileNameStyle}>{employee.name}</h4>
          <span style={profileMetaStyle}>{employee.position}</span>
          {employee.office && <p style={profileFineStyle}>{employee.office}</p>}
        </div>
      </div>

      <div className="content-card" style={settingRowStyle}>
        <div>
          <span style={eyebrowStyle}>Theme</span>
          <p style={settingTitleStyle}>{theme === 'light' ? 'Light Mode' : 'Dark Mode'}</p>
        </div>
        <button onClick={toggleTheme} style={secondaryButtonStyle}>Toggle</button>
      </div>

      <div className="content-card" style={settingRowStyle}>
        <div>
          <span style={eyebrowStyle}>Speech Language</span>
          <p style={settingTitleStyle}>Auto-detect English, Tamil, Tanglish, and mixed speech</p>
        </div>
        <span style={onBadgeStyle}>ON</span>
      </div>

      <div className="content-card" style={settingRowStyle}>
        <div>
          <span style={eyebrowStyle}>Professional Profile</span>
          <p style={settingTitleStyle}>Update your professional sales profile</p>
        </div>
        <button onClick={onOpenProfessionalProfile} style={secondaryButtonStyle}>Edit</button>
      </div>

      <button onClick={onLogout} style={signOutButtonStyle}>Sign Out of Session</button>
    </div>
  );
}

const pageStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--sp-5)'
};

const titleStyle = {
  fontSize: 'var(--fs-lg)',
  fontWeight: 800,
  letterSpacing: 0
};

const subheadStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-secondary)',
  lineHeight: 1.45,
  marginTop: 4
};

const profileStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--sp-4)'
};

const avatarStyle = {
  width: 48,
  height: 48,
  borderRadius: '50%',
  background: 'var(--accent-primary-alpha)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'var(--accent-primary)',
  fontWeight: 800,
  fontSize: 'var(--fs-md)'
};

const profileNameStyle = {
  fontSize: 'var(--fs-sm)',
  fontWeight: 800
};

const profileMetaStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-secondary)'
};

const profileFineStyle = {
  fontSize: 10,
  color: 'var(--text-tertiary)',
  marginTop: 2
};

const settingRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 'var(--sp-3)'
};

const eyebrowStyle = {
  fontSize: 10,
  fontWeight: 800,
  color: 'var(--text-tertiary)',
  textTransform: 'uppercase'
};

const settingTitleStyle = {
  fontSize: 'var(--fs-sm)',
  fontWeight: 700,
  marginTop: 2,
  lineHeight: 1.35
};

const secondaryButtonStyle = {
  padding: '6px 12px',
  background: 'var(--bg-surface-elevated)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-sm)',
  fontSize: 11,
  fontWeight: 700,
  cursor: 'pointer'
};

const onBadgeStyle = {
  fontSize: 10,
  fontWeight: 800,
  color: 'var(--status-success)'
};

const signOutButtonStyle = {
  height: 48,
  background: 'var(--accent-primary-alpha)',
  color: 'var(--accent-primary)',
  borderRadius: 'var(--radius-sm)',
  fontSize: 'var(--fs-xs)',
  fontWeight: 700,
  border: 'none',
  cursor: 'pointer',
  marginTop: 8
};
