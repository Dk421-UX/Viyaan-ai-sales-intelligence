import React, { useEffect, useRef, useMemo } from 'react';
import { useAI } from '../context/AIContext';
import { useSales } from '../context/SalesContext';

export default function UniversalSearch({ onOpenCustomer, onOpenConversation }) {
  const { searchQuery, searchResults, performSearch, speechTimeline } = useAI();
  const { leads } = useSales();
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, []);

  const localCustomerMatches = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return leads
      .filter(lead => lead.name.toLowerCase().includes(q) || lead.company.toLowerCase().includes(q))
      .map(lead => ({
        id: lead.id,
        type: 'CUSTOMER PROFILE',
        title: lead.name,
        desc: `Stage: ${lead.stage}. Budget: ${lead.budget || 'Pending'}. Contact: ${lead.phone || 'No phone'}.`,
        original: lead
      }));
  }, [searchQuery, leads]);

  const localConversationMatches = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return speechTimeline
      .filter(conv => conv.transcript.toLowerCase().includes(q) || conv.summary.toLowerCase().includes(q))
      .map(conv => ({
        id: conv.id,
        type: 'CONVERSATION TIMELINE',
        title: conv.summary,
        desc: conv.transcript,
        original: conv
      }));
  }, [searchQuery, speechTimeline]);

  const allResults = useMemo(() => {
    return [...localCustomerMatches, ...localConversationMatches, ...searchResults];
  }, [localCustomerMatches, localConversationMatches, searchResults]);

  const handleResultClick = (res) => {
    if (res.type === 'CUSTOMER PROFILE' && onOpenCustomer) {
      onOpenCustomer(res.id);
    } else if (res.type === 'CONVERSATION TIMELINE' && onOpenConversation) {
      onOpenConversation(res.original);
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-5)'
    }}>
      <div>
        <h1 style={{ fontSize: 'var(--fs-lg)', fontWeight: 800, letterSpacing: '-0.02em' }}>Universal Search</h1>
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: '2px' }}>
          Find customers, projects, voice logs, or specifications instantly.
        </p>
      </div>

      {/* Search Input Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        padding: '0 var(--sp-4)',
        height: '48px',
        background: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-strong)',
        borderRadius: 'var(--radius-sm)'
      }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2.5" style={{ marginRight: 'var(--sp-2)' }}>
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input 
          ref={searchInputRef}
          type="text" 
          placeholder="Type e.g. 'Aditya', 'Amber', 'Vaastu'..." 
          value={searchQuery}
          onChange={(e) => performSearch(e.target.value)}
          style={{
            flex: 1,
            fontSize: 'var(--fs-sm)',
            color: 'var(--text-primary)',
            background: 'transparent',
            border: 'none',
            outline: 'none'
          }}
        />
      </div>

      {/* Results Container */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        {searchQuery.trim() === '' ? (
          <div style={{ padding: 'var(--sp-8)', textAlign: 'center', color: 'var(--text-tertiary)' }}>
            <p style={{ fontSize: 'var(--fs-xs)' }}>Start typing to scan through corporate databases, transcripts, and portfolios...</p>
          </div>
        ) : allResults.length === 0 ? (
          <div style={{ padding: 'var(--sp-8)', textAlign: 'center', color: 'var(--text-tertiary)' }}>
            <p style={{ fontSize: 'var(--fs-xs)' }}>No records matched "{searchQuery}"</p>
          </div>
        ) : (
          allResults.map((res, i) => {
            const isClickable = res.type === 'CUSTOMER PROFILE' || res.type === 'CONVERSATION TIMELINE';
            return (
              <div 
                key={i} 
                className="content-card animate-slide-up"
                onClick={() => handleResultClick(res)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--sp-1)',
                  cursor: isClickable ? 'pointer' : 'default',
                  borderLeft: isClickable ? '3px solid var(--accent-primary)' : '1px solid var(--border-subtle)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{
                    fontSize: '8px',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    padding: '3px 8px',
                    borderRadius: '4px',
                    background: res.type.includes('CUSTOMER') ? 'rgba(16, 185, 129, 0.08)' : 'var(--accent-primary-alpha)',
                    color: res.type.includes('CUSTOMER') ? 'var(--accent-secondary)' : 'var(--accent-primary)'
                  }}>{res.type}</span>
                </div>
                <h4 style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, marginTop: '4px' }}>{res.title}</h4>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.4, marginTop: '2px' }}>
                  {res.desc?.length > 200 ? `${res.desc.slice(0, 200)}...` : res.desc}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
