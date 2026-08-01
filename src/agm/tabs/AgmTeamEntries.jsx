import React, { useState, useEffect } from 'react';

const ENTRY_METRICS = [
  ['Calls',       e => e.calls       ?? 0],
  ['Meetings',    e => e.meetings    ?? 0],
  ['Site Visits', e => e.site_visits ?? 0],
  ['Re-Visits',   e => e.re_visits   ?? 0],
  ['Walk-ins',    e => e.walk_ins    ?? 0],
  ['Drops',       e => e.drops       ?? 0],
  ['RNR',         e => e.rnr         ?? 0],
  ['Bookings',    e => e.bookings    ?? 0],
  ['Follow-ups',  e => e.follow_ups  ?? 0],
];

const fmtDate = (d) => {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch { return d; }
};

const fmtTs = (ts) => {
  if (!ts) return null;
  try { return new Date(ts).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  catch { return null; }
};

/**
 * AgmTeamEntries
 * ──────────────
 * Pure presentation component for the Team Entries tab.
 * Dynamically switches between stacked mobile cards and formal desktop tables.
 */
export default function AgmTeamEntries({
  entries, total, loading, error,
  members, page, limit,
  search, memberId, dateFrom, dateTo,
  onPageChange, onSearchChange, onMemberChange,
  onDateFromChange, onDateToChange,
  onClearFilters, onRetry,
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

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const hasFilters = search || memberId || dateFrom || dateTo;

  return (
    <div className="agm-stack">
      {/* Header + Vertical/Horizontal Filters */}
      <div className="content-card">
        <div style={{ marginBottom: 12 }}>
          <h4 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            Team Daily Entries
          </h4>
          <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
            Live daily performance records submitted by all team members.
          </p>
        </div>

        <div className="agm-filter-bar">
          <div className="agm-filter-bar__search">
            <input
              type="text"
              placeholder="Search name, code, remarks…"
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              className="agm-input"
            />
          </div>
          <div className="agm-filter-bar__select">
            <select
              value={memberId}
              onChange={e => onMemberChange(e.target.value)}
              className="agm-select"
            >
              <option value="">All Members</option>
              {members.map(m => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.employeeCode})
                </option>
              ))}
            </select>
          </div>
          <div className="agm-filter-bar__date">
            <input
              type="date"
              value={dateFrom}
              onChange={e => onDateFromChange(e.target.value)}
              className="agm-input"
              aria-label="Filter Date From"
            />
          </div>
          <div className="agm-filter-bar__date">
            <input
              type="date"
              value={dateTo}
              onChange={e => onDateToChange(e.target.value)}
              className="agm-input"
              aria-label="Filter Date To"
            />
          </div>
          {hasFilters && (
            <button onClick={onClearFilters} className="agm-btn agm-btn--secondary agm-filter-bar__clear">
              Clear
            </button>
          )}
          <span className="agm-filter-bar__count">
            {total} {total === 1 ? 'entry' : 'entries'}
          </span>
        </div>
      </div>

      {/* Error state */}
      {error && !loading && (
        <div className="content-card agm-error-state">
          <p style={{ fontSize: 12, color: 'var(--status-error)', margin: 0 }}>{error}</p>
          <button
            onClick={onRetry}
            className="agm-btn agm-btn--ghost"
            style={{ marginTop: 10, color: 'var(--accent-primary)', borderColor: 'var(--accent-primary)' }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="agm-loading-state">
          <div className="spinner" />
          <p>Loading team entries…</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && entries.length === 0 && (
        <div className="content-card agm-empty-state">
          {hasFilters
            ? 'No entries match your current filters. Try adjusting the search or date range.'
            : 'No performance entries found for this team yet.'}
        </div>
      )}

      {/* Main content list/table */}
      {!loading && entries.length > 0 && (
        isMobile ? (
          /* ── MOBILE SCROLLABLE CARD LIST ── */
          <div className="agm-stack">
            {entries.map(entry => {
              const updTs = fmtTs(entry.updated_at || entry.created_at);
              return (
                <div key={entry.id} className="content-card agm-entry-card">
                  <div className="agm-entry-card__header">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="agm-entry-card__date">{fmtDate(entry.date)}</div>
                      <div className="agm-entry-card__member">
                        {entry.employeeName}
                        <span style={{ fontWeight: 400, color: 'var(--text-tertiary)', marginLeft: 4 }}>
                          ({entry.employeeCode})
                        </span>
                      </div>
                      {updTs && (
                        <div style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 2 }}>Updated {updTs}</div>
                      )}
                    </div>
                  </div>

                  <div className="agm-entry-metric-grid">
                    {ENTRY_METRICS.map(([label, getter]) => (
                      <div key={label} className="agm-entry-metric-cell">
                        <div className="agm-entry-metric-cell__label">{label}</div>
                        <div className="agm-entry-metric-cell__value">{getter(entry)}</div>
                      </div>
                    ))}
                  </div>

                  {entry.remarks && (
                    <div className="agm-entry-remarks">
                      <span className="agm-entry-remarks__label">Remarks</span>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{entry.remarks}</div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Mobile Pagination */}
            <div className="content-card agm-pagination">
              <span className="agm-pagination__info">
                Page {page} of {totalPages} · {total} {total === 1 ? 'entry' : 'entries'}
              </span>
              <div className="agm-pagination__btns">
                <button className="agm-btn agm-btn--page" disabled={page === 1} onClick={() => onPageChange(page - 1)}>
                  Previous
                </button>
                <button className="agm-btn agm-btn--page" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
                  Next
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ── DESKTOP SCROLLABLE TABLE ── */
          <div className="content-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="agm-table-wrap">
              <table className="agm-data-table" style={{ fontSize: 12 }}>
                <thead>
                  <tr style={{ background: 'var(--bg-surface-elevated)' }}>
                    <th style={{ minWidth: 90 }}>Date</th>
                    <th style={{ minWidth: 120 }}>Member</th>
                    {ENTRY_METRICS.map(([label]) => (
                      <th key={label} style={{ textAlign: 'right', minWidth: 64 }}>
                        {label}
                      </th>
                    ))}
                    <th style={{ minWidth: 120 }}>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map(entry => (
                    <tr key={entry.id}>
                      <td style={{ fontWeight: 800, whiteSpace: 'nowrap', color: 'var(--text-primary)' }}>
                        {fmtDate(entry.date)}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--text-primary)' }}>{entry.employeeName}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{entry.employeeCode}</div>
                      </td>
                      {ENTRY_METRICS.map(([label, getter]) => (
                        <td
                          key={label}
                          style={{ fontWeight: 700, color: 'var(--accent-primary)', textAlign: 'right' }}
                        >
                          {getter(entry)}
                        </td>
                      ))}
                      <td style={{ fontSize: 11, color: 'var(--text-secondary)', maxWidth: 180, wordBreak: 'break-word' }}>
                        {entry.remarks || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Desktop Pagination */}
            <div className="agm-pagination">
              <span className="agm-pagination__info">
                Page {page} of {totalPages} · {total} {total === 1 ? 'entry' : 'entries'}
              </span>
              <div className="agm-pagination__btns">
                <button className="agm-btn agm-btn--page" disabled={page === 1} onClick={() => onPageChange(page - 1)}>
                  Previous
                </button>
                <button className="agm-btn agm-btn--page" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
                  Next
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
