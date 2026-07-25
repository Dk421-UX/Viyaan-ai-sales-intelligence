import React from 'react';
import { useAI } from '../context/AIContext';

export default function ConversationTimeline() {
  const { speechTimeline } = useAI();

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-5)'
    }}>
      <div>
        <h1 style={{ fontSize: 'var(--fs-lg)', fontWeight: 800, letterSpacing: '-0.02em' }}>Voice Timelines</h1>
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: '2px' }}>
          Historical chronological log of ambient conversation captures.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        {speechTimeline.map((log) => (
          <div 
            key={log.id} 
            className="content-card animate-slide-up"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--sp-3)'
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{log.time}</span>
              <span style={{
                fontSize: '9px',
                fontWeight: 600,
                color: 'var(--status-success)',
                background: 'rgba(16, 185, 129, 0.08)',
                padding: '2px 6px',
                borderRadius: '4px'
              }}>
                {log.status}
              </span>
            </div>

            {/* Spoken Text */}
            <div style={{
              padding: 'var(--sp-3)',
              background: 'var(--bg-surface-elevated)',
              borderRadius: 'var(--radius-sm)',
              fontSize: 'var(--fs-xs)',
              fontStyle: 'italic',
              color: 'var(--text-primary)',
              borderLeft: '3px solid var(--accent-primary)'
            }}>
              "{log.transcript}"
            </div>

            {/* AI Summary */}
            <div>
              <span style={{ fontSize: '9px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                AI Summary & Extract
              </span>
              <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: '2px' }}>
                {log.summary}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
