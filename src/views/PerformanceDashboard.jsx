import React, { useEffect, useState, useMemo } from "react";
import { apiRequest, getEmployeeSession } from "../lib/api";

const CATEGORY_LABELS = {
  calls: "Calls",
  meetings: "Meetings",
  site_visits: "Site Visits",
  re_visits: "Re-Visits",
  walk_ins: "Walk-ins",
  drops: "Drops",
  rnr: "RNR",
  bookings: "Bookings",
  follow_ups: "Follow-ups"
};

// Maps KPI category → employee_performance_entries column name
const KPI_COLUMN_MAP = {
  calls: "calls",
  meetings: "meetings",
  site_visits: "site_visits",
  re_visits: "re_visits",
  walk_ins: "walk_ins",
  drops: "drops",
  rnr: "rnr",
  bookings: "bookings",
  follow_ups: "follow_ups"
};

export default function PerformanceDashboard() {
  const session = useMemo(() => getEmployeeSession(), []);
  const role = session?.employee?.role || "employee";
  const workspaceId = session?.workspace?.id;
  const employeeId = session?.employee?.id;

  const isAdmin = role === "admin" || role === "owner";
  const isAgm = role === "manager";
  const isEmployee = role === "employee";

  // Dashboard state tabs
  const [activeTab, setActiveTab] = useState(() => {
    if (isAdmin) return "admin-dashboard";
    if (isAgm) return "agm-dashboard";
    return "emp-dashboard";
  });

  // Common Loading / Error states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // KPI states (Admin + Employee view)
  const [kpis, setKpis] = useState([]);
  const [showKpiForm, setShowKpiForm] = useState(false);
  const [editingKpi, setEditingKpi] = useState(null);
  const [kpiForm, setKpiForm] = useState({
    kpiName: "",
    description: "",
    category: "calls",
    targetValue: "",
    weight: "",
    unit: "count",
    status: "active",
    effectiveDate: new Date().toISOString().split("T")[0]
  });

  // Employee Entry states
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [isEditingEntry, setIsEditingEntry] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState("");
  const [entryForm, setEntryForm] = useState({
    date: new Date().toISOString().split("T")[0],
    calls: "0",
    meetings: "0",
    siteVisits: "0",
    reVisits: "0",
    rnr: "0",
    walkIns: "0",
    drops: "0",
    bookings: "0",
    followUps: "0",
    remarks: ""
  });

  // Data states
  const [empPerformance, setEmpPerformance] = useState({ scores: [], entries: [] });
  const [teamPerformance, setTeamPerformance] = useState({ members: [], stats: {} });
  const [orgPerformance, setOrgPerformance] = useState({ overallScore: 0, totalActiveEmployees: 0, agmComparison: [] });

  // Load KPI master list
  const loadKpis = async () => {
    try {
      const data = await apiRequest("/performance/kpis");
      setKpis(data || []);
    } catch (err) {
      setError(err.message || "Failed to load KPIs.");
    }
  };

  // Load Employee own performance history
  const loadEmployeeData = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/performance/history");
      setEmpPerformance(data || { scores: [], entries: [] });
    } catch (err) {
      setError(err.message || "Failed to load performance metrics.");
    } finally {
      setLoading(false);
    }
  };

  // Load AGM Team performance
  const loadTeamData = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/performance/team");
      setTeamPerformance(data || { members: [], stats: {} });
    } catch (err) {
      setError(err.message || "Failed to load team performance.");
    } finally {
      setLoading(false);
    }
  };

  // Load Admin Organization metrics
  const loadOrgData = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/performance/organization");
      setOrgPerformance(data || { overallScore: 0, totalActiveEmployees: 0, agmComparison: [] });
    } catch (err) {
      setError(err.message || "Failed to load organization performance.");
    } finally {
      setLoading(false);
    }
  };

  // Trigger loads based on active tabs
  useEffect(() => {
    loadKpis();
    if (activeTab === "emp-dashboard") {
      loadEmployeeData();
    } else if (activeTab === "agm-dashboard") {
      loadTeamData();
    } else if (activeTab === "admin-dashboard") {
      loadOrgData();
    }
  }, [activeTab]);

  // Handle KPI submit (Create or Update)
  const handleKpiSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (Number(kpiForm.targetValue) < 0 || Number(kpiForm.weight) < 0) {
      setError("Target and weight must be non-negative values.");
      return;
    }

    try {
      const payload = {
        kpiName: kpiForm.kpiName.trim(),
        description: kpiForm.description.trim(),
        category: kpiForm.category,
        targetValue: Number(kpiForm.targetValue),
        weight: Number(kpiForm.weight),
        unit: kpiForm.unit,
        status: kpiForm.status,
        effectiveDate: kpiForm.effectiveDate
      };

      if (editingKpi) {
        await apiRequest(`/performance/kpis/${editingKpi.id}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
        setSuccess("KPI configurations successfully updated.");
      } else {
        await apiRequest("/performance/kpis", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        setSuccess("KPI Master created successfully.");
      }
      setShowKpiForm(false);
      setEditingKpi(null);
      loadKpis();
    } catch (err) {
      setError(err.message || "Failed to save KPI config.");
    }
  };

  // Toggle KPI activation
  const handleToggleKpiStatus = async (kpi) => {
    setError("");
    setSuccess("");
    try {
      const endpoint = kpi.status === "active" ? "deactivate" : "activate";
      await apiRequest(`/performance/kpis/${kpi.id}/${endpoint}`, {
        method: "PATCH"
      });
      setSuccess(`KPI ${kpi.status === "active" ? "deactivated" : "activated"} successfully.`);
      loadKpis();
    } catch (err) {
      setError(err.message || "Failed to toggle KPI status.");
    }
  };

  // Handle Daily Performance submission
  const handlePerformanceSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Front-end validations
    const calls = Number(entryForm.calls);
    const meetings = Number(entryForm.meetings);
    const siteVisits = Number(entryForm.siteVisits);
    const reVisits = Number(entryForm.reVisits);
    const rnr = Number(entryForm.rnr);
    const walkIns = Number(entryForm.walkIns);
    const drops = Number(entryForm.drops);
    const bookings = Number(entryForm.bookings);
    const followUps = Number(entryForm.followUps);

    if (calls < 0 || meetings < 0 || siteVisits < 0 || reVisits < 0 || rnr < 0 || walkIns < 0 || drops < 0 || bookings < 0 || followUps < 0) {
      setError("Performance metrics cannot be negative.");
      return;
    }

    try {
      const payload = {
        date: entryForm.date,
        calls,
        meetings,
        siteVisits,
        reVisits,
        rnr,
        walkIns,
        drops,
        bookings,
        followUps,
        remarks: entryForm.remarks.trim() || undefined,
        reason: isEditingEntry ? (entryForm.reason?.trim() || "Correction") : undefined
      };

      if (isEditingEntry) {
        await apiRequest(`/performance/daily/${editingEntryId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
        setSuccess("Performance entry updated successfully.");
        setShowEntryModal(false);
        setIsEditingEntry(false);
        loadEmployeeData();
      } else {
        try {
          await apiRequest("/performance/daily", {
            method: "POST",
            body: JSON.stringify(payload)
          });
          setSuccess("Daily performance metrics recorded.");
          setShowEntryModal(false);
          loadEmployeeData();
        } catch (postErr) {
          // 409 Conflict: entry already exists for this date — load it and open in edit mode
          if (postErr?.status === 409 || postErr?.code === "DUPLICATE_ENTRY") {
            const existing = postErr?.details?.existing || postErr?.details;
            const existingId = postErr?.details?.id || existing?.id;
            if (existingId) {
              setEntryForm({
                date: entryForm.date,
                calls: String(existing?.calls ?? calls),
                meetings: String(existing?.meetings ?? meetings),
                siteVisits: String(existing?.site_visits ?? siteVisits),
                reVisits: String(existing?.re_visits ?? reVisits),
                rnr: String(existing?.rnr ?? rnr),
                walkIns: String(existing?.walk_ins ?? walkIns),
                drops: String(existing?.drops ?? drops),
                bookings: String(existing?.bookings ?? bookings),
                followUps: String(existing?.follow_ups ?? followUps),
                remarks: existing?.remarks || entryForm.remarks,
                reason: ""
              });
              setEditingEntryId(existingId);
              setIsEditingEntry(true);
              setError("An entry for this date already exists. You are now editing it.");
            } else {
              setError("An entry already exists for this date. Please use the edit action from your history.");
            }
          } else {
            throw postErr;
          }
        }
      }
    } catch (err) {
      setError(err.message || "Submission failed.");
    }
  };

  // Edit action
  const handleEditEntryClick = (entry) => {
    setEntryForm({
      date: entry.date,
      calls: String(entry.calls ?? 0),
      meetings: String(entry.meetings ?? 0),
      siteVisits: String(entry.site_visits ?? 0),
      reVisits: String(entry.re_visits ?? 0),
      rnr: String(entry.rnr ?? 0),
      walkIns: String(entry.walk_ins ?? 0),
      drops: String(entry.drops ?? 0),
      bookings: String(entry.bookings ?? 0),
      followUps: String(entry.follow_ups ?? 0),
      remarks: entry.remarks || "",
      reason: ""
    });
    setEditingEntryId(entry.id);
    setIsEditingEntry(true);
    setShowEntryModal(true);
  };

  // Format Helper
  const getPeriodLatestScore = (periodType) => {
    const scoreObj = empPerformance.scores?.find(s => s.period_type === periodType);
    return scoreObj ? scoreObj.overall_score : 0;
  };

  // SVG Sparkline Spark Chart generator
  const renderSparkline = (scores = []) => {
    if (scores.length < 2) return null;
    const padding = 10;
    const width = 280;
    const height = 80;
    const maxVal = 100;
    const minVal = 0;

    const points = scores.map((val, idx) => {
      const x = padding + (idx / (scores.length - 1)) * (width - 2 * padding);
      const y = height - padding - ((val - minVal) / (maxVal - minVal)) * (height - 2 * padding);
      return `${x},${y}`;
    }).join(" ");

    return (
      <svg width="100%" height={height} style={{ overflow: "visible" }} viewBox={`0 0 ${width} ${height}`}>
        <polyline
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {scores.map((val, idx) => {
          const x = padding + (idx / (scores.length - 1)) * (width - 2 * padding);
          const y = height - padding - ((val - minVal) / (maxVal - minVal)) * (height - 2 * padding);
          return (
            <circle
              key={idx}
              cx={x}
              cy={y}
              r="4.5"
              fill="var(--bg-app)"
              stroke="var(--accent-primary)"
              strokeWidth="2.5"
            />
          );
        })}
      </svg>
    );
  };

  return (
    <div className="agm-shell animate-fade-in">
      {/* Secondary Navbar */}
      <div className="agm-nav" style={{ position: "static" }}>
        <div className="agm-nav__tabs">
          {isEmployee && (
            <>
              <button
                className={`agm-tab-btn ${activeTab === "emp-dashboard" ? "agm-tab-btn--active" : ""}`}
                onClick={() => setActiveTab("emp-dashboard")}
              >
                My Performance
              </button>
              <button
                className={`agm-tab-btn ${activeTab === "emp-history" ? "agm-tab-btn--active" : ""}`}
                onClick={() => setActiveTab("emp-history")}
              >
                Historical Entries
              </button>
            </>
          )}

          {isAgm && (
            <>
              <button
                className={`agm-tab-btn ${activeTab === "agm-dashboard" ? "agm-tab-btn--active" : ""}`}
                onClick={() => setActiveTab("agm-dashboard")}
              >
                Team Performance
              </button>
              <button
                className={`agm-tab-btn ${activeTab === "agm-team-list" ? "agm-tab-btn--active" : ""}`}
                onClick={() => setActiveTab("agm-team-list")}
              >
                Managers Directory
              </button>
            </>
          )}

          {isAdmin && (
            <>
              <button
                className={`agm-tab-btn ${activeTab === "admin-dashboard" ? "agm-tab-btn--active" : ""}`}
                onClick={() => setActiveTab("admin-dashboard")}
              >
                Organization Overview
              </button>
              <button
                className={`agm-tab-btn ${activeTab === "admin-kpi-management" ? "agm-tab-btn--active" : ""}`}
                onClick={() => setActiveTab("admin-kpi-management")}
              >
                KPI Configurations
              </button>
            </>
          )}
        </div>

        {/* Action button on right of navigation */}
        <div style={{ display: "flex", gap: "var(--sp-2)", alignItems: "center" }}>
          {isEmployee && activeTab === "emp-dashboard" && (
            <button
              className="agm-btn agm-btn--primary"
              onClick={() => {
                setEntryForm({
                  date: new Date().toISOString().split("T")[0],
                  calls: "0",
                  meetings: "0",
                  siteVisits: "0",
                  reVisits: "0",
                  rnr: "0",
                  walkIns: "0",
                  drops: "0",
                  bookings: "0",
                  followUps: "0",
                  remarks: ""
                });
                setIsEditingEntry(false);
                setShowEntryModal(true);
              }}
            >
              Record Daily Entry
            </button>
          )}
          {isAdmin && activeTab === "admin-kpi-management" && (
            <button
              className="agm-btn agm-btn--primary"
              onClick={() => {
                setKpiForm({
                  kpiName: "",
                  description: "",
                  category: "calls",
                  targetValue: "",
                  weight: "",
                  unit: "count",
                  status: "active",
                  effectiveDate: new Date().toISOString().split("T")[0]
                });
                setEditingKpi(null);
                setShowKpiForm(true);
              }}
            >
              Configure KPI
            </button>
          )}
        </div>
      </div>

      {error && <div className="agm-error-banner" role="alert">{error}</div>}
      {success && <div className="agm-success-banner" role="status">{success}</div>}

      {/* ── EMPLOYEE VIEW ─────────────────────────────────────────────────── */}

      {activeTab === "emp-dashboard" && (
        <div className="agm-stack">
          {/* Dashboard Summary Cards */}
          <div className="agm-stat-grid">
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Today's score</span>
                <span className="agm-stat-card__icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                  </svg>
                </span>
              </div>
              <h2 className="agm-stat-card__value">{getPeriodLatestScore("daily")}%</h2>
            </div>
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">This Week</span>
                <span className="agm-stat-card__icon" style={{ color: "var(--accent-secondary)" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="18" y1="20" x2="18" y2="10"></line>
                    <line x1="12" y1="20" x2="12" y2="4"></line>
                    <line x1="6" y1="20" x2="6" y2="14"></line>
                  </svg>
                </span>
              </div>
              <h2 className="agm-stat-card__value">{getPeriodLatestScore("weekly")}%</h2>
            </div>
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">This Month</span>
                <span className="agm-stat-card__icon" style={{ color: "var(--accent-primary)" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                </span>
              </div>
              <h2 className="agm-stat-card__value">{getPeriodLatestScore("monthly")}%</h2>
            </div>
          </div>

          <div className="viyaan-grid">
            {/* Left side: Target progress */}
            <div className="content-card col-span-8 agm-stack">
              <div className="agm-section-header">
                <h3 className="agm-section-header__title">KPI Targets and Progress</h3>
              </div>

              {kpis.filter(k => k.status === "active").map(k => {
                // Find latest performance entry value
                const latestEntry = empPerformance.entries?.[0];
                const col = KPI_COLUMN_MAP[k.category];
                const actual = latestEntry ? Number(latestEntry[col] ?? 0) : 0;
                const percent = Math.min(100, k.target_value > 0 ? Math.round((actual / k.target_value) * 100) : 0);

                return (
                  <div key={k.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                      <span style={{ fontWeight: 800 }}>{k.kpi_name}</span>
                      <span style={{ color: "var(--text-secondary)" }}>
                        {actual} / {k.target_value} {k.unit} ({percent}%)
                      </span>
                    </div>
                    <div style={{ height: 8, width: "100%", background: "var(--bg-surface-elevated)", borderRadius: 4, overflow: "hidden", border: "1px solid var(--border-subtle)" }}>
                      <div
                        style={{
                          height: "100%",
                          width: `${percent}%`,
                          background: "var(--accent-primary)",
                          borderRadius: 4,
                          transition: "width 0.4s ease"
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right side: Performance Trend */}
            <div className="content-card col-span-4 agm-stack">
              <div className="agm-section-header">
                <h3 className="agm-section-header__title">Monthly Score Trend</h3>
              </div>
              {empPerformance.scores?.filter(s => s.period_type === "monthly").length > 1 ? (
                renderSparkline(
                  empPerformance.scores
                    .filter(s => s.period_type === "monthly")
                    .slice(0, 7)
                    .map(s => Number(s.overall_score))
                    .reverse()
                )
              ) : (
                <div className="agm-empty-state">Submit daily performances to log trend data.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "emp-history" && (
        <HistoryTab
          entries={empPerformance.entries || []}
          onEdit={handleEditEntryClick}
        />
      )}

      {/* ── AGM VIEW ────────────────────────────────────────────────────── */}

      {activeTab === "agm-dashboard" && (
        <div className="agm-stack">
          <div className="agm-stat-grid">
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Team average score</span>
                <span className="agm-stat-card__icon" style={{ color: "var(--accent-primary)" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="18" y1="20" x2="18" y2="10"></line>
                    <line x1="12" y1="20" x2="12" y2="4"></line>
                    <line x1="6" y1="20" x2="6" y2="14"></line>
                  </svg>
                </span>
              </div>
              <h2 className="agm-stat-card__value">{teamPerformance.stats?.averageScore ?? 0}%</h2>
            </div>
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Highest Performer</span>
                <span className="agm-stat-card__icon" style={{ fontSize: 16 }}>🏆</span>
              </div>
              <h2 className="agm-stat-card__value" style={{ color: "var(--status-success)" }}>
                {teamPerformance.stats?.highestPerformer?.fullName || "None"}
                <span style={{ fontSize: 12, display: "block", fontWeight: 500, color: "var(--text-secondary)", marginTop: 2 }}>
                  {teamPerformance.stats?.highestPerformer?.score ?? 0}% Score
                </span>
              </h2>
            </div>
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Pending Submissions</span>
                <span className="agm-stat-card__icon" style={{ color: "var(--status-error)" }}>⏱️</span>
              </div>
              <h2 className="agm-stat-card__value" style={{ color: "var(--status-error)" }}>
                {teamPerformance.stats?.pendingEntriesCount ?? 0} Managers
              </h2>
            </div>
          </div>

          <div className="viyaan-grid">
            <div className="content-card col-span-6 agm-stack">
              <div className="agm-section-header">
                <h3 className="agm-section-header__title">Team Leaderboard (Monthly Score)</h3>
              </div>
              <div className="agm-stack" style={{ gap: 8 }}>
                {teamPerformance.members?.map((m) => (
                  <div key={m.id} className="agm-list-row" style={{ padding: "10px 14px", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-xs)" }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 13 }}>{m.fullName}</div>
                      <span style={{ fontSize: 10, color: "var(--text-tertiary)" }}>{m.employeeCode}</span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span style={{ fontSize: 14, fontWeight: 800, color: "var(--accent-primary)" }}>{m.score}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="content-card col-span-6 agm-stack">
              <div className="agm-section-header">
                <h3 className="agm-section-header__title">Pending Submissions</h3>
              </div>
              {teamPerformance.stats?.pendingMembers?.length > 0 ? (
                <div className="agm-stack" style={{ gap: 8 }}>
                  {teamPerformance.stats.pendingMembers.map((m) => (
                    <div key={m.id} className="agm-list-row" style={{ padding: "10px 14px", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-xs)" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 13 }}>{m.fullName}</div>
                        <span style={{ fontSize: 10, color: "var(--text-tertiary)" }}>{m.code}</span>
                      </div>
                      <span className="agm-badge agm-badge--pending">
                        Pending Today
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="agm-empty-state">All team managers have submitted today's performance.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "agm-team-list" && (
        <>
          {/* Desktop/Tablet Table view */}
          <div className="content-card agm-table-section" style={{ padding: 0, overflow: "hidden" }}>
            <div className="agm-section-header" style={{ padding: "16px 20px 0" }}>
              <h3 className="agm-section-header__title">Managers Directory & KPIs</h3>
            </div>
            <div className="agm-table-wrap">
              <table className="agm-data-table">
                <thead>
                  <tr>
                    <th>Manager Name</th>
                    <th>Employee ID</th>
                    <th>Designation</th>
                    <th>Monthly Score</th>
                    <th>Today's Submission</th>
                  </tr>
                </thead>
                <tbody>
                  {teamPerformance.members?.map((m) => (
                    <tr key={m.id}>
                      <td style={{ fontWeight: 800 }}>{m.fullName}</td>
                      <td>{m.employeeCode}</td>
                      <td>{m.designation || "Sales Manager"}</td>
                      <td style={{ fontWeight: 800, color: "var(--accent-primary)" }}>{m.score}%</td>
                      <td>
                        <span className={`agm-badge ${m.hasSubmittedToday ? "agm-badge--completed" : "agm-badge--pending"}`}>
                          {m.hasSubmittedToday ? "Submitted" : "Pending"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards view */}
          <div className="agm-cards-section">
            {teamPerformance.members?.map((m) => (
              <div key={m.id} className="content-card agm-member-card">
                <div className="agm-member-card__header">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="agm-member-card__name">{m.fullName}</div>
                    <div className="agm-member-card__sub">{m.designation || "Sales Manager"} • {m.employeeCode}</div>
                  </div>
                  <span className={`agm-badge ${m.hasSubmittedToday ? "agm-badge--completed" : "agm-badge--pending"}`}>
                    {m.hasSubmittedToday ? "Submitted" : "Pending"}
                  </span>
                </div>
                <div className="agm-member-card__row">
                  <span style={{ fontWeight: 700 }}>Monthly Score:</span>
                  <span style={{ fontWeight: 800, color: "var(--accent-primary)" }}>{m.score}%</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── ADMIN VIEW ────────────────────────────────────────────────────── */}

      {activeTab === "admin-dashboard" && (
        <div className="agm-stack">
          <div className="agm-stat-grid">
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Organization Overall Score</span>
                <span className="agm-stat-card__icon" style={{ color: "var(--accent-primary)" }}>✨</span>
              </div>
              <h2 className="agm-stat-card__value">{orgPerformance.overallScore}%</h2>
            </div>
            <div className="content-card agm-stat-card">
              <div className="agm-stat-card__header">
                <span className="agm-stat-card__label">Total Active Employees</span>
                <span className="agm-stat-card__icon">👥</span>
              </div>
              <h2 className="agm-stat-card__value">{orgPerformance.totalActiveEmployees} Active</h2>
            </div>
          </div>

          {/* Desktop/Tablet Table view */}
          <div className="content-card agm-table-section" style={{ padding: 0, overflow: "hidden" }}>
            <div className="agm-section-header" style={{ padding: "16px 20px 0" }}>
              <h3 className="agm-section-header__title">AGM Team Comparisons</h3>
            </div>
            <div className="agm-table-wrap">
              <table className="agm-data-table">
                <thead>
                  <tr>
                    <th>Team Name</th>
                    <th>Active Managers</th>
                    <th>Average Monthly Score</th>
                  </tr>
                </thead>
                <tbody>
                  {orgPerformance.agmComparison?.map((team) => (
                    <tr key={team.teamId}>
                      <td style={{ fontWeight: 800 }}>{team.teamName}</td>
                      <td>{team.memberCount}</td>
                      <td style={{ fontWeight: 800, color: "var(--accent-primary)" }}>{team.averageScore}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards view */}
          <div className="agm-cards-section">
            {orgPerformance.agmComparison?.map((team) => (
              <div key={team.teamId} className="content-card agm-member-card">
                <div className="agm-member-card__header">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="agm-member-card__name">{team.teamName}</div>
                  </div>
                  <span className="agm-badge agm-badge--accent">{team.memberCount} Managers</span>
                </div>
                <div className="agm-member-card__row">
                  <span style={{ fontWeight: 700 }}>Average Score:</span>
                  <span style={{ fontWeight: 800, color: "var(--accent-primary)" }}>{team.averageScore}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "admin-kpi-management" && (
        <>
          {/* Desktop/Tablet Table view */}
          <div className="content-card agm-table-section" style={{ padding: 0, overflow: "hidden" }}>
            <div className="agm-section-header" style={{ padding: "16px 20px 0" }}>
              <h3 className="agm-section-header__title">KPI Configurations</h3>
            </div>

            <div className="agm-table-wrap">
              <table className="agm-data-table">
                <thead>
                  <tr>
                    <th>KPI Name</th>
                    <th>Category</th>
                    <th>Target Value</th>
                    <th>Weight</th>
                    <th>Unit</th>
                    <th>Effective Date</th>
                    <th>Status</th>
                    <th className="agm-th--right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {kpis.map((kpi) => (
                    <tr key={kpi.id}>
                      <td style={{ fontWeight: 800 }}>{kpi.kpi_name}</td>
                      <td>{CATEGORY_LABELS[kpi.category] || kpi.category}</td>
                      <td>{Number(kpi.target_value).toLocaleString()}</td>
                      <td>{kpi.weight}</td>
                      <td>{kpi.unit}</td>
                      <td>{kpi.effective_date}</td>
                      <td>
                        <span className={`agm-badge ${kpi.status === "active" ? "agm-badge--completed" : "agm-badge--pending"}`}>
                          {kpi.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="agm-td--right">
                        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                          <button className="agm-btn agm-btn--secondary" style={{ minHeight: 30, padding: "4px 10px" }} onClick={() => {
                            setKpiForm({
                              kpiName: kpi.kpi_name,
                              description: kpi.description || "",
                              category: kpi.category,
                              targetValue: String(kpi.target_value),
                              weight: String(kpi.weight),
                              unit: kpi.unit,
                              status: kpi.status,
                              effectiveDate: kpi.effective_date
                            });
                            setEditingKpi(kpi);
                            setShowKpiForm(true);
                          }}>
                            Edit
                          </button>
                          <button
                            className="agm-btn"
                            style={{
                              minHeight: 30,
                              padding: "4px 10px",
                              background: kpi.status === "active" ? "rgba(239, 68, 68, 0.08)" : "rgba(16, 185, 129, 0.08)",
                              color: kpi.status === "active" ? "var(--status-error)" : "var(--status-success)"
                            }}
                            onClick={() => handleToggleKpiStatus(kpi)}
                          >
                            {kpi.status === "active" ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards view */}
          <div className="agm-cards-section">
            {kpis.map((kpi) => (
              <div key={kpi.id} className="content-card agm-member-card">
                <div className="agm-member-card__header">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="agm-member-card__name">{kpi.kpi_name}</div>
                    <div className="agm-member-card__sub">{CATEGORY_LABELS[kpi.category] || kpi.category}</div>
                  </div>
                  <span className={`agm-badge ${kpi.status === "active" ? "agm-badge--completed" : "agm-badge--pending"}`}>
                    {kpi.status === "active" ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="agm-member-card__row">
                  <span style={{ fontWeight: 700 }}>Target:</span>
                  <span>{Number(kpi.target_value).toLocaleString()} {kpi.unit}</span>
                </div>
                <div className="agm-member-card__row">
                  <span style={{ fontWeight: 700 }}>Weight:</span>
                  <span>{kpi.weight}%</span>
                </div>
                <div className="agm-member-card__row">
                  <span style={{ fontWeight: 700 }}>Effective Date:</span>
                  <span>{kpi.effective_date}</span>
                </div>
                <div className="agm-member-card__actions">
                  <button className="agm-btn agm-btn--secondary" onClick={() => {
                    setKpiForm({
                      kpiName: kpi.kpi_name,
                      description: kpi.description || "",
                      category: kpi.category,
                      targetValue: String(kpi.target_value),
                      weight: String(kpi.weight),
                      unit: kpi.unit,
                      status: kpi.status,
                      effectiveDate: kpi.effective_date
                    });
                    setEditingKpi(kpi);
                    setShowKpiForm(true);
                  }}>
                    Edit KPI
                  </button>
                  <button
                    className="agm-btn"
                    style={{
                      background: kpi.status === "active" ? "rgba(239, 68, 68, 0.08)" : "rgba(16, 185, 129, 0.08)",
                      color: kpi.status === "active" ? "var(--status-error)" : "var(--status-success)"
                    }}
                    onClick={() => handleToggleKpiStatus(kpi)}
                  >
                    {kpi.status === "active" ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── DAILY PERFORMANCE SUBMISSION MODAL ──────────────────────────────── */}

      {showEntryModal && (
        <div className="agm-modal-backdrop" onClick={() => setShowEntryModal(false)}>
          <div className="content-card agm-support-modal" onClick={(e) => e.stopPropagation()}>
            <div className="agm-modal__header">
              <h3 className="agm-drawer__name" style={{ margin: 0 }}>{isEditingEntry ? "Edit Performance Entry" : "Record Daily Performance"}</h3>
              <button className="agm-drawer__close-btn" onClick={() => setShowEntryModal(false)}>×</button>
            </div>
            <form onSubmit={handlePerformanceSubmit} className="agm-modal__body">
              <div className="viyaan-grid">
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Date</label>
                  <input
                    type="date"
                    value={entryForm.date}
                    disabled={isEditingEntry}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Calls</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.calls}
                    onChange={(e) => setEntryForm({ ...entryForm, calls: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Meetings</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.meetings}
                    onChange={(e) => setEntryForm({ ...entryForm, meetings: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Site Visits</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.siteVisits}
                    onChange={(e) => setEntryForm({ ...entryForm, siteVisits: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Re-Visits</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.reVisits}
                    onChange={(e) => setEntryForm({ ...entryForm, reVisits: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Walk-ins</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.walkIns}
                    onChange={(e) => setEntryForm({ ...entryForm, walkIns: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Drops</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.drops}
                    onChange={(e) => setEntryForm({ ...entryForm, drops: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">RNR</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.rnr}
                    onChange={(e) => setEntryForm({ ...entryForm, rnr: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Bookings</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.bookings}
                    onChange={(e) => setEntryForm({ ...entryForm, bookings: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Follow-ups</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={entryForm.followUps}
                    onChange={(e) => setEntryForm({ ...entryForm, followUps: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
              </div>
              <div className="agm-form-group" style={{ marginTop: 12 }}>
                <label className="agm-field-label">Remarks</label>
                <textarea
                  value={entryForm.remarks}
                  onChange={(e) => setEntryForm({ ...entryForm, remarks: e.target.value })}
                  className="agm-textarea"
                  rows={2}
                />
              </div>
              {isEditingEntry && (
                <div className="agm-form-group" style={{ marginTop: 12 }}>
                  <label className="agm-field-label">Reason for Edit <span style={{ color: "var(--status-error)" }}>*</span></label>
                  <input
                    type="text"
                    value={entryForm.reason || ""}
                    onChange={(e) => setEntryForm({ ...entryForm, reason: e.target.value })}
                    className="agm-input"
                    required
                    placeholder="Enter reason for modifying this submission"
                  />
                </div>
              )}
              <div className="agm-modal__footer">
                <button type="button" className="agm-btn agm-btn--ghost" onClick={() => setShowEntryModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="agm-btn agm-btn--primary">
                  {isEditingEntry ? "Update Entry" : "Submit Metrics"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── KPI CONFIGURATION MODAL (ADMIN ONLY) ────────────────────────────── */}

      {showKpiForm && (
        <div className="agm-modal-backdrop" onClick={() => setShowKpiForm(false)}>
          <div className="content-card agm-support-modal" onClick={(e) => e.stopPropagation()}>
            <div className="agm-modal__header">
              <h3 className="agm-drawer__name" style={{ margin: 0 }}>{editingKpi ? "Edit KPI Config" : "Configure New KPI"}</h3>
              <button className="agm-drawer__close-btn" onClick={() => setShowKpiForm(false)}>×</button>
            </div>
            <form onSubmit={handleKpiSubmit} className="agm-modal__body">
              <div className="viyaan-grid">
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">KPI Name</label>
                  <input
                    type="text"
                    value={kpiForm.kpiName}
                    onChange={(e) => setKpiForm({ ...kpiForm, kpiName: e.target.value })}
                    className="agm-input"
                    required
                    placeholder="e.g. Daily Calls Target"
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Category Mapping</label>
                  <select
                    value={kpiForm.category}
                    onChange={(e) => setKpiForm({ ...kpiForm, category: e.target.value })}
                    className="agm-select"
                  >
                    <option value="calls">Calls</option>
                    <option value="meetings">Meetings</option>
                    <option value="site_visits">Site Visits</option>
                    <option value="re_visits">Re-Visits</option>
                    <option value="walk_ins">Walk-ins</option>
                    <option value="drops">Drops</option>
                    <option value="rnr">RNR (Ring No Response)</option>
                    <option value="bookings">Bookings</option>
                    <option value="follow_ups">Follow-ups</option>
                  </select>
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Target Value</label>
                  <input
                    type="number"
                    min="0"
                    value={kpiForm.targetValue}
                    onChange={(e) => setKpiForm({ ...kpiForm, targetValue: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Weight (Out of 100 overall)</label>
                  <input
                    type="number"
                    min="0"
                    value={kpiForm.weight}
                    onChange={(e) => setKpiForm({ ...kpiForm, weight: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Unit of Measure</label>
                  <select
                    value={kpiForm.unit}
                    onChange={(e) => setKpiForm({ ...kpiForm, unit: e.target.value })}
                    className="agm-select"
                  >
                    <option value="count">Count (Numbers)</option>
                    <option value="amount">Amount (Currency ₹)</option>
                    <option value="percentage">Percentage (%)</option>
                  </select>
                </div>
                <div className="agm-form-group col-span-6">
                  <label className="agm-field-label">Effective Date</label>
                  <input
                    type="date"
                    value={kpiForm.effectiveDate}
                    onChange={(e) => setKpiForm({ ...kpiForm, effectiveDate: e.target.value })}
                    className="agm-input"
                    required
                  />
                </div>
              </div>
              <div className="agm-form-group" style={{ marginTop: 12 }}>
                <label className="agm-field-label">KPI Description</label>
                <textarea
                  value={kpiForm.description}
                  onChange={(e) => setKpiForm({ ...kpiForm, description: e.target.value })}
                  className="agm-textarea"
                  rows={2}
                  placeholder="Provide guidance on how to satisfy this KPI..."
                />
              </div>
              <div className="agm-modal__footer">
                <button type="button" className="agm-btn agm-btn--ghost" onClick={() => { setShowKpiForm(false); setEditingKpi(null); }}>
                  Cancel
                </button>
                <button type="submit" className="agm-btn agm-btn--primary">
                  {editingKpi ? "Save Changes" : "Create KPI"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── HISTORY TAB COMPONENT ───────────────────────────────────────────────────

function HistoryTab({ entries, onEdit }) {
  const [search, setSearch] = React.useState("");
  const [filterMonth, setFilterMonth] = React.useState("");

  const filtered = React.useMemo(() => {
    let result = entries || [];
    if (filterMonth) {
      result = result.filter(e => e.date && e.date.startsWith(filterMonth));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(e => e.date?.toLowerCase().includes(q) || e.remarks?.toLowerCase().includes(q));
    }
    return result;
  }, [entries, search, filterMonth]);

  const formatDate = (d) => {
    if (!d) return "—";
    try {
      return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    } catch { return d; }
  };

  const formatUpdated = (ts) => {
    if (!ts) return null;
    try {
      return new Date(ts).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch { return null; }
  };

  const METRICS = [
    ["Calls",      e => e.calls      ?? 0],
    ["Meetings",   e => e.meetings   ?? 0],
    ["Site Visits",e => e.site_visits?? 0],
    ["Re-Visits",  e => e.re_visits  ?? 0],
    ["Walk-ins",   e => e.walk_ins   ?? 0],
    ["Drops",      e => e.drops      ?? 0],
    ["RNR",        e => e.rnr        ?? 0],
    ["Bookings",   e => e.bookings   ?? 0],
    ["Follow-ups", e => e.follow_ups ?? 0],
  ];

  return (
    <div className="content-card" style={{ padding: 0, overflow: "hidden" }}>

      {/* Header + Toolbar */}
      <div style={{ padding: "16px 20px 0" }}>
        <h3 style={{ fontSize: 14, fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>Performance Submission History</h3>
        
        <div className="agm-filter-bar" style={{ marginTop: 14, marginBottom: 16 }}>
          <div className="agm-filter-bar__search">
            <input
              type="text"
              placeholder="Search by date or remarks…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="agm-input"
            />
          </div>
          <div style={{ flex: "1 1 120px" }}>
            <input
              type="month"
              value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)}
              className="agm-input"
            />
          </div>
          {(search || filterMonth) && (
            <button
              onClick={() => { setSearch(""); setFilterMonth(""); }}
              className="agm-btn agm-btn--secondary"
              style={{ minHeight: 40 }}
            >
              Clear
            </button>
          )}
          <span className="agm-filter-bar__count">
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"}
          </span>
        </div>
      </div>

      {/* Desktop and Tablet table view */}
      <div className="agm-table-section">
        <div className="agm-table-wrap">
          <table className="agm-data-table" style={{ minWidth: 860 }}>
            <thead>
              <tr style={{ position: "sticky", top: 0, zIndex: 2 }}>
                <th style={{ minWidth: 96 }}>Date</th>
                {METRICS.map(([label]) => {
                  const minor = ["Re-Visits", "Walk-ins", "Drops", "RNR"].includes(label);
                  return (
                    <th key={label} className={`agm-th--right ${minor ? 'hide-on-tablet' : ''}`} style={{ minWidth: 72 }}>
                      {label}
                    </th>
                  );
                })}
                <th className="agm-th--right" style={{ minWidth: 64 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? filtered.map((entry) => (
                <tr key={entry.id}>
                  <td style={{ fontWeight: 800, whiteSpace: "nowrap" }}>{formatDate(entry.date)}</td>
                  {METRICS.map(([label, getter]) => {
                    const minor = ["Re-Visits", "Walk-ins", "Drops", "RNR"].includes(label);
                    return (
                      <td key={label} className={`agm-td--right ${minor ? 'hide-on-tablet' : ''}`}>
                        {getter(entry)}
                      </td>
                    );
                  })}
                  <td className="agm-td--right">
                    <button className="agm-btn agm-btn--secondary" style={{ minHeight: 30, padding: "4px 10px" }} onClick={() => onEdit(entry)}>Edit</button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={METRICS.length + 2} style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-tertiary)", fontSize: 12 }}>
                    No entries match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile view stacked cards */}
      <div className="agm-cards-section">
        {filtered.length > 0 ? filtered.map((entry) => {
          const updatedStr = formatUpdated(entry.updated_at || entry.created_at);
          return (
            <div key={entry.id} className="content-card agm-entry-card" style={{ border: "1px solid var(--border-subtle)", borderRadius: 12, width: "100%", boxSizing: "border-box" }}>
              {/* Card header */}
              <div className="agm-entry-card__header">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="agm-entry-card__date">
                    {formatDate(entry.date)}
                  </div>
                  {updatedStr && (
                    <div style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 2 }}>
                      Updated {updatedStr}
                    </div>
                  )}
                </div>
                <button className="agm-btn agm-btn--secondary" style={{ minHeight: 32, padding: "4px 12px" }} onClick={() => onEdit(entry)}>Edit</button>
              </div>

              {/* Metric grid */}
              <div className="agm-entry-metric-grid">
                {METRICS.map(([label, getter]) => (
                  <div key={label} className="agm-entry-metric-cell">
                    <div className="agm-entry-metric-cell__label">{label}</div>
                    <div className="agm-entry-metric-cell__value">{getter(entry)}</div>
                  </div>
                ))}
              </div>

              {/* Remarks */}
              {entry.remarks && (
                <div className="agm-entry-remarks">
                  <span className="agm-entry-remarks__label">Remarks</span>
                  <div>{entry.remarks}</div>
                </div>
              )}
            </div>
          );
        }) : (
          <div className="agm-empty-state">
            {search || filterMonth ? "No entries match your filters." : "No performance entries found."}
          </div>
        )}
      </div>
    </div>
  );
}
