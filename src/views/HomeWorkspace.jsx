import React, { useEffect, useMemo, useState } from 'react';
import { useAI } from '../context/AIContext';
import { useSales } from '../context/SalesContext';
import { API_BASE_URL, authHeaders, getEmployeeSession } from '../lib/api';
import PlotExplorerButton from '../components/PlotExplorerButton';

function formatWhen(value) {
  if (!value) return 'No date';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No date';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function isManagerPosition(position) {
  return /manager|admin|director/i.test(position || '');
}

export default function HomeWorkspace({ onStartAnalysis, onOpenCustomer, onOpenConversation }) {
  const { activeInsight, extractedCard, speechTimeline, timelineLoading } = useAI();
  const { leads, projects, loading, lastError } = useSales();
  const [tasks, setTasks] = useState([]);
  const [knowledgeUpdates, setKnowledgeUpdates] = useState([]);
  const [dashboardError, setDashboardError] = useState('');
  const [teamInfo, setTeamInfo] = useState(null);
  const [teamLoading, setTeamLoading] = useState(true);

  const session = useMemo(() => getEmployeeSession(), []);
  const employee = session?.employee || {
    name: sessionStorage.getItem('viyaan_employee_name') || localStorage.getItem('viyaan_employee_name') || 'Employee',
    position: sessionStorage.getItem('viyaan_employee_position') || localStorage.getItem('viyaan_employee_position') || 'Employee'
  };
  const managerView = isManagerPosition(employee.position);
  const greeting = useMemo(() => {
    const hours = new Date().getHours();
    if (hours < 12) return 'Good morning';
    if (hours < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  useEffect(() => {
    const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
    const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');
    if (!token || !workspaceId) return;

    let active = true;
    Promise.all([
      fetch(`${API_BASE_URL}/tasks`, { headers: authHeaders() }),
      fetch(`${API_BASE_URL}/knowledge/documents?status=approved&pageSize=10`, { headers: authHeaders() })
    ])
      .then(async ([taskRes, knowledgeRes]) => {
        const taskJson = await taskRes.json().catch(() => ({}));
        const knowledgeJson = await knowledgeRes.json().catch(() => ({}));
        if (!taskRes.ok) throw new Error(taskJson.error?.message || 'Failed to load tasks.');
        if (!knowledgeRes.ok) throw new Error(knowledgeJson.error?.message || 'Failed to load knowledge.');
        if (!active) return;
        setTasks(taskJson.data || []);
        setKnowledgeUpdates(knowledgeJson.data || []);
      })
      .catch((err) => {
        if (active) setDashboardError(err.message || 'Dashboard sync failed.');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setTeamLoading(true);
    fetch(`${API_BASE_URL}/agm-teams/my-team`, { headers: authHeaders() })
      .then((res) => res.json())
      .then((json) => {
        if (active && json.ok && json.data) {
          setTeamInfo(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setTeamLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pendingTasks = tasks.filter((task) => task.status !== 'done' && task.status !== 'cancelled');
  const recentRecordings = speechTimeline.slice(0, 4);
  const recentCustomers = leads.slice(0, 4);

  const statCards = [
    { label: 'Today', value: speechTimeline.length, detail: timelineLoading ? 'Syncing' : 'active logs' },
    { label: 'Active Customers', value: leads.length, detail: loading ? 'Syncing CRM' : 'managed profiles' },
    { label: 'Follow-ups', value: pendingTasks.length, detail: 'AI generated' },
    { label: 'Knowledge', value: knowledgeUpdates.length, detail: 'grounded sources' }
  ];

  return (
    <div style={pageStyle}>
      {/* Header */}
      <section style={headerStyle}>
        <div>
          <h1 style={headlineStyle}>{greeting}, {employee.name}</h1>
          <p style={subheadStyle}>
            {employee.position} {employee.department ? `· ${employee.department}` : ''}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <PlotExplorerButton variant="header" />
          <button onClick={onStartAnalysis} style={startAnalysisBtnStyle}>
            New Activity
          </button>
        </div>
      </section>

      {(dashboardError || lastError) && (
        <div style={warningStyle}>{dashboardError || lastError}</div>
      )}

      {/* Team Hierarchy Cards */}
      {!teamLoading && teamInfo && (
        <section style={teamSectionStyle}>
          <div className="content-card" style={teamCardStyle}>
            <span style={teamLabelStyle}>{managerView ? 'Managing Team' : 'Assigned Team'}</span>
            <strong style={teamValueStyle}>{teamInfo.teamName || teamInfo.team_name}</strong>
            <span style={teamHelperStyle}>Nova Sales Hierarchy</span>
          </div>
          {!managerView && teamInfo.agm && (
            <div className="content-card" style={teamCardStyle}>
              <span style={teamLabelStyle}>Assigned AGM</span>
              <strong style={teamValueStyle}>{teamInfo.agm.full_name}</strong>
              <span style={teamHelperStyle}>{teamInfo.agm.email || 'No Email'} · {teamInfo.agm.phone || 'No Phone'}</span>
            </div>
          )}
        </section>
      )}

      {/* Metrics Row */}
      <section style={statsGridStyle}>
        {statCards.map((card) => (
          <div key={card.label} className="content-card" style={statCardStyle}>
            <span style={statLabelStyle}>{card.label}</span>
            <strong style={statValueStyle}>{card.value}</strong>
            <span style={statDetailStyle}>{card.detail}</span>
          </div>
        ))}
      </section>

      {/* Primary Call-to-Action Card */}
      <div 
        className="content-card content-card-interactive animate-slide-up" 
        onClick={onStartAnalysis} 
        style={welcomeCardStyle}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
          <span style={welcomeBadgeStyle}>Viyaan AI V3</span>
          <h2 style={welcomeTitleStyle}>Activity Insights</h2>
          <p style={welcomeCopyStyle}>Pasted notes, text transcripts, or uploaded audio recordings are mapped automatically to customer profile timelines and follow-up lists.</p>
        </div>
        <div style={arrowRightStyle}>→</div>
      </div>

      {/* Main Two Column dashboard */}
      <section style={twoColumnStyle}>
        
        {/* Recent Customers List */}
        <div className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Recent Customers</h2>
          {recentCustomers.length === 0 ? (
            <div style={emptyOnboardingStyle}>
              <h4 style={emptyTitleStyle}>No Customers Yet</h4>
              <p style={emptyDescStyle}>Create your first customer profile to start tracking sales requirements and timeline logs.</p>
            </div>
          ) : (
            <div style={rowsListStyle}>
              {recentCustomers.map((lead) => (
                <div 
                  key={lead.id} 
                  onClick={() => onOpenCustomer(lead.id)}
                  style={clickableRowStyle}
                >
                  <div>
                    <strong style={rowTitleStyle}>{lead.name}</strong>
                    <p style={rowMetaStyle}>{lead.stage} · {lead.metadata?.interest || 'No project interest specified'}</p>
                  </div>
                  <span style={miniBadgeStyle}>{lead.status || 'New'}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tasks Checklist */}
        <div className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Action Items</h2>
          {pendingTasks.length === 0 ? (
            <div style={emptyOnboardingStyle}>
              <h4 style={emptyTitleStyle}>No Tasks Yet</h4>
              <p style={emptyDescStyle}>Your follow-ups and checklist items will appear here automatically when you process conversations.</p>
            </div>
          ) : (
            <div style={rowsListStyle}>
              {pendingTasks.slice(0, 4).map((task) => (
                <div 
                  key={task.id} 
                  onClick={() => task.customer_id && onOpenCustomer(task.customer_id)}
                  style={clickableRowStyle}
                >
                  <div>
                    <strong style={rowTitleStyle}>{task.title}</strong>
                    <p style={rowMetaStyle}>{formatWhen(task.due_at)} · Priority {task.priority}</p>
                  </div>
                  <span style={{...miniBadgeStyle, color: 'var(--accent-primary)'}}>{task.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent recordings and Timeline events */}
      <section className="content-card" style={panelStyle}>
        <div style={sectionHeaderStyle}>
          <h2 style={sectionTitleStyle}>Recent Timelines</h2>
          <span style={miniBadgeStyle}>{recentRecordings.length} captured</span>
        </div>
        {recentRecordings.length === 0 ? (
          <div style={emptyOnboardingStyle}>
            <h4 style={emptyTitleStyle}>No Activity Yet</h4>
            <p style={emptyDescStyle}>Submit a text transcript or audio recording to generate intelligence insights.</p>
          </div>
        ) : (
          <div style={rowsListStyle}>
            {recentRecordings.map((item) => (
              <div 
                key={item.id} 
                onClick={() => onOpenConversation(item)}
                style={clickableTimelineRowStyle}
              >
                <span style={timeStyle}>{item.time}</span>
                <div>
                  <strong style={rowTitleStyle}>{item.summary}</strong>
                  <p style={rowMetaStyle}>{item.transcript?.slice(0, 140)}{item.transcript?.length > 140 ? '...' : ''}</p>
                </div>
                <span style={arrowStyle}>→</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={twoColumnStyle}>
        {/* Customer Memory board */}
        <div className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Real-time Insights Summary</h2>
          {extractedCard.customer && extractedCard.customer !== '-' ? (
            <div style={insightGridStyle}>
              {[
                ['Active Customer', extractedCard.customer],
                ['Interest Project', extractedCard.project],
                ['Budget Quote', extractedCard.budget],
                ['Buying Stage', extractedCard.interest],
                ['Pain Point Objection', extractedCard.objection],
                ['Follow-up Task', extractedCard.followUp]
              ].map(([label, value]) => (
                <div key={label} style={fieldStyle}>
                  <span style={fieldLabelStyle}>{label}</span>
                  <strong style={fieldValueStyle}>{value || '-'}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div style={emptyOnboardingStyle}>
              <h4 style={emptyTitleStyle}>No Analytics Yet</h4>
              <p style={emptyDescStyle}>Insights will appear automatically as you process client interactions.</p>
            </div>
          )}
        </div>

        {/* Knowledge Updates */}
        <div className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Knowledge Grounding</h2>
          {knowledgeUpdates.length === 0 ? (
            <div style={emptyOnboardingStyle}>
              <h4 style={emptyTitleStyle}>No Grounding Knowledge</h4>
              <p style={emptyDescStyle}>Managers can index manuals or websites in the Admin Portal to ground AI responses.</p>
            </div>
          ) : (
            <div style={rowsListStyle}>
              {knowledgeUpdates.slice(0, 4).map((item) => (
                <div key={item.id || item.title} style={staticRowStyle}>
                  <div>
                    <strong style={rowTitleStyle}>{item.title}</strong>
                    <p style={rowMetaStyle}>{item.summary || item.content?.slice(0, 140) || 'Grounding document'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Manager Panel */}
      {managerView && (
        <section className="content-card" style={panelStyle}>
          <div style={sectionHeaderStyle}>
            <div>
              <h2 style={sectionTitleStyle}>Manager Control Summary</h2>
              <p style={sectionCopyStyle}>Activity and opportunity pipeline analytics across all employees.</p>
            </div>
            <span style={miniBadgeStyle}>Manager view</span>
          </div>
          <div style={insightGridStyle}>
            <div style={fieldStyle}><span style={fieldLabelStyle}>Activities</span><strong style={fieldValueStyle}>{speechTimeline.length}</strong></div>
            <div style={fieldStyle}><span style={fieldLabelStyle}>Pipeline Lead Count</span><strong style={fieldValueStyle}>{leads.length}</strong></div>
            <div style={fieldStyle}><span style={fieldLabelStyle}>Projects Catalog</span><strong style={fieldValueStyle}>{projects.length}</strong></div>
            <div style={fieldStyle}><span style={fieldLabelStyle}>High Risk Tasks</span><strong style={fieldValueStyle}>{pendingTasks.filter((task) => task.priority === 'high' || task.priority === 'urgent').length}</strong></div>
          </div>
        </section>
      )}
    </div>
  );
}

// ─── STYLING ─────────────────────────────────────────────────────────────────
const pageStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--sp-5)',
  paddingBottom: 'var(--sp-6)'
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 'var(--sp-3)',
  flexWrap: 'wrap'
};

const headlineStyle = {
  fontSize: 'var(--fs-lg)',
  fontWeight: 800,
  color: 'var(--text-primary)',
  lineHeight: 1.15,
  letterSpacing: '-0.02em'
};

const subheadStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-secondary)',
  marginTop: 4
};

const startAnalysisBtnStyle = {
  height: 40,
  padding: '0 var(--sp-4)',
  background: 'var(--text-primary)',
  color: 'var(--bg-surface)',
  borderRadius: 'var(--radius-sm)',
  fontSize: 11,
  fontWeight: 800,
  border: 'none',
  cursor: 'pointer',
  boxShadow: 'var(--shadow-card)'
};

const statsGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 'var(--sp-3)'
};

const statCardStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  background: 'var(--bg-surface)'
};

const statLabelStyle = {
  fontSize: 8,
  fontWeight: 800,
  color: 'var(--text-tertiary)',
  textTransform: 'uppercase'
};

const statValueStyle = {
  fontSize: 'var(--fs-md)',
  color: 'var(--text-primary)',
  lineHeight: 1,
  fontWeight: 800
};

const statDetailStyle = {
  fontSize: 10,
  color: 'var(--text-secondary)'
};

// Welcome Card CTA
const welcomeCardStyle = {
  background: 'var(--bg-surface-elevated)',
  border: '1px solid var(--border-strong)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 'var(--sp-4)',
  padding: 'var(--sp-5)'
};

const welcomeBadgeStyle = {
  fontSize: 8,
  fontWeight: 800,
  background: 'var(--accent-primary-alpha)',
  color: 'var(--accent-primary)',
  padding: '3px 8px',
  borderRadius: '4px',
  alignSelf: 'flex-start',
  textTransform: 'uppercase'
};

const welcomeTitleStyle = {
  fontSize: 'var(--fs-sm)',
  fontWeight: 800,
  color: 'var(--text-primary)'
};

const welcomeCopyStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-secondary)',
  lineHeight: 1.45
};

const arrowRightStyle = {
  fontSize: 'var(--fs-md)',
  color: 'var(--text-secondary)',
  fontWeight: 'bold'
};

const panelStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--sp-3)',
  background: 'var(--bg-surface)'
};

const sectionHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 'var(--sp-3)'
};

const sectionTitleStyle = {
  fontSize: 'var(--fs-sm)',
  fontWeight: 800,
  color: 'var(--text-primary)'
};

const sectionCopyStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-secondary)',
  lineHeight: 1.45,
  marginTop: 4
};

const miniBadgeStyle = {
  fontSize: 8,
  fontWeight: 800,
  color: 'var(--accent-secondary)',
  background: 'var(--bg-surface-elevated)',
  borderRadius: 'var(--radius-xs)',
  padding: '3px 6px',
  whiteSpace: 'nowrap'
};

const twoColumnStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
  gap: 'var(--sp-3)'
};

const rowsListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 0
};

const clickableRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 'var(--sp-3)',
  borderTop: '1px solid var(--border-subtle)',
  padding: 'var(--sp-3) 0',
  cursor: 'pointer',
  transition: 'opacity var(--tr-fast)'
};

const clickableTimelineRowStyle = {
  display: 'grid',
  gridTemplateColumns: '80px 1fr auto',
  gap: 'var(--sp-3)',
  borderTop: '1px solid var(--border-subtle)',
  padding: 'var(--sp-3) 0',
  cursor: 'pointer',
  alignItems: 'center'
};

const staticRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: 'var(--sp-3)',
  borderTop: '1px solid var(--border-subtle)',
  padding: 'var(--sp-3) 0'
};

const rowTitleStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-primary)',
  lineHeight: 1.35,
  fontWeight: 700
};

const rowMetaStyle = {
  fontSize: 10,
  color: 'var(--text-secondary)',
  lineHeight: 1.4,
  marginTop: 3
};

const timeStyle = {
  fontSize: 10,
  color: 'var(--text-tertiary)',
  lineHeight: 1.35
};

const arrowStyle = {
  color: 'var(--text-tertiary)',
  fontSize: 'var(--fs-xs)'
};

const warningStyle = {
  padding: '10px 12px',
  borderRadius: 'var(--radius-xs)',
  background: 'rgba(239, 68, 68, 0.08)',
  borderLeft: '3px solid var(--status-error)',
  color: 'var(--status-error)',
  fontSize: 11,
  fontWeight: 700
};

const insightGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 'var(--sp-3)'
};

const fieldStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
  minWidth: 0
};

const fieldLabelStyle = {
  fontSize: 8,
  fontWeight: 800,
  color: 'var(--text-tertiary)',
  textTransform: 'uppercase'
};

const fieldValueStyle = {
  fontSize: 'var(--fs-xs)',
  color: 'var(--text-primary)',
  lineHeight: 1.35,
  overflowWrap: 'anywhere'
};

// Onboarding Empty States Styles
const emptyOnboardingStyle = {
  padding: 'var(--sp-6) var(--sp-4)',
  textAlign: 'center',
  background: 'var(--bg-app)',
  border: '1px dashed var(--border-strong)',
  borderRadius: 'var(--radius-xs)',
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  margin: '8px 0'
};

const emptyTitleStyle = {
  fontSize: 'var(--fs-xs)',
  fontWeight: 800,
  color: 'var(--text-primary)'
};

const emptyDescStyle = {
  fontSize: 10,
  color: 'var(--text-secondary)',
  lineHeight: 1.45,
  maxWidth: '280px',
  margin: '0 auto'
};

const teamSectionStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 'var(--sp-3)', width: '100%' };
const teamCardStyle = { display: 'flex', flexDirection: 'column', gap: 4, background: 'var(--bg-surface)', border: '1px solid var(--border-strong)', padding: 'var(--sp-4)', borderRadius: 'var(--radius-xs)' };
const teamLabelStyle = { fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' };
const teamValueStyle = { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--text-primary)' };
const teamHelperStyle = { fontSize: 10, color: 'var(--text-secondary)' };
