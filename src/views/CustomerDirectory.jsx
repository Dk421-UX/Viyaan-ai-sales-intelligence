import React, { useState, useMemo } from 'react';
import { useSales } from '../context/SalesContext';

export default function CustomerDirectory({ onOpenCustomer }) {
  const { leads, addLead, loading, lastError } = useSales();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // New customer state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const filteredLeads = useMemo(() => {
    if (!searchQuery.trim()) return leads;
    const q = searchQuery.toLowerCase();
    return leads.filter(lead => 
      lead.name.toLowerCase().includes(q) ||
      (lead.phone && lead.phone.includes(q)) ||
      (lead.email && lead.email.toLowerCase().includes(q)) ||
      (lead.buyingStage && lead.buyingStage.toLowerCase().includes(q))
    );
  }, [searchQuery, leads]);

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    setFormError('');

    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        company: source.trim() || undefined, // maps to source/company
        status: 'New'
      };

      const newCust = await addLead(payload, false);
      setName('');
      setPhone('');
      setEmail('');
      setSource('');
      setShowAddModal(false);
      onOpenCustomer(newCust.id);
    } catch (err) {
      if (err.message.includes('DUPLICATE_WARNING')) {
        const proceed = window.confirm(err.message + '\n\nDo you want to ignore this duplicate warning and create the customer profile anyway?');
        if (proceed) {
          try {
            const newCust = await addLead({
              name: name.trim(),
              phone: phone.trim() || undefined,
              email: email.trim() || undefined,
              company: source.trim() || undefined,
              status: 'New'
            }, true);
            setName('');
            setPhone('');
            setEmail('');
            setSource('');
            setShowAddModal(false);
            onOpenCustomer(newCust.id);
          } catch (retryErr) {
            setFormError(retryErr.message);
          }
        }
      } else {
        setFormError(err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const getStageBadgeColor = (stage) => {
    const s = String(stage || '').toLowerCase();
    switch (s) {
      case 'booking ready':
      case 'booking':
        return { background: 'rgba(16, 185, 129, 0.1)', color: 'var(--status-success)' };
      case 'negotiating':
      case 'intent':
      case 'negotiation':
      case 'site visit planned':
      case 'site visit completed':
        return { background: 'rgba(245, 158, 11, 0.1)', color: 'var(--status-warning)' };
      case 'comparing':
      case 'consideration':
      case 'interested':
      case 'interest':
        return { background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' };
      default:
        return { background: 'rgba(107, 114, 128, 0.1)', color: 'var(--text-secondary)' };
    }
  };

  return (
    <div style={pageStyle}>
      {/* Header */}
      <section style={headerStyle}>
        <div>
          <h1 style={titleStyle}>Customers</h1>
          <p style={bodyStyle}>Manage your client directory and sales pipelines.</p>
        </div>
        <button 
          onClick={() => setShowAddModal(true)} 
          style={primaryButtonStyle}
        >
          ➕ Add New Customer
        </button>
      </section>

      {lastError && <div style={errorBannerStyle}>{lastError}</div>}

      {/* Search Bar */}
      <div style={searchBarStyle}>
        <input 
          type="text" 
          placeholder="Search by name, phone, email, or buying stage..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={inputStyle}
        />
      </div>

      {/* Customer Grid */}
      {loading ? (
        <p style={bodyStyle}>Loading customer records...</p>
      ) : filteredLeads.length === 0 ? (
        <div className="content-card" style={emptyStateStyle}>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>No customers found matching your criteria.</p>
        </div>
      ) : (
        <div style={gridStyle}>
          {filteredLeads.map((lead) => {
            const stageStyle = getStageBadgeColor(lead.buyingStage);
            return (
              <div 
                key={lead.id} 
                className="content-card" 
                style={cardStyle}
              >
                <div style={cardHeaderStyle}>
                  <h3 style={cardTitleStyle}>{lead.name}</h3>
                  <span style={{
                    ...badgeStyle,
                    ...stageStyle
                  }}>
                    {lead.buyingStage ? lead.buyingStage.toUpperCase() : 'NEW'}
                  </span>
                </div>

                <div style={cardBodyStyle}>
                  <div style={infoRowStyle}>
                    <span style={labelStyle}>Phone</span>
                    <span style={valueStyle}>{lead.phone || '—'}</span>
                  </div>
                  <div style={infoRowStyle}>
                    <span style={labelStyle}>Email</span>
                    <span style={valueStyle}>{lead.email || '—'}</span>
                  </div>
                  <div style={infoRowStyle}>
                    <span style={labelStyle}>Source</span>
                    <span style={valueStyle}>{lead.company || '—'}</span>
                  </div>
                </div>

                <button 
                  onClick={() => onOpenCustomer(lead.id)}
                  style={viewProfileButtonStyle}
                >
                  View Profile
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Customer Modal */}
      {showAddModal && (
        <div style={modalBackdropStyle}>
          <div className="content-card animate-fade-in" style={modalContentStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>Add New Customer</h2>
              <button 
                onClick={() => setShowAddModal(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '16px' }}
              >
                ✕
              </button>
            </div>

            {formError && <div style={{ ...errorBannerStyle, marginBottom: '12px' }}>{formError}</div>}

            <form onSubmit={handleCreateCustomer} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={formLabelStyle}>
                Full Name *
                <input 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  required 
                  style={formInputStyle} 
                  placeholder="e.g. Ram Kumar"
                />
              </label>

              <label style={formLabelStyle}>
                Phone Number
                <input 
                  type="tel" 
                  value={phone} 
                  onChange={(e) => setPhone(e.target.value)} 
                  style={formInputStyle} 
                  placeholder="e.g. +91 98765 43210"
                />
              </label>

              <label style={formLabelStyle}>
                Email Address
                <input 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  style={formInputStyle} 
                  placeholder="e.g. ram@gmail.com"
                />
              </label>

              <label style={formLabelStyle}>
                Lead Source
                <input 
                  type="text" 
                  value={source} 
                  onChange={(e) => setSource(e.target.value)} 
                  style={formInputStyle} 
                  placeholder="e.g. Website, Newspaper, Walk-in"
                />
              </label>

              <div style={modalActionsStyle}>
                <button 
                  type="button" 
                  onClick={() => setShowAddModal(false)} 
                  style={cancelButtonStyle}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  style={primaryButtonStyle}
                  disabled={saving}
                >
                  {saving ? 'Creating...' : 'Create Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Styling
const pageStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)' };
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' };
const titleStyle = { fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--text-primary)', margin: 0 };
const bodyStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '2px 0 0 0' };
const searchBarStyle = { width: '100%' };
const inputStyle = { width: '100%', height: '40px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-surface)', color: 'var(--text-primary)', padding: '0 14px', fontSize: 'var(--fs-xs)', outline: 'none', boxSizing: 'border-box' };

const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 'var(--sp-4)' };
const cardStyle = { display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--bg-surface)', padding: '16px' };
const cardHeaderStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' };
const cardTitleStyle = { fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 };
const badgeStyle = { fontSize: '9px', fontWeight: 700, padding: '3px 8px', borderRadius: '4px' };

const cardBodyStyle = { display: 'flex', flexDirection: 'column', gap: '6px' };
const infoRowStyle = { display: 'flex', justifyContent: 'space-between', fontSize: '11px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' };
const labelStyle = { color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase', fontSize: '8px' };
const valueStyle = { color: 'var(--text-secondary)', fontWeight: 600 };

const primaryButtonStyle = { height: '36px', border: 'none', borderRadius: 'var(--radius-xs)', background: 'var(--text-primary)', color: 'var(--bg-surface)', padding: '0 14px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' };
const viewProfileButtonStyle = { width: '100%', height: '32px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', fontSize: '11px', fontWeight: 800, cursor: 'pointer', marginTop: '4px' };
const emptyStateStyle = { padding: '32px', textAlign: 'center' };

const errorBannerStyle = { padding: '10px 14px', background: 'rgba(239, 68, 68, 0.08)', color: 'var(--status-error)', fontSize: '11px', fontWeight: 700, borderRadius: 'var(--radius-xs)', borderLeft: '3px solid var(--status-error)' };

// Modal Styles
const modalBackdropStyle = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100, padding: '16px' };
const modalContentStyle = { width: '100%', maxWidth: '400px', background: 'var(--bg-surface)', padding: '20px', borderRadius: 'var(--radius-sm)', boxSizing: 'border-box' };
const formLabelStyle = { display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' };
const formInputStyle = { height: '36px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', padding: '0 12px', fontSize: 'var(--fs-xs)', outline: 'none' };
const modalActionsStyle = { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' };
const cancelButtonStyle = { height: '36px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'transparent', color: 'var(--text-secondary)', padding: '0 14px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' };
