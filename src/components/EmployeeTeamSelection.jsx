import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

export default function EmployeeTeamSelection({ onComplete }) {
  const [teams, setTeams] = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/agm-teams/public')
      .then((data) => {
        if (active) {
          setTeams(data || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load AGM teams.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTeamId) {
      setError('Please select an AGM Team.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const session = JSON.parse(
        sessionStorage.getItem('viyaan_employee_session') ||
        localStorage.getItem('viyaan_employee_session') ||
        '{}'
      );
      const employeeId = session.employee?.id;
      if (!employeeId) {
        throw new Error('Employee ID not found in session.');
      }
      
      await apiRequest('/agm-teams/assign-employee', {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          teamId: selectedTeamId
        })
      });
      
      // Update local storage session
      if (session.employee) {
        session.employee.agmTeamId = selectedTeamId;
        const remember = localStorage.getItem('viyaan_remember_device') === 'true';
        const storage = remember ? localStorage : sessionStorage;
        storage.setItem('viyaan_employee_session', JSON.stringify(session));
      }
      
      if (onComplete) onComplete();
    } catch (err) {
      setError(err.message || 'Failed to assign team.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="content-card" style={stateCardStyle} aria-live="polite">
        <span style={eyebrowStyle}>Team Onboarding</span>
        <h1 style={titleStyle}>Loading active teams</h1>
        <p style={bodyStyle}>Please wait while we list available AGM teams.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={pageStyle} noValidate>
      <section style={headerStyle}>
        <div style={headerCopyStyle}>
          <span style={eyebrowStyle}>Team Onboarding</span>
          <h1 style={titleStyle}>Select Your AGM Team</h1>
          <p style={bodyStyle}>Establish your Nova Company hierarchy</p>
        </div>
      </section>

      {error && <div role="alert" style={errorStyle}>{error}</div>}

      <section className="content-card" style={panelStyle}>
        <h2 style={sectionTitleStyle}>Choose Your Team</h2>
        <p style={{ ...bodyStyle, color: 'var(--text-secondary)' }}>
          Select the AGM Team you currently belong to within Nova Company. 
          If you are unsure, contact your Administrator. Selection is mandatory.
        </p>

        <div style={radioGroupStyle} role="radiogroup" aria-label="AGM Team selection">
          {teams.map((team) => {
            const isSelected = selectedTeamId === team.id;
            return (
              <label
                key={team.id}
                style={{
                  ...choiceCardStyle,
                  background: isSelected ? 'var(--accent-primary-alpha)' : 'var(--bg-surface-elevated)',
                  borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-strong)'
                }}
              >
                <input
                  type="radio"
                  name="agmTeam"
                  value={team.id}
                  checked={isSelected}
                  onChange={() => setSelectedTeamId(team.id)}
                  style={radioInputStyle}
                />
                <div style={choiceLabelContainerStyle}>
                  <strong style={{
                    ...choiceTitleStyle,
                    color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)'
                  }}>{team.teamName}</strong>
                  <span style={choiceHelperStyle}>Nova Company Active Sales Team</span>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      <div style={actionBarStyle}>
        <button
          type="submit"
          disabled={saving || !selectedTeamId}
          style={{
            ...primaryButtonStyle,
            opacity: (saving || !selectedTeamId) ? 0.7 : 1,
            cursor: (saving || !selectedTeamId) ? 'not-allowed' : 'pointer'
          }}
        >
          {saving ? 'Completing onboarding...' : 'Complete Onboarding'}
        </button>
      </div>
    </form>
  );
}

const pageStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)', paddingBottom: 'var(--sp-6)', width: '100%', maxWidth: '100%' };
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--sp-3)', flexWrap: 'wrap' };
const headerCopyStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', minWidth: 0 };
const titleStyle = { fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.15 };
const sectionTitleStyle = { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25 };
const bodyStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', lineHeight: 1.5 };
const eyebrowStyle = { fontSize: 10, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0 };
const panelStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', background: 'var(--bg-surface)' };
const stateCardStyle = { ...panelStyle, background: 'var(--bg-surface)', width: '100%' };
const radioGroupStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', marginTop: 'var(--sp-1)', width: '100%' };
const choiceCardStyle = { display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', padding: 'var(--sp-4)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', cursor: 'pointer', transition: 'all var(--tr-fast)' };
const radioInputStyle = { width: 20, height: 20, cursor: 'pointer', accentColor: 'var(--accent-primary)' };
const choiceLabelContainerStyle = { display: 'flex', flexDirection: 'column', gap: 2 };
const choiceTitleStyle = { fontSize: 'var(--fs-xs)', fontWeight: 800 };
const choiceHelperStyle = { fontSize: 10, color: 'var(--text-tertiary)' };
const actionBarStyle = { display: 'flex', justifyContent: 'flex-end', width: '100%' };
const primaryButtonStyle = { minHeight: 44, border: 'none', borderRadius: 'var(--radius-sm)', background: 'var(--text-primary)', color: 'var(--bg-surface)', padding: '0 24px', fontSize: 12, fontWeight: 800, cursor: 'pointer', width: 'min(100%, 260px)' };
const errorStyle = { padding: 10, borderRadius: 'var(--radius-xs)', color: 'var(--status-error)', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-strong)', fontSize: 11, fontWeight: 700 };
