import React from 'react';

/**
 * AgmProfiles
 * ───────────
 * Pure presentation component for the Professional Profiles tab.
 * Formats profiles directory lists into fluid card grid layouts.
 */
export default function AgmProfiles({
  members,
  membersLoading,
  membersError,
  search,
  setSearch,
  onSelectEmployee,
}) {
  const completedProfiles = members.filter(m => m.professionalProfileCompleted);

  return (
    <div className="agm-stack">
      {/* Header card + directory search */}
      <div className="content-card">
        <div className="agm-section-header">
          <h4 className="agm-section-header__title">Professional Sales Profiles</h4>
          <p className="agm-section-header__sub">Review detailed capability metrics for your team.</p>
        </div>
        <div className="agm-filter-bar" style={{ marginTop: 12 }}>
          <div className="agm-filter-bar__search">
            <input
              type="text"
              placeholder="Search name, designation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="agm-input"
            />
          </div>
        </div>
      </div>

      {membersError && <div className="agm-error-banner">{membersError}</div>}

      {membersLoading ? (
        <div className="agm-loading-state">
          <div className="spinner" />
          <p>Loading profiles...</p>
        </div>
      ) : completedProfiles.length === 0 ? (
        <div className="content-card agm-empty-state">No completed professional profiles found.</div>
      ) : (
        /* Grid container - stacks on mobile and wraps into columns on desktop */
        <div className="agm-profile-grid">
          {completedProfiles.map((emp) => (
            <div key={emp.id} className="content-card agm-profile-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h4 style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                    {emp.fullName}
                  </h4>
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
                    {emp.employeeCode}
                  </span>
                </div>
                <span className="agm-badge agm-badge--completed">Completed</span>
              </div>

              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 'var(--sp-2)' }}>
                Designation: <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{emp.designation || 'Sales Manager'}</span>
              </div>

              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                Last Updated:{' '}
                <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                  {new Date(emp.lastUpdatedAt).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
              </div>

              <button
                className="agm-btn agm-btn--primary"
                onClick={() => onSelectEmployee(emp.id)}
                style={{ width: '100%', marginTop: 'var(--sp-2)' }}
              >
                Open Capabilities Profile
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
