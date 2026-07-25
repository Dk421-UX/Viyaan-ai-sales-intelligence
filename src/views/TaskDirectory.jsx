import React, { useEffect, useState } from 'react';
import { API_BASE_URL, authHeaders } from '../lib/api';

async function patchApi(path, body) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body)
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json.data;
}

export default function TaskDirectory() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'completed'

  const fetchTasks = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/tasks`, { headers: authHeaders() });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || 'Failed to load tasks');
      setTasks(json.data || []);
    } catch (err) {
      setError(err.message || 'Tasks sync failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const handleToggleComplete = async (taskId, currentStatus) => {
    const nextStatus = currentStatus === 'done' ? 'open' : 'done';
    try {
      // Optimistic update
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: nextStatus } : t));
      await patchApi(`/tasks/${taskId}`, { status: nextStatus });
    } catch (err) {
      setError(`Failed to update task status: ${err.message}`);
      fetchTasks(); // Revert on failure
    }
  };

  const filteredTasks = tasks.filter(task => {
    const isDone = task.status === 'done';
    if (filter === 'pending') return !isDone;
    if (filter === 'completed') return isDone;
    return true;
  });

  const getPriorityColor = (priority) => {
    const p = String(priority || '').toLowerCase();
    switch (p) {
      case 'urgent':
      case 'high':
        return 'var(--status-error)';
      case 'normal':
        return '#3b82f6';
      default:
        return 'var(--text-tertiary)';
    }
  };

  return (
    <div style={pageStyle}>
      {/* Header */}
      <section style={headerStyle}>
        <div>
          <h1 style={titleStyle}>Tasks & Follow-ups</h1>
          <p style={bodyStyle}>Track and resolve automated client follow-ups.</p>
        </div>
        <button 
          onClick={fetchTasks} 
          style={secondaryButtonStyle}
          disabled={loading}
        >
          {loading ? 'Syncing...' : '🔄 Sync Tasks'}
        </button>
      </section>

      {error && <div style={errorBannerStyle}>{error}</div>}

      {/* Filter Tabs */}
      <div style={filterBarStyle}>
        {['all', 'pending', 'completed'].map(f => (
          <button 
            key={f}
            onClick={() => setFilter(f)}
            style={{
              ...tabStyle,
              background: filter === f ? 'var(--text-primary)' : 'var(--bg-surface-elevated)',
              color: filter === f ? 'var(--bg-surface)' : 'var(--text-primary)'
            }}
          >
            {f.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Tasks List */}
      {loading && tasks.length === 0 ? (
        <p style={bodyStyle}>Loading tasks...</p>
      ) : filteredTasks.length === 0 ? (
        <div className="content-card" style={emptyStateStyle}>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>No tasks found in this view.</p>
        </div>
      ) : (
        <div style={listContainerStyle}>
          {filteredTasks.map((task) => {
            const isDone = task.status === 'done';
            return (
              <div 
                key={task.id} 
                className="content-card animate-fade-in" 
                style={{
                  ...taskCardStyle,
                  opacity: isDone ? 0.6 : 1,
                  borderLeft: `4px solid ${getPriorityColor(task.priority)}`
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1 }}>
                  <input 
                    type="checkbox" 
                    checked={isDone}
                    onChange={() => handleToggleComplete(task.id, task.status)}
                    style={checkboxStyle}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                    <span style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      textDecoration: isDone ? 'line-through' : 'none'
                    }}>
                      {task.title}
                    </span>
                    {task.description && (
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {task.description}
                      </span>
                    )}
                    <div style={{ display: 'flex', gap: '12px', fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                      {task.due_at && (
                        <span>📅 Due: {new Date(task.due_at).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      )}
                      <span>Priority: <span style={{ fontWeight: 700, color: getPriorityColor(task.priority) }}>{String(task.priority).toUpperCase()}</span></span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Styles
const pageStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)' };
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' };
const titleStyle = { fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--text-primary)', margin: 0 };
const bodyStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '2px 0 0 0' };

const filterBarStyle = { display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' };
const tabStyle = { border: 'none', borderRadius: 'var(--radius-xs)', padding: '6px 12px', fontSize: '10px', fontWeight: 800, cursor: 'pointer', outline: 'none' };

const listContainerStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' };
const taskCardStyle = { display: 'flex', alignItems: 'center', gap: '16px', background: 'var(--bg-surface)', padding: '14px 16px', boxSizing: 'border-box' };
const checkboxStyle = { width: '18px', height: '18px', cursor: 'pointer', flexShrink: 0, accentColor: 'var(--text-primary)' };

const secondaryButtonStyle = { height: '36px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', padding: '0 14px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' };
const emptyStateStyle = { padding: '32px', textAlign: 'center' };
const errorBannerStyle = { padding: '10px 14px', background: 'rgba(239, 68, 68, 0.08)', color: 'var(--status-error)', fontSize: '11px', fontWeight: 700, borderRadius: 'var(--radius-xs)', borderLeft: '3px solid var(--status-error)' };
