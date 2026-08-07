import React, { useState } from 'react';

export default function CustomerPulseQrModal({ pulse, customerName, customerPhone, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!pulse) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(pulse.qrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link:', pulse.qrUrl);
    }
  };

  // Clean and format phone number for WhatsApp wa.me
  let cleanPhone = customerPhone ? customerPhone.replace(/\D/g, '') : '';
  if (cleanPhone.length === 10) {
    cleanPhone = '91' + cleanPhone; // Default to India country code for 10-digit numbers
  }

  const shareText = `Hello! Thank you for visiting Nova today. Your feedback helps us improve every customer's experience. Please take less than a minute to share your thoughts with us here: ${pulse.qrUrl}`;
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(shareText)}`;

  const handleWhatsAppSend = async () => {
    // Proactively copy the link for convenience, then open WhatsApp
    await copyLink();
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div role="presentation" style={overlayStyle} onClick={onClose}>
      <section 
        role="dialog" 
        aria-modal="true" 
        aria-labelledby="customer-review-title" 
        style={modalStyle} 
        onClick={(event) => event.stopPropagation()}
      >
        <div style={headerStyle}>
          <div>
            <h2 id="customer-review-title" style={titleStyle}>Send Customer Review</h2>
            <p style={subtitleStyle}>
              Review link generated successfully for <strong>{customerName || 'Customer'}</strong>.
            </p>
          </div>
          <button type="button" aria-label="Close modal" onClick={onClose} style={closeButtonStyle}>×</button>
        </div>

        <div style={linkContainerStyle}>
          <span style={linkLabelStyle}>Review Link</span>
          <p style={linkStyle}>{pulse.qrUrl}</p>
        </div>

        <div style={actionsStyle}>
          <button 
            type="button" 
            onClick={copyLink} 
            style={{ 
              ...secondaryButtonStyle, 
              borderColor: copied ? 'var(--status-success)' : 'var(--border-strong)',
              color: copied ? 'var(--status-success)' : 'var(--text-primary)' 
            }}
          >
            {copied ? '✓ Copied!' : 'Copy Link'}
          </button>
          
          <button 
            type="button" 
            onClick={handleWhatsAppSend} 
            style={primaryButtonStyle}
          >
            Open WhatsApp & Send
          </button>
        </div>
      </section>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 17, 21, 0.65)',
  backdropFilter: 'blur(4px)',
  zIndex: 100,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 20
};

const modalStyle = {
  width: 'min(420px, 100%)',
  background: 'var(--bg-surface)',
  color: 'var(--text-primary)',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border-strong)',
  boxShadow: '0 20px 70px rgba(0,0,0,0.3)',
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: 20,
  animation: 'scaleUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
};

const headerStyle = { 
  display: 'flex', 
  justifyContent: 'space-between', 
  gap: 12, 
  alignItems: 'flex-start' 
};

const titleStyle = { 
  fontSize: '18px', 
  fontWeight: 800, 
  margin: 0, 
  color: 'var(--text-primary)',
  letterSpacing: '-0.02em'
};

const subtitleStyle = { 
  fontSize: '12px', 
  color: 'var(--text-secondary)', 
  marginTop: 6, 
  lineHeight: 1.45 
};

const closeButtonStyle = { 
  width: 28, 
  height: 28, 
  border: '1px solid var(--border-strong)', 
  borderRadius: 'var(--radius-xs)', 
  background: 'var(--bg-surface-elevated)', 
  color: 'var(--text-secondary)', 
  cursor: 'pointer', 
  fontSize: '18px',
  fontWeight: 500,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 0.15s ease'
};

const linkContainerStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6
};

const linkLabelStyle = {
  fontSize: '10px',
  fontWeight: 800,
  textTransform: 'uppercase',
  color: 'var(--text-tertiary)',
  letterSpacing: '0.05em'
};

const linkStyle = { 
  fontSize: '12px', 
  color: 'var(--text-primary)', 
  lineHeight: 1.5, 
  overflowWrap: 'anywhere', 
  margin: 0, 
  padding: '12px 14px', 
  background: 'var(--bg-surface-elevated)', 
  border: '1px solid var(--border-subtle)', 
  borderRadius: 'var(--radius-xs)',
  fontFamily: 'monospace'
};

const actionsStyle = { 
  display: 'flex', 
  justifyContent: 'flex-end', 
  gap: 10, 
  flexWrap: 'wrap',
  marginTop: 4
};

const secondaryButtonStyle = { 
  height: 38, 
  border: '1px solid var(--border-strong)', 
  borderRadius: 'var(--radius-xs)', 
  background: 'var(--bg-surface-elevated)', 
  color: 'var(--text-primary)', 
  padding: '0 16px', 
  fontSize: '12px', 
  fontWeight: 700, 
  cursor: 'pointer',
  transition: 'all 0.15s ease'
};

const primaryButtonStyle = { 
  height: 38, 
  borderRadius: 'var(--radius-xs)', 
  background: 'var(--accent-primary)', 
  color: '#FFFFFF', 
  padding: '0 18px', 
  fontSize: '12px', 
  fontWeight: 700, 
  border: 'none',
  cursor: 'pointer',
  transition: 'all 0.15s ease'
};
