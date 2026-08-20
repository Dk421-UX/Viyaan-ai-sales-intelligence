import React, { useState } from 'react';
import { renderTrendSparkline, getGpsStatus, formatCoordinates, formatVisitTime, formatTimeOnly } from '../utils';
import PlotExplorerButton from '../../components/PlotExplorerButton';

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
  const [copiedId, setCopiedId] = useState(null);

  const handleCopy = async (latitude, longitude, id) => {
    try {
      await navigator.clipboard.writeText(`${latitude}, ${longitude}`);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Clipboard copy failed', err);
    }
  };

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
      <div className="content-card agm-welcome-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 auto', minWidth: '200px' }}>
          <h2 className="agm-welcome-title">Welcome Back, {agmName}!</h2>
          <p className="agm-welcome-sub">
            Monitor team profiles, view sales expertise, and support your assigned managers.
          </p>
        </div>
        <PlotExplorerButton />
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

      {/* ── NOVA CUSTOMER EXPERIENCE INTELLIGENCE ── */}
      {summary?.customerIntelligence && (
        <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
          <div className="agm-section-header">
            <h4 className="agm-section-header__title">✨ Nova Customer Experience</h4>
            <p className="agm-section-header__sub">Aggregated customer satisfaction and buying intent statistics.</p>
          </div>

          <div className="agm-stat-grid">
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Total Reviews</span>
                <span className="agm-badge agm-badge--completed">Total</span>
              </div>
              <h3 className="agm-stat-card__value" style={{ color: 'var(--status-success)' }}>
                {summary.customerIntelligence.totalPulseSubmissions || 0} Responses
              </h3>
            </div>

            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Average Experience</span>
                <span className="agm-badge agm-badge--accent">Rating</span>
              </div>
              <h3 className="agm-stat-card__value">
                {summary.customerIntelligence.averageExperienceRating || 'N/A'} {summary.customerIntelligence.averageExperienceRating ? '★' : ''}
              </h3>
            </div>

            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Customers Requesting Follow-up</span>
                <span className="agm-badge agm-badge--pending">Requires Action</span>
              </div>
              <h3 className="agm-stat-card__value" style={{ color: summary.customerIntelligence.followUpRequestsCount > 0 ? 'var(--status-error)' : 'var(--text-primary)' }}>
                {summary.customerIntelligence.followUpRequestsCount || 0} Customers
              </h3>
            </div>

            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">High Priority Customers</span>
                <span className="agm-badge agm-badge--accent">High / Med / Low</span>
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: '12px', fontWeight: 800 }}>
                <span style={{ color: 'var(--status-error)' }}>🔴 {summary.customerIntelligence.highPriorityCount || 0}</span>
                <span style={{ color: 'var(--status-warning)' }}>🟡 {summary.customerIntelligence.mediumPriorityCount || 0}</span>
                <span style={{ color: 'var(--status-success)' }}>🟢 {summary.customerIntelligence.lowPriorityCount || 0}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 'var(--sp-4)' }}>
            {/* Purchase Timelines Distribution */}
            <div className="content-card">
              <h5 style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 12 }}>
                Purchase Timeline Distribution
              </h5>
              {Object.keys(summary.customerIntelligence.timelineCounts).length === 0 ? (
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: 0 }}>No timeline logs recorded yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {Object.entries(summary.customerIntelligence.timelineCounts).map(([timeline, count]) => (
                    <div key={timeline} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{timeline}</span>
                      <span className="agm-badge agm-badge--accent">{count} customer(s)</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Concerns Distribution */}
            <div className="content-card">
              <h5 style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 12 }}>
                Top Decision Factors
              </h5>
              {Object.keys(summary.customerIntelligence.concernCounts).length === 0 ? (
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: 0 }}>No concerns logged yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {Object.entries(summary.customerIntelligence.concernCounts).map(([concern, count]) => (
                    <div key={concern} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>⚠️ {concern}</span>
                      <span className="agm-badge agm-badge--pending">{count} customer(s)</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Customer Intelligence Entries */}
          <div className="content-card">
            <h5 style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 12 }}>
              Recent Reviews
            </h5>
            {summary.customerIntelligence.recentCustomerIntelligence.length === 0 ? (
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: 0 }}>No recent feedback submissions recorded.</p>
            ) : (
              <div className="agm-stack" style={{ gap: 0 }}>
                {summary.customerIntelligence.recentCustomerIntelligence.map((intel) => (
                  <div key={intel.id} className="agm-list-row" style={{ padding: '10px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="agm-list-row__name" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>👤 {intel.customerName}</span>
                        <span style={{ fontSize: 9, padding: '1px 4px', borderRadius: 4, background: intel.priority === 'High' ? 'rgba(239,68,68,0.08)' : intel.priority === 'Medium' ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)', color: intel.priority === 'High' ? 'var(--status-error)' : intel.priority === 'Medium' ? 'var(--status-warning)' : 'var(--status-success)' }}>
                          {intel.priority}
                        </span>
                      </div>
                      <span className="agm-list-row__sub" style={{ fontSize: 9, display: 'block', marginTop: 2 }}>
                        Timeline: {intel.timeline} · Concern: {intel.concern}
                      </span>
                      <span style={{ fontSize: 9, color: 'var(--status-success)', display: 'block', marginTop: 2, fontWeight: 700 }}>
                        💡 Rec: {intel.recommendedAction}
                      </span>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent-primary)' }}>
                        {intel.rating} ★
                      </span>
                      <span style={{ fontSize: 8, color: 'var(--text-tertiary)', display: 'block', marginTop: 2 }}>
                        {new Date(intel.submittedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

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

      {/* ── 5b. SITE VISIT GPS ACTIVITY ── */}
      <div className="agm-stack" style={{ gap: 'var(--sp-2)' }}>
        <div className="agm-section-header">
          <h4 className="agm-section-header__title">Site Visit GPS Activity</h4>
          <p className="agm-section-header__sub">Operational visibility of recent sales team site visits and GPS status.</p>
        </div>

        <div className="content-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
          {(() => {
            const todayStr = new Date().toDateString();
            const todaysVisits = (summary?.recentSiteVisits || []).filter(visit => {
              if (!visit.visitTime) return false;
              return new Date(visit.visitTime).toDateString() === todayStr;
            });
            const N = todaysVisits.length;

            return (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Today's Site Visits — {N}
                  </span>
                </div>

                {N === 0 ? (
                  <div className="agm-empty-state" style={{ padding: '20px 0', fontSize: '12px' }}>
                    No site visits recorded today.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {todaysVisits.map((visit) => {
                      const status = getGpsStatus(visit.gpsLatitude, visit.gpsLongitude);
                      const hasValidCoordinates = status === 'GPS Captured';
                      
                      return (
                        <div 
                          key={visit.id} 
                          style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            alignItems: 'center', 
                            flexWrap: 'wrap',
                            gap: 'var(--sp-2)', 
                            padding: '12px 0', 
                            borderBottom: '1px solid var(--border-subtle)' 
                          }}
                        >
                          <div style={{ minWidth: '180px', flex: '1 1 0%' }}>
                            <div style={{ fontWeight: 800, fontSize: '12px', color: 'var(--text-primary)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 6px' }}>
                              <span>{visit.employeeName}</span>
                              <span style={{ fontWeight: 400, color: 'var(--text-tertiary)' }}>·</span>
                              <span style={{ color: 'var(--text-secondary)' }}>{visit.propertyProjectName}</span>
                            </div>
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                              <span style={{ 
                                color: status === 'GPS Captured' 
                                  ? 'var(--status-success)' 
                                  : status === 'GPS Missing' 
                                    ? 'var(--text-secondary)' 
                                    : 'var(--status-error)',
                                fontWeight: 700 
                              }}>
                                {status}
                              </span>
                              <span>·</span>
                              <span>{formatTimeOnly(visit.visitTime)}</span>
                            </div>
                          </div>

                          {hasValidCoordinates && (
                            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                              <a 
                                href={`https://www.google.com/maps/search/?api=1&query=${visit.gpsLatitude},${visit.gpsLongitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="agm-btn agm-btn--secondary"
                                style={{ 
                                  padding: '4px 10px', 
                                  fontSize: '10px', 
                                  minHeight: '28px', 
                                  display: 'inline-flex', 
                                  alignItems: 'center', 
                                  justifyContent: 'center',
                                  textDecoration: 'none',
                                  fontWeight: 700
                                }}
                              >
                                View Location
                              </a>
                              <button
                                onClick={() => handleCopy(visit.gpsLatitude, visit.gpsLongitude, visit.id)}
                                className="agm-btn agm-btn--secondary"
                                style={{ 
                                  padding: '4px 10px', 
                                  fontSize: '10px', 
                                  minHeight: '28px',
                                  fontWeight: 700
                                }}
                              >
                                {copiedId === visit.id ? 'Copied' : 'Copy'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Optional Recent Activity Indicator */}
                {summary?.recentSiteVisits && summary.recentSiteVisits.length > 0 && (
                  <div style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                    Recent activity: Last visit by {summary.recentSiteVisits[0].employeeName} on {formatVisitTime(summary.recentSiteVisits[0].visitTime)}
                  </div>
                )}

                {/* View all site visits navigation action */}
                {onSelectTab && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: '4px' }}>
                    <button 
                      onClick={() => onSelectTab('team-entries')}
                      className="agm-btn agm-btn--secondary"
                      style={{ 
                        fontSize: '11px', 
                        fontWeight: 700, 
                        padding: '6px 16px', 
                        minHeight: '32px',
                        background: 'transparent',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)'
                      }}
                    >
                      View all site visits
                    </button>
                  </div>
                )}
              </>
            );
          })()}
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
