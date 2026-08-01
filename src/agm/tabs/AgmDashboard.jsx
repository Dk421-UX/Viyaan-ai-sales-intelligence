import React, { useState } from 'react';
import { renderTrendSparkline } from '../utils';

/**
 * AgmDashboard
 * ────────────
 * Presentation component for the Dashboard tab.
 * Implements the recommended mobile-first flow:
 * 1. Welcome Card
 * 2. Today's Overview
 * 3. Performance Summary (with progressive disclosure of metrics)
 * 4. AI Insights
 * 5. Recent Team Activity
 * 6-9. Quick Navigation Shortcuts
 */
export default function AgmDashboard({
  agmName,
  summary,
  summaryLoading,
  summaryError,
  onRetry,
  onSelectEmployee,
  onSelectTab,
}) {
  const [showAllMetrics, setShowAllMetrics] = useState(false);

  if (summaryLoading) {
    return (
      <div className="agm-loading-state">
        <div className="spinner" />
        <p>Loading summary metrics...</p>
      </div>
    );
  }

  if (summaryError && !summary) {
    return (
      <div className="content-card agm-error-state">
        <h4 style={{ fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--text-primary)' }}>
          Dashboard unavailable
        </h4>
        <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
          {summaryError}
        </p>
        <button className="agm-btn agm-btn--primary" style={{ marginTop: 8 }} onClick={onRetry}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="agm-stack" style={{ gap: 'var(--sp-5)' }}>
      {/* ── 1. WELCOME CARD ── */}
      <div className="content-card agm-welcome-card">
        <h2 className="agm-welcome-title">Welcome Back, {agmName}!</h2>
        <p className="agm-welcome-sub">
          Monitor team profiles, view sales expertise, and support your assigned managers.
        </p>
      </div>

      {summaryError && <div className="agm-error-banner">{summaryError}</div>}

      {/* ── 2. TODAY'S OVERVIEW ── */}
      <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
        <div className="agm-section-header">
          <h4 className="agm-section-header__title">Today's Overview</h4>
          <p className="agm-section-header__sub">Key updates and submissions requiring attention today.</p>
        </div>

        <div className="agm-stat-grid">
          <div className="content-card agm-stat-card">
            <div className="agm-stat-card__header">
              <span className="agm-stat-card__label">Today Score</span>
              <span className="agm-badge agm-badge--accent">Daily Avg</span>
            </div>
            <h3 className="agm-stat-card__value">{summary?.todayPerformance ?? 0}%</h3>
          </div>

          <div className="content-card agm-stat-card">
            <div className="agm-stat-card__header">
              <span className="agm-stat-card__label">Submissions Needed</span>
              <span className="agm-badge agm-badge--pending" style={{ background: summary?.pendingEntriesCount > 0 ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)', color: summary?.pendingEntriesCount > 0 ? 'var(--status-error)' : 'var(--status-success)' }}>
                {summary?.pendingEntriesCount > 0 ? 'Action Needed' : 'Completed'}
              </span>
            </div>
            <h3 className="agm-stat-card__value" style={{ color: summary?.pendingEntriesCount > 0 ? 'var(--status-error)' : 'var(--text-primary)' }}>
              {summary?.pendingEntriesCount || 0} Managers
            </h3>
          </div>
        </div>

        {/* Submissions Needed Today List */}
        <div className="content-card">
          <h5 style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 'var(--sp-2)' }}>
            Submission Status
          </h5>
          {(!summary?.pendingMembers || summary.pendingMembers.length === 0) ? (
            <div className="agm-success-banner" style={{ fontSize: 11 }}>
              🎉 All managers have submitted their daily entries today!
            </div>
          ) : (
            <div className="agm-stack" style={{ gap: 0 }}>
              {summary.pendingMembers.map((emp) => (
                <div key={emp.id} className="agm-list-row" style={{ padding: '10px 0' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="agm-list-row__name" style={{ fontSize: 12 }}>{emp.fullName}</div>
                    <span className="agm-list-row__sub" style={{ fontSize: 9 }}>{emp.code}</span>
                  </div>
                  <span className="agm-badge agm-badge--pending">Pending</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── 3. PERFORMANCE SUMMARY ── */}
      <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
        <div className="agm-section-header">
          <h4 className="agm-section-header__title">Performance Summary</h4>
          <p className="agm-section-header__sub">Monthly team metrics and sales performance trend.</p>
        </div>

        {/* Primary KPIs */}
        <div className="agm-stat-grid">
          <div className="content-card agm-stat-card">
            <div className="agm-stat-card__header">
              <span className="agm-stat-card__label">Monthly Bookings</span>
              <span className="agm-badge agm-badge--completed">Results</span>
            </div>
            <h3 className="agm-stat-card__value" style={{ color: 'var(--accent-primary)' }}>
              {summary?.totalBookings ?? 0} Units
            </h3>
          </div>

          <div className="content-card agm-stat-card">
            <div className="agm-stat-card__header">
              <span className="agm-stat-card__label">Target Achievement</span>
              <span className="agm-badge agm-badge--accent">Weighted</span>
            </div>
            <h3 className="agm-stat-card__value" style={{ color: 'var(--accent-primary)' }}>
              {summary?.targetAchievement ?? 0}%
            </h3>
          </div>

          <div className="content-card agm-stat-card">
            <div className="agm-stat-card__header">
              <span className="agm-stat-card__label">Weekly Avg Score</span>
              <span className="agm-badge agm-badge--accent">Weekly</span>
            </div>
            <h3 className="agm-stat-card__value">{summary?.weeklyPerformance ?? 0}%</h3>
          </div>

          <div className="content-card agm-stat-card">
            <div className="agm-stat-card__header">
              <span className="agm-stat-card__label">Team Score</span>
              <span className="agm-badge agm-badge--accent">Monthly</span>
            </div>
            <h3 className="agm-stat-card__value">{summary?.averageTeamScore ?? 0}%</h3>
          </div>
        </div>

        {/* Progressive Disclosure: Collapsible Secondary Metrics */}
        <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
          <button
            onClick={() => setShowAllMetrics(!showAllMetrics)}
            className="agm-btn agm-btn--secondary"
            style={{ display: 'flex', justifyContent: 'space-between', minHeight: 48 }}
          >
            <span>{showAllMetrics ? 'Hide Detailed Metrics' : 'View Detailed Metrics (+13 metrics)'}</span>
            <span>{showAllMetrics ? '▲' : '▼'}</span>
          </button>

          <div className={`agm-collapsible-metrics ${showAllMetrics ? 'agm-collapsible-metrics--open' : ''}`}>
            <div className="agm-stat-grid" style={{ width: '100%' }}>
              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Team Members</span>
                  <span className="agm-stat-card__icon">👥</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalTeamMembers || 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Completed Profiles</span>
                  <span className="agm-stat-card__icon" style={{ color: 'var(--status-success)' }}>✓</span>
                </div>
                <h3 className="agm-stat-card__value" style={{ color: 'var(--status-success)' }}>
                  {summary?.completedProfiles || 0}
                </h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Pending Profiles</span>
                  <span className="agm-stat-card__icon" style={{ color: 'var(--status-error)' }}>!</span>
                </div>
                <h3 className="agm-stat-card__value" style={{ color: 'var(--status-error)' }}>
                  {summary?.pendingProfiles || 0}
                </h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Total Calls</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalCalls ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Total Meetings</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalMeetings ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Site Visits</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalSiteVisits ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Re-Visits</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalReVisits ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Walk-ins</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalWalkIns ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Drops</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalDrops ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">RNR</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalRnr ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Follow-ups</span>
                  <span className="agm-badge agm-badge--accent">Monthly</span>
                </div>
                <h3 className="agm-stat-card__value">{summary?.totalFollowUps ?? 0}</h3>
              </div>

              <div className="content-card agm-stat-card">
                <div className="agm-stat-card__header">
                  <span className="agm-stat-card__label">Top Performer</span>
                  <span className="agm-stat-card__icon">🏆</span>
                </div>
                <h3 className="agm-stat-card__value" style={{ color: 'var(--status-success)', fontSize: 13, marginTop: 4 }}>
                  {summary?.topPerformer?.fullName || 'No performer'}
                  {summary?.topPerformer && (
                    <span style={{ fontSize: 10, display: 'block', fontWeight: 500, color: 'var(--text-secondary)', marginTop: 2 }}>
                      ({summary.topPerformer.score}%)
                    </span>
                  )}
                </h3>
              </div>
            </div>
          </div>
        </div>

        {/* Trend chart */}
        <div className="content-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', minWidth: 0 }}>
          <h5 style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Daily Performance Trend
          </h5>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minWidth: 0, overflow: 'hidden', padding: '10px 0' }}>
            {renderTrendSparkline(summary?.performanceTrend)}
          </div>
        </div>
      </div>

      {/* ── 4. AI INSIGHTS ── */}
      {summary?.aiInsights && summary.aiInsights.length > 0 && (
        <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
          <div className="agm-section-header">
            <h4 className="agm-section-header__title">AI Insights</h4>
            <p className="agm-section-header__sub">Automated performance suggestions based on activity levels.</p>
          </div>

          <div className="agm-info-banner">
            <h4 style={{ color: 'var(--accent-primary)', margin: 0, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
              <span>✨</span> Sales Performance Insights
            </h4>
            <ul style={{ margin: '8px 0 0 0', paddingLeft: '16px', fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {summary.aiInsights.map((insight, idx) => (
                <li key={idx} style={{ lineHeight: 1.4 }}>{insight}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ── 5. RECENT TEAM ACTIVITY ── */}
      <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
        <div className="agm-section-header">
          <h4 className="agm-section-header__title">Recent Team Activity</h4>
          <p className="agm-section-header__sub">Real-time log of team daily entry updates.</p>
        </div>

        <div className="content-card">
          {(!summary?.recentActivities || summary.recentActivities.length === 0) ? (
            <div className="agm-empty-state">No recent activities.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {summary.recentActivities.map((act, index) => (
                <div key={index} style={{ display: 'flex', gap: 10, fontSize: 11, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
                  <span style={{ fontSize: 12 }}>🕒</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: 'var(--text-primary)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{act.message}</div>
                    <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{act.timeStr}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── 6-9. QUICK NAVIGATION SHORTCUTS (Only when onSelectTab is provided) ── */}
      {onSelectTab && (
        <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
          <div className="agm-section-header">
            <h4 className="agm-section-header__title">Workspace Shortcuts</h4>
            <p className="agm-section-header__sub">Quick single-tap navigation shortcuts across workspace tabs.</p>
          </div>

          <div className="agm-profile-grid">
            {/* 6. Team Members Directory */}
            <div className="content-card agm-profile-card">
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 800 }}>Team Members Directory</h4>
                <p style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 4 }}>
                  List of sales managers, quick support triggers, and capability profile status.
                </p>
              </div>
              <button
                className="agm-btn agm-btn--primary agm-btn--full"
                onClick={() => onSelectTab('members')}
              >
                Go to Team Members
              </button>
            </div>

            {/* 7. Team Entries */}
            <div className="content-card agm-profile-card">
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 800 }}>Team Daily Entries</h4>
                <p style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Review submitted logs, calls, meetings, site visits, bookings, and text remarks.
                </p>
              </div>
              <button
                className="agm-btn agm-btn--primary agm-btn--full"
                onClick={() => onSelectTab('team-entries')}
              >
                Go to Team Entries
              </button>
            </div>

            {/* 8. Capabilities Profiles */}
            <div className="content-card agm-profile-card">
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 800 }}>Capabilities Profiles</h4>
                <p style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Examine detailed sales experience records, star ratings, and language preferences.
                </p>
              </div>
              <button
                className="agm-btn agm-btn--primary agm-btn--full"
                onClick={() => onSelectTab('profiles')}
              >
                Go to Profiles
              </button>
            </div>

            {/* 9. Settings */}
            <div className="content-card agm-profile-card">
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 800 }}>Workspace Settings</h4>
                <p style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Toggle between visual themes, verify organization details, and sign out of session.
                </p>
              </div>
              <button
                className="agm-btn agm-btn--secondary agm-btn--full"
                onClick={() => onSelectTab('settings')}
              >
                Open Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recently Updated Profiles (For Desktop / Additional Info) */}
      {summary?.recentlyUpdatedProfiles && summary.recentlyUpdatedProfiles.length > 0 && (
        <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
          <div className="agm-section-header">
            <h4 className="agm-section-header__title">Recently Updated Profiles</h4>
          </div>
          <div className="content-card">
            <div className="agm-stack" style={{ gap: 0 }}>
              {summary.recentlyUpdatedProfiles.map((emp) => (
                <div key={emp.id} className="agm-list-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="agm-list-row__name">{emp.fullName}</div>
                    <span className="agm-list-row__sub">{emp.employeeCode} • {emp.designation || 'Sales Manager'}</span>
                  </div>
                  <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexShrink: 0 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: emp.professionalProfileCompleted ? 'var(--status-success)' : 'var(--status-error)' }}>
                        {emp.professionalProfileCompleted ? 'Completed' : 'Pending'}
                      </div>
                      <span style={{ fontSize: 9, color: 'var(--text-tertiary)', display: 'block' }}>
                        by {emp.lastUpdatedBy}
                      </span>
                    </div>
                    {emp.professionalProfileCompleted && (
                      <button
                        className="agm-btn agm-btn--secondary"
                        style={{ padding: '6px 12px', minHeight: 36, minWidth: 60 }}
                        onClick={() => onSelectEmployee(emp.id)}
                      >
                        View
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
