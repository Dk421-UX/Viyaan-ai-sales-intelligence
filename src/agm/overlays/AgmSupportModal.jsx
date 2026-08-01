import React from 'react';

/**
 * AgmSupportModal
 * ───────────────
 * Touch-friendly support logging console.
 * Implements stacking button structures and safe-area controls.
 */
export default function AgmSupportModal({
  supportEmployee,
  supportText,
  setSupportText,
  supportSubmitting,
  supportSuccessMsg,
  onClose,
  onSubmit,
}) {
  return (
    <div className="agm-modal-backdrop" onClick={onClose}>
      <div
        className="agm-support-modal animate-slide-up"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Support Console"
      >
        {/* Header Block */}
        <div className="agm-modal__header">
          <div style={{ minWidth: 0, flex: 1 }}>
            <span className="agm-drawer__eyebrow">Team Support Console</span>
            <h3 className="agm-drawer__name" style={{ fontSize: 13, marginTop: 2, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Support {supportEmployee.fullName}
            </h3>
            <span className="agm-drawer__sub" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {supportEmployee.employeeCode} • {supportEmployee.designation}
            </span>
          </div>
          <button
            className="agm-drawer__close-btn"
            onClick={onClose}
            aria-label="Close support dialog"
          >
            ×
          </button>
        </div>

        {/* Body content form */}
        <form onSubmit={onSubmit} className="agm-modal__body" style={{ gap: 'var(--sp-3)' }}>
          {supportSuccessMsg && (
            <div className="agm-success-banner">{supportSuccessMsg}</div>
          )}

          <div>
            <span className="agm-field-label">Employee Email</span>
            <div className="agm-field-value" style={{ fontSize: 12 }}>{supportEmployee.email || 'No email configured'}</div>
          </div>

          <div className="agm-form-group">
            <label className="agm-field-label" htmlFor="support-details">
              Support Action Details
            </label>
            <textarea
              id="support-details"
              placeholder="Enter details on how you want to assist or feedback for HR/Admin regarding this employee (e.g. transfer request, performance feedback, coaching required, training requested)..."
              value={supportText}
              onChange={(e) => setSupportText(e.target.value)}
              required
              className="agm-textarea"
            />
          </div>

          {/* Action buttons footer */}
          <div className="agm-modal__footer">
            <button
              type="button"
              className="agm-btn agm-btn--ghost"
              onClick={onClose}
              style={{ width: '100%' }}
            >
              Close Console
            </button>
            <button
              type="submit"
              className="agm-btn agm-btn--primary"
              disabled={supportSubmitting}
              style={{ width: '100%' }}
            >
              {supportSubmitting ? 'Logging Support Action...' : 'Confirm Support'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
