import React, { useEffect, useMemo, useState } from 'react';
import { apiRequest, getEmployeeSession } from '../lib/api';

const PROPERTY_TYPES = ['Apartment', 'Villa', 'Plot', 'Commercial', 'Luxury', 'Industrial', 'Mixed'];
const CUSTOMER_SEGMENTS = ['Residential', 'Commercial', 'Luxury', 'Investment', 'Mixed'];
const SKILLS = [
  ['negotiation', 'Negotiation'],
  ['closing', 'Closing'],
  ['customerHandling', 'Customer Handling'],
  ['documentation', 'Documentation'],
  ['presentation', 'Presentation'],
  ['communication', 'Communication'],
  ['followUp', 'Follow-up'],
  ['referralGeneration', 'Referral Generation']
];
const SKILL_LABELS = ['Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];

const emptyForm = {
  totalSalesExperienceYears: '',
  lifetimeBookings: '',
  lifetimeSqFtSold: '',
  lifetimeRevenue: '',
  highestValueDealClosed: '',
  propertyExpertise: [],
  skillRatings: {
    negotiation: 3,
    closing: 3,
    customerHandling: 3,
    documentation: 3,
    presentation: 3,
    communication: 3,
    followUp: 3,
    referralGeneration: 3
  },
  languagesSpokenText: '',
  preferredPropertyType: [],
  preferredSalesRegion: '',
  preferredCustomerSegment: ''
};

function toForm(profile) {
  if (!profile) return emptyForm;
  return {
    totalSalesExperienceYears: String(profile.totalSalesExperienceYears ?? ''),
    lifetimeBookings: String(profile.lifetimeBookings ?? ''),
    lifetimeSqFtSold: String(profile.lifetimeSqFtSold ?? ''),
    lifetimeRevenue: profile.lifetimeRevenue === null || profile.lifetimeRevenue === undefined ? '' : String(profile.lifetimeRevenue),
    highestValueDealClosed: profile.highestValueDealClosed === null || profile.highestValueDealClosed === undefined ? '' : String(profile.highestValueDealClosed),
    propertyExpertise: profile.propertyExpertise || [],
    skillRatings: { ...emptyForm.skillRatings, ...(profile.skillRatings || {}) },
    languagesSpokenText: (profile.languagesSpoken || []).join(', '),
    preferredPropertyType: profile.preferredPropertyType || [],
    preferredSalesRegion: profile.preferredSalesRegion || '',
    preferredCustomerSegment: profile.preferredCustomerSegment || ''
  };
}

function parseList(value) {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function validateForm(form) {
  const errors = {};
  const experience = Number(form.totalSalesExperienceYears);
  const bookings = Number(form.lifetimeBookings);
  const sqFt = Number(form.lifetimeSqFtSold);
  const revenue = form.lifetimeRevenue === '' ? null : Number(form.lifetimeRevenue);
  const highestDeal = form.highestValueDealClosed === '' ? null : Number(form.highestValueDealClosed);
  const languages = parseList(form.languagesSpokenText);

  if (!Number.isInteger(experience) || experience < 0 || experience > 50) errors.totalSalesExperienceYears = 'Enter a whole number from 0 to 50.';
  if (!Number.isInteger(bookings) || bookings < 0) errors.lifetimeBookings = 'Enter a whole number of 0 or more.';
  if (!Number.isInteger(sqFt) || sqFt < 0) errors.lifetimeSqFtSold = 'Enter a whole number of 0 or more.';
  if (revenue !== null && (!Number.isFinite(revenue) || revenue < 0)) errors.lifetimeRevenue = 'Enter a value of 0 or more.';
  if (highestDeal !== null && (!Number.isFinite(highestDeal) || highestDeal < 0)) errors.highestValueDealClosed = 'Enter a value of 0 or more.';
  if (!form.propertyExpertise.length) errors.propertyExpertise = 'Select at least one property expertise.';
  if (!languages.length) errors.languagesSpokenText = 'Enter at least one language.';
  if (form.preferredSalesRegion.length > 120) errors.preferredSalesRegion = 'Maximum 120 characters.';

  return { errors, languages };
}

function buildPayload(form, employeeId) {
  const { languages } = validateForm(form);
  return {
    ...(employeeId ? { employeeId } : {}),
    totalSalesExperienceYears: Number(form.totalSalesExperienceYears),
    lifetimeBookings: Number(form.lifetimeBookings),
    lifetimeSqFtSold: Number(form.lifetimeSqFtSold),
    lifetimeRevenue: form.lifetimeRevenue === '' ? null : Number(form.lifetimeRevenue),
    highestValueDealClosed: form.highestValueDealClosed === '' ? null : Number(form.highestValueDealClosed),
    propertyExpertise: form.propertyExpertise,
    skillRatings: form.skillRatings,
    languagesSpoken: languages,
    preferredPropertyType: form.preferredPropertyType,
    preferredSalesRegion: form.preferredSalesRegion.trim() || null,
    preferredCustomerSegment: form.preferredCustomerSegment || null
  };
}

export default function ProfessionalProfile({ mode = 'edit', employeeId, employeeName, onComplete, onCancel }) {
  const session = useMemo(() => getEmployeeSession(), []);
  const displayName = employeeName || session?.employee?.name || 'Sales Manager';
  const isOnboarding = mode === 'onboarding';
  const [form, setForm] = useState(emptyForm);
  
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [profileExists, setProfileExists] = useState(false);
  const [loading, setLoading] = useState(!isOnboarding);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const [updatedByName, setUpdatedByName] = useState('');

  const profilePath = employeeId ? `/professional-profile/employees/${employeeId}` : '/professional-profile';

  useEffect(() => {
    if (isOnboarding && !employeeId) return;
    let active = true;
    setLoading(true);
    apiRequest(profilePath)
      .then((profile) => {
        if (!active) return;
        if (profile) {
          setProfileExists(true);
          setForm(toForm(profile));
          setLastUpdated(profile.updatedAt || '');
          setUpdatedByName(profile.updatedByName || '');
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Professional profile could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [employeeId, isOnboarding, profilePath]);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: '' }));
  };

  const toggleArrayValue = (field, value) => {
    setForm((current) => {
      const values = current[field] || [];
      return {
        ...current,
        [field]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
      };
    });
    setFieldErrors((current) => ({ ...current, [field]: '' }));
  };

  const requestSubmitConfirmation = (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    const validation = validateForm(form);
    if (Object.keys(validation.errors).length) {
      setFieldErrors(validation.errors);
      return;
    }
    setConfirmOpen(true);
  };

  const saveProfile = async () => {
    setConfirmOpen(false);
    setSaving(true);
    try {
      const payload = buildPayload(form, employeeId);
      const method = profileExists ? 'PUT' : 'POST';
      const path = profileExists ? profilePath : '/professional-profile';
      const response = await apiRequest(path, {
        method,
        body: JSON.stringify(payload)
      });
      setProfileExists(true);
      setSuccess('Professional Profile saved successfully.');
      if (response) {
        setLastUpdated(response.updatedAt || '');
        setUpdatedByName(response.updatedByName || '');
      }
      if (onComplete) onComplete();
    } catch (err) {
      setError(err.message || 'Professional Profile could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="content-card" style={stateCardStyle} aria-live="polite">
        <span style={eyebrowStyle}>Professional Profile</span>
        <h1 style={titleStyle}>Loading profile details</h1>
        <p style={bodyStyle}>Please wait while Viyaan AI prepares your profile form.</p>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={requestSubmitConfirmation} style={pageStyle} noValidate>
        <section style={headerStyle}>
          <div style={headerCopyStyle}>
            <span style={eyebrowStyle}>{isOnboarding ? 'Profile Onboarding' : 'Employee Profile'}</span>
            <h1 style={titleStyle}>Professional Profile</h1>
            <p style={bodyStyle}>{displayName}</p>
            {!isOnboarding && lastUpdated && (
              <span style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 4 }}>
                Last Updated: {new Date(lastUpdated).toLocaleString()} {updatedByName ? `by ${updatedByName}` : ''}
              </span>
            )}
          </div>
          {!isOnboarding && onCancel && (
            <button 
              type="button" 
              onClick={onCancel} 
              style={{
                ...secondaryButtonStyle,
                width: isMobile ? 'auto' : 'min(100%, 240px)',
                minWidth: isMobile ? '80px' : undefined,
                padding: isMobile ? '0 12px' : '0 16px'
              }}
            >
              Back
            </button>
          )}
        </section>

        {isOnboarding && (
          <section className="content-card" style={messageStyle}>
            <p>Welcome to Viyaan AI.</p>
            <p>Please provide your best estimates based on your professional sales experience.</p>
            <p>These details help create your Professional Profile.</p>
            <p>They are not used for salary evaluation, appraisal, or incentives.</p>
            <p>As you continue using Viyaan AI within Nova Company, your Professional Profile will automatically become more accurate based on your actual performance.</p>
          </section>
        )}

        {error && <div role="alert" style={errorStyle}>{error}</div>}
        {success && <div role="status" style={successStyle}>{success}</div>}

        <section className="content-card" style={panelStyle}>
          <SectionHeader title="Professional Information" copy="Use your best estimate. Empty placeholders are never saved." />
          <div style={gridStyle}>
            <Field id="sales-experience" label="Total Sales Experience" helper="Total years of sales experience. Range: 0 to 50." error={fieldErrors.totalSalesExperienceYears}>
              <input id="sales-experience" type="number" min="0" max="50" inputMode="numeric" placeholder="6 Years" value={form.totalSalesExperienceYears} onChange={(event) => updateField('totalSalesExperienceYears', event.target.value)} style={inputStyle} required aria-invalid={Boolean(fieldErrors.totalSalesExperienceYears)} />
            </Field>
            <Field id="lifetime-bookings" label="Approximate Lifetime Bookings" helper="Total number of bookings closed across your career." error={fieldErrors.lifetimeBookings}>
              <input id="lifetime-bookings" type="number" min="0" step="1" inputMode="numeric" placeholder="120" value={form.lifetimeBookings} onChange={(event) => updateField('lifetimeBookings', event.target.value)} style={inputStyle} required aria-invalid={Boolean(fieldErrors.lifetimeBookings)} />
            </Field>
            <Field id="lifetime-sqft" label="Approximate Lifetime Sq Ft Sold" helper="Estimated total saleable area closed." error={fieldErrors.lifetimeSqFtSold}>
              <input id="lifetime-sqft" type="number" min="0" step="1" inputMode="numeric" placeholder="350000" value={form.lifetimeSqFtSold} onChange={(event) => updateField('lifetimeSqFtSold', event.target.value)} style={inputStyle} required aria-invalid={Boolean(fieldErrors.lifetimeSqFtSold)} />
            </Field>
            <Field id="lifetime-revenue" label="Approximate Lifetime Revenue" helper="Optional estimated revenue value. Numbers only." error={fieldErrors.lifetimeRevenue}>
              <input id="lifetime-revenue" type="number" min="0" step="0.01" inputMode="decimal" placeholder="₹18,50,00,000" value={form.lifetimeRevenue} onChange={(event) => updateField('lifetimeRevenue', event.target.value)} style={inputStyle} aria-invalid={Boolean(fieldErrors.lifetimeRevenue)} />
            </Field>
            <Field id="highest-deal" label="Highest Value Deal Closed" helper="Optional largest single deal value. Numbers only." error={fieldErrors.highestValueDealClosed}>
              <input id="highest-deal" type="number" min="0" step="0.01" inputMode="decimal" placeholder="₹2,50,00,000" value={form.highestValueDealClosed} onChange={(event) => updateField('highestValueDealClosed', event.target.value)} style={inputStyle} aria-invalid={Boolean(fieldErrors.highestValueDealClosed)} />
            </Field>
          </div>
          <Field id="property-expertise" label="Property Expertise" helper="Select all categories you have worked with." error={fieldErrors.propertyExpertise}>
            <OptionGrid values={PROPERTY_TYPES} selected={form.propertyExpertise} onToggle={(value) => toggleArrayValue('propertyExpertise', value)} labelledBy="property-expertise-label" />
          </Field>
        </section>

        <section className="content-card" style={panelStyle}>
          <SectionHeader title="Professional Skills" copy="Rate yourself from 1 (Beginner) to 5 (Expert)." />
          <div style={skillGridStyle}>
            {SKILLS.map(([key, label]) => (
              <label key={key} style={skillRowStyle}>
                <span style={labelStyle}>{label}</span>
                <select
                  value={form.skillRatings[key]}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    skillRatings: { ...current.skillRatings, [key]: Number(event.target.value) }
                  }))}
                  style={selectStyle}
                  aria-label={`${label} proficiency rating`}
                >
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <option key={rating} value={rating}>{rating} {SKILL_LABELS[rating - 1]}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </section>

        <section className="content-card" style={panelStyle}>
          <SectionHeader title="Working Style" copy="Capture preferred languages, product focus, region, and customer segment." />
          <Field id="languages-spoken" label="Languages Spoken" helper="Separate multiple languages with commas." error={fieldErrors.languagesSpokenText}>
            <input id="languages-spoken" value={form.languagesSpokenText} onChange={(event) => updateField('languagesSpokenText', event.target.value)} placeholder="English, Kannada, Hindi" style={inputStyle} required aria-invalid={Boolean(fieldErrors.languagesSpokenText)} />
          </Field>
          <Field id="preferred-property-type" label="Preferred Property Type" helper="Select preferred property types.">
            <OptionGrid values={PROPERTY_TYPES} selected={form.preferredPropertyType} onToggle={(value) => toggleArrayValue('preferredPropertyType', value)} labelledBy="preferred-property-type-label" />
          </Field>
          <div style={gridStyle}>
            <Field id="preferred-sales-region" label="Preferred Sales Region" helper="Optional primary location or micro-market." error={fieldErrors.preferredSalesRegion}>
              <input id="preferred-sales-region" value={form.preferredSalesRegion} maxLength={120} onChange={(event) => updateField('preferredSalesRegion', event.target.value)} placeholder="Whitefield, Bangalore" style={inputStyle} aria-invalid={Boolean(fieldErrors.preferredSalesRegion)} />
            </Field>
            <Field id="preferred-customer-segment" label="Preferred Customer Segment" helper="Optional customer segment preference.">
              <select id="preferred-customer-segment" value={form.preferredCustomerSegment} onChange={(event) => updateField('preferredCustomerSegment', event.target.value)} style={selectStyle}>
                <option value="">Not specified</option>
                {CUSTOMER_SEGMENTS.map((segment) => <option key={segment} value={segment}>{segment}</option>)}
              </select>
            </Field>
          </div>
        </section>

        <div style={actionBarStyle}>
          <button type="submit" disabled={saving} style={{ ...primaryButtonStyle, opacity: saving ? 0.7 : 1 }}>
            {saving ? 'Saving Professional Profile...' : 'Save Professional Profile'}
          </button>
        </div>
      </form>

      {confirmOpen && (
        <div style={dialogBackdropStyle} role="presentation">
          <div className="content-card" style={dialogStyle} role="dialog" aria-modal="true" aria-labelledby="profile-confirm-title">
            <span style={eyebrowStyle}>Confirm Save</span>
            <h2 id="profile-confirm-title" style={sectionTitleStyle}>Save Professional Profile?</h2>
            <p style={bodyStyle}>Your estimates will be stored in your Professional Profile and can be edited later.</p>
            <div style={dialogActionsStyle}>
              <button type="button" onClick={() => setConfirmOpen(false)} style={secondaryButtonStyle}>Review</button>
              <button type="button" onClick={saveProfile} style={primaryButtonStyle}>Confirm Save</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function SectionHeader({ title, copy }) {
  return (
    <div style={sectionHeaderStyle}>
      <h2 style={sectionTitleStyle}>{title}</h2>
      <p style={sectionCopyStyle}>{copy}</p>
    </div>
  );
}

function Field({ id, label, helper, error, children }) {
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;
  const child = React.Children.only(children);

  return (
    <div style={fieldStyle}>
      <label id={`${id}-label`} htmlFor={id} style={labelStyle}>{label}</label>
      {React.cloneElement(child, {
        'aria-describedby': error ? `${helperId} ${errorId}` : helperId
      })}
      {helper && <span id={helperId} style={helperStyle}>{helper}</span>}
      {error && <span id={errorId} role="alert" style={fieldErrorStyle}>{error}</span>}
    </div>
  );
}

function OptionGrid({ values, selected, onToggle, labelledBy }) {
  return (
    <div style={optionGridStyle} role="group" aria-labelledby={labelledBy}>
      {values.map((value) => {
        const active = selected.includes(value);
        return (
          <button
            type="button"
            key={value}
            onClick={() => onToggle(value)}
            aria-pressed={active}
            style={{
              ...choiceButtonStyle,
              background: active ? 'var(--text-primary)' : 'var(--bg-surface-elevated)',
              color: active ? 'var(--bg-surface)' : 'var(--text-primary)',
              borderColor: active ? 'var(--text-primary)' : 'var(--border-strong)'
            }}
          >
            {value}
          </button>
        );
      })}
    </div>
  );
}

const pageStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)', paddingBottom: 'var(--sp-6)', width: '100%', maxWidth: '100%' };
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--sp-3)', flexWrap: 'wrap' };
const headerCopyStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', minWidth: 0 };
const titleStyle = { fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.15, letterSpacing: 0 };
const sectionTitleStyle = { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25, letterSpacing: 0 };
const bodyStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', lineHeight: 1.5 };
const sectionCopyStyle = { ...bodyStyle, marginTop: 4 };
const eyebrowStyle = { fontSize: 10, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0 };
const panelStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', background: 'var(--bg-surface)' };
const stateCardStyle = { ...panelStyle, background: 'var(--bg-surface)', width: '100%' };
const messageStyle = { ...panelStyle, lineHeight: 1.55, fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' };
const sectionHeaderStyle = { display: 'flex', flexDirection: 'column', gap: 0 };
const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 'var(--sp-3)', width: '100%' };
const skillGridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 'var(--sp-3)', width: '100%' };
const fieldStyle = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 };
const labelStyle = { fontSize: 10, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0 };
const helperStyle = { fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.35 };
const inputStyle = { width: '100%', minWidth: 0, height: 44, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', padding: '0 12px', fontSize: 'var(--fs-xs)', outline: 'none' };
const selectStyle = { ...inputStyle, appearance: 'auto' };
const skillRowStyle = { ...fieldStyle, padding: 'var(--sp-3)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)' };
const optionGridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))', gap: 8, width: '100%' };
const choiceButtonStyle = { minHeight: 44, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', padding: '8px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer', textAlign: 'center', lineHeight: 1.2 };
const actionBarStyle = { display: 'flex', justifyContent: 'flex-end', width: '100%' };
const primaryButtonStyle = { minHeight: 44, border: 'none', borderRadius: 'var(--radius-sm)', background: 'var(--text-primary)', color: 'var(--bg-surface)', padding: '0 16px', fontSize: 12, fontWeight: 800, cursor: 'pointer', width: 'min(100%, 240px)' };
const secondaryButtonStyle = { ...primaryButtonStyle, background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' };
const errorStyle = { padding: 10, borderRadius: 'var(--radius-xs)', color: 'var(--status-error)', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-strong)', fontSize: 11, fontWeight: 700, lineHeight: 1.4 };
const successStyle = { ...errorStyle, color: 'var(--status-success)' };
const fieldErrorStyle = { fontSize: 10, color: 'var(--status-error)', fontWeight: 700, lineHeight: 1.35 };
const dialogBackdropStyle = { position: 'fixed', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--sp-4)', background: 'color-mix(in srgb, var(--bg-app) 82%, transparent)' };
const dialogStyle = { width: 'min(100%, 420px)', background: 'var(--bg-surface)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' };
const dialogActionsStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--sp-2)', marginTop: 'var(--sp-2)' };
