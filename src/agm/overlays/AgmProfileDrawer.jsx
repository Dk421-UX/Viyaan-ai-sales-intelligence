import React from 'react';
import { renderSkillStars } from '../utils';

/**
 * AgmProfileDrawer
 * ────────────────
 * Slide-up capabilities profile bottom-sheet for mobile / side-drawer for desktop.
 * Includes sticky headers/footers, scrollable body, and safe areas.
 */
export default function AgmProfileDrawer({
  profileData,
  profileLoading,
  profileError,
  onClose,
}) {
  return (
    <div className="agm-drawer-backdrop" onClick={onClose}>
      <div
        className="agm-drawer animate-slide-up"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Capabilities Profile"
      >
        {/* ── STICKY HEADER ── */}
        <div className="agm-drawer__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
            {/* Back action button */}
            <button
              onClick={onClose}
              aria-label="Back to Team Directory"
              className="agm-btn agm-btn--secondary"
              style={{ flexShrink: 0, minWidth: '48px', minHeight: '48px', padding: '0 12px' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back</span>
            </button>

            {/* Employee Title Details */}
            <div className="agm-drawer__title-block">
              <span className="agm-drawer__eyebrow">Sales Capability Profile</span>
              <span className="agm-drawer__name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                {profileData?.employee?.fullName || 'Loading...'}
              </span>
              <span className="agm-drawer__sub" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                {profileData?.employee?.employeeCode}
                {profileData?.employee?.designation ? ` • ${profileData.employee.designation}` : ''}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close profile drawer"
            className="agm-drawer__close-btn"
          >
            ×
          </button>
        </div>

        {/* ── SCROLLABLE BODY ── */}
        <div className="agm-drawer__body">
          {profileLoading ? (
            <div className="agm-loading-state">
              <div className="spinner" />
              <p>Retrieving profile from database...</p>
            </div>
          ) : profileError ? (
            <div className="agm-error-banner">{profileError}</div>
          ) : !profileData?.profile ? (
            <div className="agm-empty-state">No professional capabilities profile exists for this employee.</div>
          ) : (
            <div className="agm-stack" style={{ gap: 'var(--sp-4)' }}>
              
              {/* Sales Experience Metrics */}
              <div className="content-card agm-drawer-section">
                <h4 className="agm-section-title">Sales Metrics &amp; Experience</h4>
                <div className="agm-grid-2">
                  <div>
                    <span className="agm-field-label">Total Experience</span>
                    <div className="agm-field-value">{profileData.profile.totalSalesExperienceYears} Years</div>
                  </div>
                  <div>
                    <span className="agm-field-label">Lifetime Bookings</span>
                    <div className="agm-field-value">{profileData.profile.lifetimeBookings} Units</div>
                  </div>
                  <div>
                    <span className="agm-field-label">Total Area Sold</span>
                    <div className="agm-field-value">{profileData.profile.lifetimeSqFtSold.toLocaleString()} Sq. Ft.</div>
                  </div>
                  <div>
                    <span className="agm-field-label">Lifetime Revenue</span>
                    <div className="agm-field-value">
                      ₹{profileData.profile.lifetimeRevenue ? Number(profileData.profile.lifetimeRevenue).toLocaleString() : '0'}
                    </div>
                  </div>
                  <div style={{ gridColumn: 'span 2' }}>
                    <span className="agm-field-label">Highest Value Deal Closed</span>
                    <div className="agm-field-value">
                      ₹{profileData.profile.highestValueDealClosed ? Number(profileData.profile.highestValueDealClosed).toLocaleString() : '0'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Functional Skills */}
              <div className="content-card agm-drawer-section">
                <h4 className="agm-section-title">Functional Skill Ratings</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    ['Negotiation Capabilities',        profileData.profile.skillRatings?.negotiation],
                    ['Deal Closing Efficiency',          profileData.profile.skillRatings?.closing],
                    ['Customer Relationship Handling',   profileData.profile.skillRatings?.customerHandling],
                    ['Sales Documentation',              profileData.profile.skillRatings?.documentation],
                    ['Interaction Presentation',         profileData.profile.skillRatings?.presentation],
                    ['Client Communication',             profileData.profile.skillRatings?.communication],
                    ['Follow-up Discipline',             profileData.profile.skillRatings?.followUp],
                    ['Referral Generation',              profileData.profile.skillRatings?.referralGeneration],
                  ].map(([name, rating]) => (
                    <div key={name} className="agm-skill-row">
                      <span className="agm-skill-name" style={{ fontSize: 11 }}>{name}</span>
                      {renderSkillStars(rating)}
                    </div>
                  ))}
                </div>
              </div>

              {/* Expertise & Preferences */}
              <div className="content-card agm-drawer-section">
                <h4 className="agm-section-title">Expertise &amp; Preferences</h4>
                <div className="agm-stack" style={{ gap: 12 }}>
                  <div>
                    <span className="agm-field-label">Property Type Expertise</span>
                    <div className="agm-tag-list">
                      {profileData.profile.propertyExpertise?.map(t => (
                        <span key={t} className="agm-tag">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="agm-field-label">Languages Spoken</span>
                    <div className="agm-tag-list">
                      {profileData.profile.languagesSpoken?.map(t => (
                        <span key={t} className="agm-tag">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="agm-field-label">Preferred Property Tier</span>
                    <div className="agm-tag-list">
                      {profileData.profile.preferredPropertyType?.map(t => (
                        <span key={t} className="agm-tag">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div className="agm-grid-2">
                    <div>
                      <span className="agm-field-label">Sales Region</span>
                      <div className="agm-field-value">{profileData.profile.preferredSalesRegion || 'N/A'}</div>
                    </div>
                    <div>
                      <span className="agm-field-label">Customer Segment</span>
                      <div className="agm-field-value">{profileData.profile.preferredCustomerSegment || 'N/A'}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Audit Logs */}
              <div className="agm-audit-row" style={{ padding: '0 4px', border: 'none' }}>
                <div>Last Updated: {new Date(profileData.profile.updatedAt).toLocaleString()}</div>
                <div>Modified By: {profileData.profile.updatedByName || 'System / Admin'}</div>
              </div>

            </div>
          )}
        </div>

        {/* ── STICKY FOOTER ── */}
        <div className="agm-drawer__footer">
          <button
            onClick={onClose}
            aria-label="Back to Team Directory"
            className="agm-btn agm-btn--primary"
            style={{ width: '100%', minHeight: 48 }}
          >
            Back to Team Directory
          </button>
        </div>
      </div>
    </div>
  );
}
