import React, { useState, useEffect } from 'react';

/**
 * AgmTeamMembers
 * ──────────────
 * Pure presentation component for the Team Members tab.
 * Dynamically switches DOM rendering between mobile cards and desktop tables.
 */
export default function AgmTeamMembers({
  members,
  totalMembers,
  membersLoading,
  membersError,
  search,
  setSearch,
  profileStatus,
  setProfileStatus,
  page,
  setPage,
  limit,
  sortBy,
  sortOrder,
  handleSort,
  onSelectEmployee,
  onSupportEmployee,
}) {
  const [isMobile, setIsMobile] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth < 768 : false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const totalPages = Math.max(1, Math.ceil(totalMembers / limit));

  return (
    <div className="agm-stack">
      {/* Search & Filter Controls */}
      <div className="content-card">
        <div className="agm-section-header">
          <h4 className="agm-section-header__title">Team Members Directory</h4>
          <p className="agm-section-header__sub">Explore sales managers assigned to your team.</p>
        </div>
        <div className="agm-filter-bar" style={{ marginTop: 12 }}>
          <div className="agm-filter-bar__search">
            <input
              type="text"
              placeholder="Search name, ID, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="agm-input"
            />
          </div>
          <div className="agm-filter-bar__select">
            <select
              value={profileStatus}
              onChange={(e) => { setProfileStatus(e.target.value); setPage(1); }}
              className="agm-select"
            >
              <option value="all">All Profiles</option>
              <option value="completed">Completed Profiles</option>
              <option value="pending">Pending Profiles</option>
            </select>
          </div>
        </div>
      </div>

      {membersError && <div className="agm-error-banner">{membersError}</div>}

      {membersLoading ? (
        <div className="agm-loading-state">
          <div className="spinner" />
          <p>Searching team members...</p>
        </div>
      ) : members.length === 0 ? (
        <div className="content-card agm-empty-state">No team members found matching your search.</div>
      ) : isMobile ? (
        /* ── MOBILE CARD PRESENTATION ── */
        <div className="agm-stack">
          {members.map((emp) => (
            <div key={emp.id} className="content-card agm-member-card">
              <div className="agm-member-card__header">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="agm-member-card__name">{emp.fullName}</div>
                  <div className="agm-member-card__sub">
                    {emp.designation || 'Sales Manager'} • {emp.employeeCode}
                  </div>
                </div>
                <span className={`agm-badge ${emp.professionalProfileCompleted ? 'agm-badge--completed' : 'agm-badge--pending'}`}>
                  {emp.professionalProfileCompleted ? 'Completed' : 'Pending'}
                </span>
              </div>
              <div className="agm-member-card__row">
                <span style={{ fontWeight: 700 }}>Team:</span>
                <span>{emp.assignedTeam || '—'}</span>
              </div>
              <div className="agm-member-card__row">
                <span style={{ fontWeight: 700 }}>Updated:</span>
                <span>
                  {new Date(emp.lastUpdatedAt).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <div className="agm-member-card__actions">
                {emp.professionalProfileCompleted ? (
                  <button className="agm-btn agm-btn--primary" onClick={() => onSelectEmployee(emp.id)}>
                    View Profile
                  </button>
                ) : (
                  <button className="agm-btn agm-btn--disabled" disabled>
                    No Profile Yet
                  </button>
                )}
                <button className="agm-btn agm-btn--secondary" onClick={() => onSupportEmployee(emp)}>
                  Support Manager
                </button>
              </div>
            </div>
          ))}

          {/* Mobile Pagination */}
          <div className="content-card agm-pagination">
            <span className="agm-pagination__info">
              Page {page} of {totalPages} &mdash; {totalMembers} managers
            </span>
            <div className="agm-pagination__btns">
              <button className="agm-btn agm-btn--page" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <button className="agm-btn agm-btn--page" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ── DESKTOP TABLE PRESENTATION ── */
        <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="agm-table-wrap">
            <table className="agm-data-table">
              <thead>
                <tr>
                  <th className="sortable" onClick={() => handleSort('full_name')} style={{ cursor: 'pointer' }}>
                    Name {sortBy === 'full_name' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th className="sortable" onClick={() => handleSort('employee_code')} style={{ cursor: 'pointer' }}>
                    Employee ID {sortBy === 'employee_code' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th>Assigned Team</th>
                  <th>Profile Status</th>
                  <th className="sortable" onClick={() => handleSort('updated_at')} style={{ cursor: 'pointer' }}>
                    Last Updated {sortBy === 'updated_at' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div style={{ fontWeight: 800 }}>{emp.fullName}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>
                        {emp.designation || 'Sales Manager'}
                      </div>
                    </td>
                    <td>{emp.employeeCode}</td>
                    <td>{emp.assignedTeam}</td>
                    <td>
                      <span className={`agm-badge ${emp.professionalProfileCompleted ? 'agm-badge--completed' : 'agm-badge--pending'}`}>
                        {emp.professionalProfileCompleted ? 'Completed' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      {new Date(emp.lastUpdatedAt).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        {emp.professionalProfileCompleted ? (
                          <button className="agm-btn agm-btn--primary" onClick={() => onSelectEmployee(emp.id)}>
                            View Profile
                          </button>
                        ) : (
                          <button className="agm-btn agm-btn--disabled" disabled>No Profile</button>
                        )}
                        <button className="agm-btn agm-btn--secondary" onClick={() => onSupportEmployee(emp)}>
                          Support
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Desktop Pagination */}
          <div className="agm-pagination">
            <span className="agm-pagination__info">
              Page {page} of {totalPages} &mdash; {totalMembers} managers
            </span>
            <div className="agm-pagination__btns">
              <button className="agm-btn agm-btn--page" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <button className="agm-btn agm-btn--page" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
