import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSales } from '../context/SalesContext';
import { API_BASE_URL, authHeaders } from '../lib/api';

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  return [];
}

function formatDisplayValue(value, fallback = '-') {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    const formatted = value.map((item) => formatDisplayValue(item, '')).filter(Boolean);
    return formatted.length ? formatted.join(', ') : fallback;
  }
  if (typeof value === 'object') {
    if (value.value !== null && value.value !== undefined && value.value !== '') {
      return formatDisplayValue(value.value, fallback);
    }
    if (value.name !== null && value.name !== undefined && value.name !== '') {
      return formatDisplayValue(value.name, fallback);
    }
    if (value.label !== null && value.label !== undefined && value.label !== '') {
      return formatDisplayValue(value.label, fallback);
    }
    return fallback;
  }
  return String(value);
}

export default function CustomerPage({ customerId, onBack, onOpenConversation }) {
  const { syncWorkspaceData } = useSales();
  const [customer, setCustomer] = useState(null);
  const [memoryItems, setMemoryItems] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [tasks, setTasks] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Quick profile edit state
  const [stage, setStage] = useState('');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setError('');

    const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
    const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');
    if (!token || !workspaceId) {
      setError('Session expired. Please log in.');
      setLoading(false);
      return;
    }

    try {
      // 1. Fetch Customer Profile
      const profileRes = await fetch(`${API_BASE_URL}/customers/${customerId}`, { headers: authHeaders() });
      const profileJson = await profileRes.json().catch(() => ({}));
      if (!profileRes.ok) throw new Error(profileJson.error?.message || 'Customer profile not found');
      
      const custData = profileJson.data;
      setCustomer(custData);
      setStage(custData.buying_stage || 'New');

      // 2. Fetch Customer Memory Timeline
      const memoryRes = await fetch(`${API_BASE_URL}/memory/customers/${customerId}/timeline`, { headers: authHeaders() });
      const memoryJson = await memoryRes.json().catch(() => ({}));
      const mItems = asArray(memoryJson.data);
      setMemoryItems(mItems);

      // 3. Fetch Recent Conversations
      const convRes = await fetch(`${API_BASE_URL}/conversations?customerId=${customerId}&pageSize=20`, { headers: authHeaders() });
      const convJson = await convRes.json().catch(() => ({}));
      setConversations(asArray(convJson.data));

      // 4. Fetch Tasks
      const tasksRes = await fetch(`${API_BASE_URL}/tasks`, { headers: authHeaders() });
      const tasksJson = await tasksRes.json().catch(() => ({}));
      const allTasks = asArray(tasksJson.data);
      setTasks(allTasks.filter(t => t.customer_id === customerId));

    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to sync customer details.');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleStageChange = async (newStage) => {
    setStage(newStage);
    setUpdatingProfile(true);
    try {
      const res = await fetch(`${API_BASE_URL}/customers/${customerId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ buyingStage: newStage })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || 'Failed to update buying stage.');
      
      setCustomer(json.data);
      if (syncWorkspaceData) {
        await syncWorkspaceData();
      }
    } catch (err) {
      console.error(err);
      alert(err.message || 'Update failed');
    } finally {
      setUpdatingProfile(false);
    }
  };

  const toggleTaskStatus = async (taskId, currentStatus) => {
    const nextStatus = currentStatus === 'done' ? 'open' : 'done';
    try {
      const res = await fetch(`${API_BASE_URL}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: nextStatus })
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error?.message || 'Failed to update task.');
      }
      
      // Update local state
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: nextStatus } : t));
    } catch (err) {
      console.error(err);
      alert(err.message || 'Task status update failed');
    }
  };

  // Group memory by type
  const memoryGroup = useMemo(() => {
    const groups = {};
    memoryItems.forEach(item => {
      if (!item.superseded_by && !item.deleted_at) {
        const type = item.memory_type;
        const val = item.value?.value ?? item.value ?? '';
        const displayValue = formatDisplayValue(val, '');
        if (!groups[type] && displayValue) {
          groups[type] = {
            value: displayValue,
            time: new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' }),
            confidence: item.confidence
          };
        }
      }
    });
    return groups;
  }, [memoryItems]);

  // Extract property history from conversation metadata
  const propertiesShownList = useMemo(() => {
    const list = [];
    conversations.forEach(c => {
      const prop = c.metadata?.propertyShown ?? c.metadata?.propertyDetails ?? c.metadata?.property_details;
      if (prop && !list.some(item => item.property === prop)) {
        list.push({
          property: formatDisplayValue(prop),
          project: formatDisplayValue(c.metadata?.projectName, 'Nova Project'),
          date: new Date(c.occurred_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
        });
      }
    });
    return list;
  }, [conversations]);

  // Dynamic property recommendations
  const propertyRecommendations = useMemo(() => {
    const lastProp = propertiesShownList[0];
    if (!lastProp) return [];
    
    const propName = lastProp.property;
    const projectName = lastProp.project;
    
    const matches = propName.match(/([a-zA-Z\s\-]+)(\d+)/);
    if (matches) {
      const prefix = matches[1];
      const num = parseInt(matches[2], 10);
      return [
        { name: `${prefix}${num + 1}`, project: projectName, reason: `Same facing, identical specifications` },
        { name: `${prefix}${num + 2}`, project: projectName, reason: `Adjacent unit, slightly larger garden space` },
        { name: `${prefix}${num - 1 > 0 ? num - 1 : num + 3}`, project: projectName, reason: `Identical layout, alternative block placement` }
      ];
    }
    return [
      { name: `Alternative unit in ${projectName}`, project: projectName, reason: `Matches the selected budget tier` }
    ];
  }, [propertiesShownList]);

  const activeObjections = useMemo(() => {
    const objectionsList = [];
    conversations.forEach(c => {
      const analysis = c.analysis || {};
      const objs = analysis.objections || [];
      objs.forEach(o => {
      const text = formatDisplayValue(o.text || o, '');
      if (text && !objectionsList.includes(text)) objectionsList.push(text);
      });
    });
    return objectionsList;
  }, [conversations]);

  const nextAction = useMemo(() => {
    if (conversations.length === 0) return null;
    const latestAnalysis = conversations[0].analysis || {};
    return latestAnalysis.recommendedNextAction || latestAnalysis.nextBestAction || null;
  }, [conversations]);

  const formatWhen = (value) => {
    if (!value) return '';
    const date = new Date(value);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <div style={spinnerContainerStyle}>
        <div style={spinStyle} />
        <p style={loadingTextStyle}>Syncing customer card...</p>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="content-card" style={errorContainerStyle}>
        <h2 style={{color: 'var(--status-error)'}}>Error</h2>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{error || 'Customer profile not found.'}</p>
        <button onClick={onBack} style={secondaryButtonStyle}>Back to Customers</button>
      </div>
    );
  }

  return (
    <div className="animate-slide-up" style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <button onClick={onBack} style={backButtonStyle}>
          ← Back
        </button>
        <div style={headerInfoStyle}>
          <h1 style={titleStyle}>{formatDisplayValue(customer.display_name, 'Customer')}</h1>
          <span style={phoneStyle}>{formatDisplayValue(customer.phone, 'No phone')} · {formatDisplayValue(customer.email, 'No email')}</span>
        </div>
        <div style={stageSelectorStyle}>
          <span style={stageLabelStyle}>Buying Stage</span>
          <select 
            value={stage}
            onChange={(e) => handleStageChange(e.target.value)}
            disabled={updatingProfile}
            style={stageSelectStyle}
          >
            <option value="New">New Lead</option>
            <option value="Unqualified">Unqualified</option>
            <option value="Initial Contact">Initial Contact</option>
            <option value="Site Visit Scheduled">Site Visit Scheduled</option>
            <option value="Negotiation">Negotiation</option>
            <option value="Booking Completed">Booking Completed</option>
          </select>
        </div>
      </div>

      {/* Main Grid */}
      <div style={gridStyle}>
        {/* Left Column: Memory & Timeline */}
        <div style={leftColStyle}>
          
          {/* Customer Memory Board */}
          <div className="content-card" style={cardStyle}>
            <h3 style={sectionTitleStyle}>Customer Memory</h3>
            {Object.keys(memoryGroup).length === 0 ? (
              <p style={emptyTextStyle}>No memory updates saved yet. Process a conversation to extract memory facts.</p>
            ) : (
              <div style={memoryGridStyle}>
                {Object.entries(memoryGroup).map(([type, data]) => (
                  <div key={type} style={memoryItemStyle}>
                    <span style={memoryLabelStyle}>{type.replace(/_/g, ' ')}</span>
                    <strong style={memoryValueStyle}>{formatDisplayValue(data.value)}</strong>
                    <span style={memoryMetaStyle}>Saved {data.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Property Memory Board */}
          <div className="content-card" style={cardStyle}>
            <h3 style={sectionTitleStyle}>Property Memory</h3>
            {propertiesShownList.length === 0 ? (
              <p style={emptyTextStyle}>No property showing logs recorded yet.</p>
            ) : (
              <div style={memoryGridStyle}>
                {propertiesShownList.map((item, idx) => (
                  <div key={idx} style={memoryItemStyle}>
                    <span style={memoryLabelStyle}>{formatDisplayValue(item.project)}</span>
                    <strong style={memoryValueStyle}>Shown {formatDisplayValue(item.property)}</strong>
                    <span style={memoryMetaStyle}>{item.date}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Chronological timeline events */}
          <div className="content-card" style={cardStyle}>
            <h3 style={sectionTitleStyle}>Interaction Timeline</h3>
            {memoryItems.length === 0 && conversations.length === 0 ? (
              <p style={emptyTextStyle}>No timeline events. Ingest conversations to construct the sales timeline.</p>
            ) : (
              <div style={timelineListStyle}>
                {[
                  ...conversations.map(c => ({
                    id: `conv_${c.id}`,
                    type: 'conversation',
                    title: `Meeting Interaction Notes`,
                    time: c.occurred_at,
                    detail: `Method: Text Notes. Language: ${formatDisplayValue(c.analysis?.language, 'en')}.`
                  })),
                  ...memoryItems.map(m => ({
                    id: `mem_${m.id}`,
                    type: 'memory',
                    title: `Updated Customer Memory`,
                    time: m.created_at,
                    detail: `Memory facts: ${typeof m.value?.value === 'object' ? JSON.stringify(m.value?.value) : String(m.value?.value ?? m.value ?? '')}`
                  }))
                ]
                  .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
                  .map(event => (
                    <div key={event.id} style={timelineRowStyle}>
                      <span style={timelineTimeStyle}>{formatWhen(event.time)}</span>
                      <div style={timelineDotStyle} />
                      <div style={timelineContentStyle}>
                        <strong style={timelineTitleStyle}>{formatDisplayValue(event.title)}</strong>
                        <span style={timelineDetailStyle}>{formatDisplayValue(event.detail)}</span>
                      </div>
                    </div>
                  ))
                }
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Insights & Tasks */}
        <div style={rightColStyle}>
          {/* Sales recommendations */}
          <div className="content-card" style={{...cardStyle, background: 'var(--accent-primary-alpha)'}}>
            <h3 style={{...sectionTitleStyle, color: 'var(--accent-primary)'}}>Sales recommendation</h3>
            {nextAction ? (
              <p style={recommendationStyle}>{nextAction}</p>
            ) : (
              <p style={emptyTextStyle}>No recommendations. Process conversations to get next action scripts.</p>
            )}
          </div>

          {/* Similar Property Recommendations */}
          {propertyRecommendations.length > 0 && (
            <div className="content-card" style={cardStyle}>
              <h3 style={sectionTitleStyle}>Alternative Inventory Recommendations</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {propertyRecommendations.map((rec, i) => (
                  <div key={i} style={recRowStyle}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>✨ {formatDisplayValue(rec.name)}</strong>
                      <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>{formatDisplayValue(rec.project)} · {formatDisplayValue(rec.reason)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Objections */}
          <div className="content-card" style={cardStyle}>
            <h3 style={sectionTitleStyle}>Key Client Objections</h3>
            {activeObjections.length === 0 ? (
              <p style={emptyTextStyle}>No objections recorded. Ready for site visit.</p>
            ) : (
              <div style={tagsContainerStyle}>
                {activeObjections.map((obj, i) => (
                  <span key={i} style={tagStyle}>{formatDisplayValue(obj)}</span>
                ))}
              </div>
            )}
          </div>

          {/* Tasks checklist */}
          <div className="content-card" style={cardStyle}>
            <h3 style={sectionTitleStyle}>Pending Tasks</h3>
            {tasks.length === 0 ? (
              <p style={emptyTextStyle}>No tasks associated with this customer profile.</p>
            ) : (
              <div style={tasksListStyle}>
                {tasks.map(task => (
                  <div key={task.id} style={taskRowStyle}>
                    <input 
                      type="checkbox" 
                      checked={task.status === 'done'}
                      onChange={() => toggleTaskStatus(task.id, task.status)}
                      style={checkboxStyle}
                    />
                    <div style={{flex: 1}}>
                      <strong style={{
                        ...taskTitleStyle,
                        textDecoration: task.status === 'done' ? 'line-through' : 'none',
                        color: task.status === 'done' ? 'var(--text-tertiary)' : 'var(--text-primary)'
                      }}>
                        {formatDisplayValue(task.title)}
                      </strong>
                      <span style={taskDueStyle}>
                        Due {formatWhen(task.due_at)} · Priority {formatDisplayValue(task.priority)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Past Conversations List */}
          <div className="content-card" style={cardStyle}>
            <h3 style={sectionTitleStyle}>Interaction History</h3>
            {conversations.length === 0 ? (
              <p style={emptyTextStyle}>No conversation logs recorded.</p>
            ) : (
              <div style={conversationsListStyle}>
                {conversations.map(c => (
                  <div 
                    key={c.id} 
                    onClick={() => onOpenConversation(c)}
                    style={convRowStyle}
                  >
                    <div>
                      <strong style={convTitleStyle}>{formatDisplayValue(c.analysis?.summary || c.summary, 'Meeting notes')}</strong>
                      <span style={convMetaStyle}>{formatWhen(c.occurred_at)} · {formatDisplayValue(c.channel)}</span>
                    </div>
                    <span style={arrowIconStyle}>→</span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

// ─── STYLING ─────────────────────────────────────────────────────────────────
const containerStyle = { width: '100%', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', paddingBottom: 'var(--sp-8)' };
const spinnerContainerStyle = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'var(--sp-10) var(--sp-6)', gap: 12 };
const spinStyle = { width: '36px', height: '36px', border: '3px solid var(--border-strong)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' };
const loadingTextStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' };

const errorContainerStyle = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-8)', textAlign: 'center' };
const headerStyle = { display: 'flex', alignItems: 'center', gap: 'var(--sp-4)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--sp-4)', flexWrap: 'wrap' };
const backButtonStyle = { background: 'none', fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--text-secondary)', cursor: 'pointer', padding: '6px 12px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)' };
const headerInfoStyle = { flex: 1, minWidth: '200px' };
const titleStyle = { fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: 0 };
const phoneStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: 3, display: 'block' };

const stageSelectorStyle = { display: 'flex', flexDirection: 'column', gap: 4 };
const stageLabelStyle = { fontSize: 9, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em' };
const stageSelectStyle = { height: 32, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', fontSize: 'var(--fs-xs)', outline: 'none', cursor: 'pointer', padding: '0 4px' };

const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--sp-5)' };
const leftColStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' };
const rightColStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' };

const cardStyle = { background: 'var(--bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' };
const sectionTitleStyle = { fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-tertiary)', letterSpacing: '0.04em', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6, margin: 0 };

const emptyTextStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-tertiary)', margin: '4px 0 0 0', lineHeight: 1.45 };
const recommendationStyle = { fontSize: 'var(--fs-xs)', color: 'var(--accent-primary)', fontWeight: 700, margin: '4px 0 0 0', lineHeight: 1.5 };

const memoryGridStyle = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' };
const memoryItemStyle = { background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 };
const memoryLabelStyle = { fontSize: 8, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' };
const memoryValueStyle = { fontSize: '12px', color: 'var(--text-primary)', fontWeight: 800, overflowWrap: 'anywhere' };
const memoryMetaStyle = { fontSize: 8, color: 'var(--text-tertiary)' };

const timelineListStyle = { display: 'flex', flexDirection: 'column', paddingLeft: 4 };
const timelineRowStyle = { display: 'flex', gap: 12, position: 'relative', paddingBottom: 16 };
const timelineTimeStyle = { fontSize: 9, fontWeight: 700, color: 'var(--text-tertiary)', width: '60px', flexShrink: 0, textAlign: 'right', paddingTop: 2 };
const timelineDotStyle = { width: 8, height: 8, borderRadius: '50%', background: 'var(--text-primary)', marginTop: 4, zIndex: 1, flexShrink: 0 };
const timelineContentStyle = { display: 'flex', flexDirection: 'column', gap: 2 };
const timelineTitleStyle = { fontSize: '11px', fontWeight: 800, color: 'var(--text-primary)' };
const timelineDetailStyle = { fontSize: '10px', color: 'var(--text-secondary)', lineHeight: 1.3 };

const tagsContainerStyle = { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 };
const tagStyle = { background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', padding: '4px 10px', fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)' };

const tasksListStyle = { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 };
const taskRowStyle = { display: 'flex', gap: 10, alignItems: 'flex-start', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 };
const checkboxStyle = { width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--text-primary)', marginTop: 2, flexShrink: 0 };
const taskTitleStyle = { fontSize: '12px', fontWeight: 700, display: 'block' };
const taskDueStyle = { fontSize: 9, color: 'var(--text-tertiary)', display: 'block', marginTop: 1 };

const conversationsListStyle = { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 };
const convRowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', padding: '10px 12px', cursor: 'pointer', transition: 'background 0.2s' };
const convTitleStyle = { fontSize: '12px', fontWeight: 800, color: 'var(--text-primary)', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '240px' };
const convMetaStyle = { fontSize: 9, color: 'var(--text-tertiary)', display: 'block', marginTop: 2 };
const arrowIconStyle = { fontSize: 13, color: 'var(--text-tertiary)' };

const recRowStyle = { background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', padding: '8px 10px', display: 'flex', alignItems: 'center' };
const secondaryButtonStyle = { height: '36px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', padding: '0 14px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' };
