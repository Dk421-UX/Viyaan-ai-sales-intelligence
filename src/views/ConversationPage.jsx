import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSales } from '../context/SalesContext';
import { API_BASE_URL, authHeaders } from '../lib/api';

const PROPERTY_DETAILS_MAX_LENGTH = 2000;
const INTERACTION_NOTES_MAX_LENGTH = 5000;

// ─── helpers ────────────────────────────────────────────────────────────────
function readApi(path, opts = {}) {
  return fetch(`${API_BASE_URL}${path}`, {
    ...opts,
    headers: { ...authHeaders(), ...(opts.headers || {}) }
  }).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || r.statusText);
    return j.data !== undefined ? j.data : j;
  });
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function ConversationPage({ preloadedConversation, onBack }) {
  const { leads, addLead, syncWorkspaceData } = useSales();

  // Mode: 'input' | 'processing' | 'result'
  const [mode, setMode] = useState('input');
  const [statusText, setStatusText] = useState('');

  // Customer selection state
  const [customerMode, setCustomerMode] = useState('search'); // 'search' | 'create'
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState('');

  // New Customer creation inputs
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustSource, setNewCustSource] = useState('');

  // ─── Project Library state ───────────────────────────────────────────────
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState('');

  // ─── Interaction inputs ──────────────────────────────────────────────────
  const [propertyDetails, setPropertyDetails] = useState('');
  const [interactionNotes, setInteractionNotes] = useState('');

  // Result state
  const [result, setResult] = useState(null);
  const [copiedField, setCopiedField] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  // ─── Load projects on mount ──────────────────────────────────────────────
  useEffect(() => {
    setProjectsLoading(true);
    readApi('/projects')
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setProjects(list);
        if (list.length > 0) setSelectedProjectId(list[0].id);
      })
      .catch(() => setProjects([]))
      .finally(() => setProjectsLoading(false));
  }, []);

  // Preloaded conversation (view-only)
  useEffect(() => {
    if (preloadedConversation) {
      setResult(preloadedConversation.analysis || preloadedConversation);
      setMode('result');
    }
  }, [preloadedConversation]);

  // ─── Derived: active project object ─────────────────────────────────────
  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const projectData = useMemo(
    () => {
      const data = activeProject?.structured_data;
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    },
    [activeProject]
  );

  const projectAmenities = useMemo(
    () => Array.isArray(projectData?.amenities) ? projectData.amenities : [],
    [projectData]
  );

  // ─── Autocomplete customer search ────────────────────────────────────────
  const matchedCustomers = useMemo(() => {
    if (!customerSearch.trim()) return [];
    const q = customerSearch.toLowerCase();
    return leads.filter(
      (l) => l.name.toLowerCase().includes(q) || (l.phone && l.phone.includes(q))
    );
  }, [customerSearch, leads]);

  const handleCopy = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 2000);
  };

  // ─── Submit ──────────────────────────────────────────────────────────────
  const handleUpdateCustomer = async (e) => {
    if (e) e.preventDefault();
    if (isSubmittingRef.current) return;

    const trimmedPropertyDetails = propertyDetails.trim();
    const trimmedInteractionNotes = interactionNotes.trim();

    if (customerMode === 'search' && !selectedCustomer) {
      setSubmitError('Please select an existing customer.');
      return;
    }
    if (customerMode === 'create' && !newCustName.trim()) {
      setSubmitError("Please enter the customer's name.");
      return;
    }
    if (!activeProject) {
      setSubmitError('Please select an interested project.');
      return;
    }
    if (trimmedPropertyDetails.length > PROPERTY_DETAILS_MAX_LENGTH) {
      setSubmitError(`Property details must be ${PROPERTY_DETAILS_MAX_LENGTH} characters or less.`);
      return;
    }
    if (!trimmedInteractionNotes) {
      setSubmitError('Please fill in the interaction notes.');
      return;
    }
    if (trimmedInteractionNotes.length > INTERACTION_NOTES_MAX_LENGTH) {
      setSubmitError(`Interaction notes must be ${INTERACTION_NOTES_MAX_LENGTH} characters or less.`);
      return;
    }

    setSubmitError('');
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setMode('processing');
    setStatusText('Initializing...');

    try {
      let customerId = selectedCustomer?.id;

      // 1. Create customer if in create mode
      if (customerMode === 'create') {
        setStatusText('Creating customer profile...');
        try {
          const newCust = await addLead(
            {
              name: newCustName.trim(),
              phone: newCustPhone.trim() || undefined,
              email: newCustEmail.trim() || undefined,
              company: newCustSource.trim() || undefined,
              status: 'New'
            },
            false
          );
          customerId = newCust.id;
        } catch (err) {
          if (err.message.includes('DUPLICATE_WARNING')) {
            const proceed = window.confirm(
              err.message + '\n\nDo you want to ignore this duplicate warning and create the customer profile anyway?'
            );
            if (proceed) {
              const newCust = await addLead(
                {
                  name: newCustName.trim(),
                  phone: newCustPhone.trim() || undefined,
                  email: newCustEmail.trim() || undefined,
                  company: newCustSource.trim() || undefined,
                  status: 'New'
                },
                true
              );
              customerId = newCust.id;
            } else {
              setMode('input');
              return;
            }
          } else {
            throw err;
          }
        }
      }

      setStatusText('Processing interaction details...');

      // 2. Build a rich, structured transcript for the AI
      const customerPayload = customerMode === 'search'
        ? {
            id: selectedCustomer?.id,
            name: selectedCustomer?.name,
            phone: selectedCustomer?.phone,
            email: selectedCustomer?.email,
            source: selectedCustomer?.company || selectedCustomer?.source
          }
        : {
            id: customerId,
            name: newCustName.trim(),
            phone: newCustPhone.trim() || null,
            email: newCustEmail.trim() || null,
            source: newCustSource.trim() || null
          };

      const customerContext = [
        'Customer Information:',
        customerPayload.name ? `Name: ${customerPayload.name}` : '',
        customerPayload.phone ? `Phone: ${customerPayload.phone}` : '',
        customerPayload.email ? `Email: ${customerPayload.email}` : '',
        customerPayload.source ? `Source: ${customerPayload.source}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const projectContext = activeProject
        ? [
            `Interested Project: ${activeProject.name}`,
            activeProject.location ? `Project Location: ${activeProject.location}` : '',
            projectData.city ? `City: ${projectData.city}` : '',
            projectData.projectType ? `Project Type: ${projectData.projectType}` : '',
            projectData.startingPrice || projectData.pricing?.basePrice ? `Starting Price: ${projectData.startingPrice || projectData.pricing?.basePrice}` : '',
            projectData.priceRange ? `Price Range: ${projectData.priceRange}` : '',
            projectData.availableConfigurations ? `Available Configurations: ${projectData.availableConfigurations}` : '',
            projectData.projectUSP || projectData.usp ? `Project USP: ${projectData.projectUSP || projectData.usp}` : '',
            projectData.status ? `Project Status: ${projectData.status}` : '',
            projectData.currentOffers || projectData.offers ? `Current Offers: ${projectData.currentOffers || (Array.isArray(projectData.offers) ? projectData.offers.join(', ') : projectData.offers)}` : '',
            projectData.amenities?.length ? `Amenities: ${projectData.amenities.join(', ')}` : '',
            projectData.salesNotes ? `Sales Notes: ${projectData.salesNotes}` : '',
            projectData.salesPlaybook ? `\n--- SALES PLAYBOOK ---\n${projectData.salesPlaybook}\n--- END SALES PLAYBOOK ---` : ''
          ]
            .filter(Boolean)
            .join('\n')
        : '';

      const propertyDetailsContext = trimmedPropertyDetails
        ? `Property Details:\n${trimmedPropertyDetails}`
        : 'Property Details: Not provided';

      const combinedTranscript = [
        customerContext,
        projectContext,
        propertyDetailsContext,
        `Interaction Notes:\n${trimmedInteractionNotes}`
      ]
        .filter(Boolean)
        .join('\n\n');

      // 3. Submit ingestion request
      const res = await fetch(`${API_BASE_URL}/conversations/ingest`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          customerId,
          transcript: combinedTranscript,
          channel: 'text',
          metadata: {
            customer: customerPayload,
            project: activeProject
              ? {
                  id: activeProject.id,
                  name: activeProject.name,
                  location: activeProject.location,
                  projectType: projectData.projectType
                }
              : null,
            property_details: trimmedPropertyDetails || null,
            interaction_notes: trimmedInteractionNotes,
            customer_history: selectedCustomer?.history || selectedCustomer?.customer_history || null,
            timeline: selectedCustomer?.timeline || null,
            previous_ai_analysis: selectedCustomer?.analysis || selectedCustomer?.previous_ai_analysis || null,
            projectId: activeProject?.id,
            projectName: activeProject?.name,
            projectType: projectData.projectType,
            propertyKey: null,
            propertyLabel: null,
            propertyType: null,
            propertyStatus: null,
            propertyDetails: trimmedPropertyDetails || null,
            projectWorkspace: projectData,
            salesPlaybook: projectData.salesPlaybook || '',
            similarInventory: []
          }
        })
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || 'Update failed');

      setResult(json.data.analysis);
      await syncWorkspaceData?.();
      setMode('result');
    } catch (err) {
      setSubmitError(err.message || 'AI analysis failed. Please try again.');
      setMode('input');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedCustomer(null);
    setCustomerSearch('');
    setNewCustName('');
    setNewCustPhone('');
    setNewCustEmail('');
    setNewCustSource('');
    setPropertyDetails('');
    setInteractionNotes('');
    setResult(null);
    setIsSubmitting(false);
    isSubmittingRef.current = false;
    setMode('input');
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div style={containerStyle}>
      {mode === 'input' && (
        <div className="content-card" style={cardStyle}>
          <div style={headerStyle}>
            <h1 style={titleStyle}>New Interaction</h1>
            <button onClick={onBack} style={secondaryButtonStyle}>Back</button>
          </div>

          <form onSubmit={handleUpdateCustomer} style={formStyle}>
            {/* ─── Submit Error Banner ─── */}
            {submitError && (
              <div style={submitErrorStyle}>
                <span>⚠ {submitError}</span>
                <button
                  type="button"
                  onClick={() => setSubmitError('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 800, fontSize: 12, color: 'inherit', marginLeft: 'auto', padding: '0 4px' }}
                >✕</button>
              </div>
            )}
            {/* ─── Customer Selection ─── */}
            <div style={formSectionStyle}>
              <h3 style={sectionTitleStyle}>Customer</h3>

              <div style={toggleContainerStyle}>
                <button
                  type="button"
                  onClick={() => setCustomerMode('search')}
                  style={{
                    ...toggleButtonStyle,
                    background: customerMode === 'search' ? 'var(--text-primary)' : 'var(--bg-surface-elevated)',
                    color: customerMode === 'search' ? 'var(--bg-surface)' : 'var(--text-primary)'
                  }}
                >
                  Search Existing Customer
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode('create')}
                  style={{
                    ...toggleButtonStyle,
                    background: customerMode === 'create' ? 'var(--text-primary)' : 'var(--bg-surface-elevated)',
                    color: customerMode === 'create' ? 'var(--bg-surface)' : 'var(--text-primary)'
                  }}
                >
                  Create New Customer
                </button>
              </div>

              {customerMode === 'search' ? (
                <div style={{ position: 'relative' }}>
                  {selectedCustomer ? (
                    <div style={selectedCustomerBoxStyle}>
                      <span style={{ fontWeight: 700, fontSize: '13px' }}>👤 {selectedCustomer.name}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>({selectedCustomer.phone || 'No phone'})</span>
                      <button type="button" onClick={() => setSelectedCustomer(null)} style={clearCustomerButtonStyle}>
                        Change
                      </button>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        placeholder="Type customer name or phone to search..."
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        style={inputStyle}
                      />
                      {matchedCustomers.length > 0 && (
                        <div style={dropdownStyle}>
                          {matchedCustomers.map((cust) => (
                            <div
                              key={cust.id}
                              onClick={() => {
                                setSelectedCustomer(cust);
                                setCustomerSearch('');
                              }}
                              style={dropdownItemStyle}
                            >
                              <span style={{ fontWeight: 700 }}>{cust.name}</span>
                              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                                {' '}({cust.phone || 'No phone'})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div style={inlineFormStyle}>
                  <input type="text" placeholder="Full Name *" value={newCustName} onChange={(e) => setNewCustName(e.target.value)} required style={inputStyle} />
                  <input type="tel" placeholder="Phone Number" value={newCustPhone} onChange={(e) => setNewCustPhone(e.target.value)} style={inputStyle} />
                  <input type="email" placeholder="Email Address" value={newCustEmail} onChange={(e) => setNewCustEmail(e.target.value)} style={inputStyle} />
                  <input type="text" placeholder="Lead Source (e.g. Facebook, Walk-in)" value={newCustSource} onChange={(e) => setNewCustSource(e.target.value)} style={inputStyle} />
                </div>
              )}
            </div>

            {/* ─── Interested Project ─── */}
            <div style={formSectionStyle}>
              <h3 style={sectionTitleStyle}>Interested Project</h3>

              {projectsLoading ? (
                <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', color: 'var(--text-tertiary)', fontSize: '11px' }}>
                  Loading projects...
                </div>
              ) : projects.length === 0 ? (
                <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', color: 'var(--text-tertiary)', fontSize: '11px' }}>
                  No projects found. Ask your administrator to create projects.
                </div>
              ) : (
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  style={selectStyle}
                >
                  <option value="">— Select Project —</option>
                  {projects.filter(Boolean).map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatDisplayValue(p.name)}
                      {p.location ? ` (${formatDisplayValue(p.location)})` : ''}
                    </option>
                  ))}
                </select>
              )}

              {/* Project Info Card - auto-loads after selection */}
              {activeProject && (
                <div style={projectInfoStyle}>
                  <div style={projectInfoGridStyle}>
                    {activeProject?.location && (
                      <ProjectInfoItem icon="📍" label="Location" value={activeProject.location} />
                    )}
                    {projectData?.city && (
                      <ProjectInfoItem icon="🏙" label="City" value={projectData.city} />
                    )}
                    {projectData?.projectType && (
                      <ProjectInfoItem icon="🏗" label="Type" value={projectData.projectType} />
                    )}
                    {projectData?.status && (
                      <ProjectInfoItem icon="✅" label="Status" value={projectData.status} />
                    )}
                    {projectData?.pricing && (
                      <ProjectInfoItem icon="💰" label="Price Range" value={projectData.pricing} />
                    )}
                  </div>

                  {projectData?.description && (
                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '10px 0 0 0', lineHeight: 1.5 }}>
                      {formatDisplayValue(projectData.description)}
                    </p>
                  )}

                  {projectAmenities.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px' }}>
                      {projectAmenities.slice(0, 6).map((am, i) => (
                        <span key={i} style={amenityBadgeStyle}>🌳 {formatDisplayValue(am)}</span>
                      ))}
                      {projectAmenities.length > 6 && (
                        <span style={amenityBadgeStyle}>+{projectAmenities.length - 6} more</span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ─── Property Details ─── */}
            <div style={formSectionStyle}>
              <h3 style={sectionTitleStyle}>Property Details</h3>
              <textarea
                placeholder={'Example\n\nPlot A112\nEast Facing\nCorner Plot\n1800 sq.ft\nNear Park\n\nAny specifications discussed with the customer.'}
                value={propertyDetails}
                onChange={(e) => setPropertyDetails(e.target.value)}
                maxLength={PROPERTY_DETAILS_MAX_LENGTH}
                style={propertyDetailsTextareaStyle}
              />
            </div>

            {/* ─── Interaction Notes ─── */}
            <div style={formSectionStyle}>
              <h3 style={sectionTitleStyle}>Interaction Notes</h3>
              <textarea
                placeholder={'Describe what happened during the interaction.\n\nExample\n\nCustomer is interested in Nova Colours.\nDiscussed Plot A112.\nBudget around $90,000.\nCustomer liked the location.\nCustomer wants to discuss with family before scheduling a site visit.\nBrochure shared.'}
                value={interactionNotes}
                onChange={(e) => setInteractionNotes(e.target.value)}
                maxLength={INTERACTION_NOTES_MAX_LENGTH}
                required
                style={interactionNotesTextareaStyle}
              />
            </div>

            <button type="submit" disabled={isSubmitting} style={{ ...submitButtonStyle, opacity: isSubmitting ? 0.65 : 1 }}>
              Save Interaction
            </button>
          </form>
        </div>
      )}

      {mode === 'processing' && (
        <div className="content-card" style={processingCardStyle}>
          <div style={spinnerStyle} />
          <h2 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary)', margin: '16px 0 6px 0' }}>
            Updating Customer File
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>{statusText}</p>
        </div>
      )}

      {mode === 'result' && result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)' }}>
          {/* Top Header */}
          <div
            className="content-card"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-surface)' }}
          >
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0 }}>Customer Updated Successfully</h2>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
                Viyaan processed and indexed all conversation insights.
              </p>
            </div>
            <button onClick={resetForm} style={submitButtonStyle}>
              New Interaction
            </button>
          </div>

          <div style={resultGridStyle}>
            {/* Left Column: Insights */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
              <div className="content-card" style={resultCardStyle}>
                <h3 style={panelTitleStyle}>Sales Insights</h3>

                <div style={insightRowStyle}>
                  <span style={insightLabelStyle}>Summary</span>
                  <p style={insightValueStyle}>{formatDisplayValue(result.summary || result.meetingSummary)}</p>
                </div>

                <div style={insightSplitStyle}>
                  <div style={insightRowStyle}>
                    <span style={insightLabelStyle}>Buying Stage</span>
                    <span style={{ ...badgeStyle, background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', width: 'fit-content' }}>
                      {formatDisplayValue(result.buyingStage).toUpperCase()}
                    </span>
                  </div>
                  <div style={insightRowStyle}>
                    <span style={insightLabelStyle}>Sales Opportunity</span>
                    <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>
                      {result.opportunityScore ? `${result.opportunityScore * 10}%` : '70%'}
                    </strong>
                  </div>
                </div>

                <div style={insightSplitStyle}>
                  <div style={insightRowStyle}>
                    <span style={insightLabelStyle}>Customer Emotion</span>
                    <span style={insightValueStyle}>{formatDisplayValue(result.customerEmotion, 'Interested')}</span>
                  </div>
                  <div style={insightRowStyle}>
                    <span style={insightLabelStyle}>AI Confidence</span>
                    <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>
                      {Number.isFinite(Number(result.confidenceScore ?? result.confidence))
                        ? `${Math.round(Number(result.confidenceScore ?? result.confidence) * 100)}%`
                        : '70%'}
                    </strong>
                  </div>
                </div>

                <div style={insightSplitStyle}>
                  <div style={insightRowStyle}>
                    <span style={insightLabelStyle}>Budget Range</span>
                    <span style={insightValueStyle}>{formatDisplayValue(result.budget)}</span>
                  </div>
                  <div style={insightRowStyle}>
                    <span style={insightLabelStyle}>Property Interested</span>
                    <span style={insightValueStyle}>{formatDisplayValue(result.requirements)}</span>
                  </div>
                </div>

                <div style={insightRowStyle}>
                  <span style={insightLabelStyle}>Customer Concerns</span>
                  <p style={insightValueStyle}>{formatDisplayValue(result.painPoints, 'None identified')}</p>
                </div>

                <div style={insightRowStyle}>
                  <span style={insightLabelStyle}>Hidden Objection</span>
                  <p style={insightValueStyle}>
                    {formatDisplayValue(result.hiddenObjection?.hiddenObjection, 'None confidently detected')}
                  </p>
                  {result.hiddenObjection?.reason && (
                    <p style={{ ...insightValueStyle, fontSize: '11px' }}>
                      {formatDisplayValue(result.hiddenObjection.reason)}
                    </p>
                  )}
                </div>

                <div style={insightRowStyle}>
                  <span style={insightLabelStyle}>Top Competitors</span>
                  <span style={insightValueStyle}>{formatDisplayValue(result.competitors, 'None mentioned')}</span>
                </div>

                <div style={insightRowStyle}>
                  <span style={insightLabelStyle}>Next Best Action</span>
                  <p style={{ ...insightValueStyle, fontWeight: 700, color: 'var(--status-success)' }}>
                    {formatDisplayValue(result.recommendedNextAction || result.nextBestAction)}
                  </p>
                </div>
              </div>

              {/* Tasks List */}
              {asArray(result.nextBestActions).length > 0 && (
                <div className="content-card" style={resultCardStyle}>
                  <h3 style={panelTitleStyle}>Generated Tasks</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {asArray(result.nextBestActions).map((task, idx) => (
                      <div key={idx} style={taskRowStyle}>
                        <span style={{ color: 'var(--status-success)', fontWeight: 800 }}>✓</span>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontSize: '12px', fontWeight: 700 }}>{formatDisplayValue(task.title)}</span>
                          {task.dueAt && (
                            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                              Due: {new Date(task.dueAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Copy-paste helpers */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
              {result.suggestedWhatsAppMessage && (
                <div className="content-card" style={resultCardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h3 style={panelTitleStyle}>WhatsApp Assistant</h3>
                    <button onClick={() => handleCopy(formatDisplayValue(result.suggestedWhatsAppMessage, ''), 'wa')} style={copyButtonStyle}>
                      {copiedField === 'wa' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <pre style={previewBoxStyle}>{formatDisplayValue(result.suggestedWhatsAppMessage)}</pre>
                </div>
              )}

              {result.suggestedEmail && (
                <div className="content-card" style={resultCardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h3 style={panelTitleStyle}>Email Assistant</h3>
                    <button onClick={() => handleCopy(formatDisplayValue(result.suggestedEmail, ''), 'email')} style={copyButtonStyle}>
                      {copiedField === 'email' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <pre style={previewBoxStyle}>{formatDisplayValue(result.suggestedEmail)}</pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Small sub-components ────────────────────────────────────────────────────
function formatDisplayValue(value, fallback = '-') {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    const formatted = value.map((item) => formatDisplayValue(item, '')).filter(Boolean);
    return formatted.length ? formatted.join(', ') : fallback;
  }
  if (typeof value === 'object') {
    if (value.offerPrice !== null && value.offerPrice !== undefined && value.offerPrice !== '') {
      return formatDisplayValue(value.offerPrice, fallback);
    }
    if (value.basePrice !== null && value.basePrice !== undefined && value.basePrice !== '') {
      return formatDisplayValue(value.basePrice, fallback);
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

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function ProjectInfoItem({ icon, label, value }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <span style={{ fontSize: '9px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {icon} {label}
      </span>
      <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-primary)' }}>{formatDisplayValue(value)}</span>
    </div>
  );
}

// ─── Styling ─────────────────────────────────────────────────────────────────
const containerStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)' };
const cardStyle = { display: 'flex', flexDirection: 'column', gap: '16px', background: 'var(--bg-surface)' };
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' };
const titleStyle = { fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 };
const sectionTitleStyle = { fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-tertiary)', letterSpacing: '0.04em', margin: '0 0 6px 0' };

const formStyle = { display: 'flex', flexDirection: 'column', gap: '18px' };
const formSectionStyle = { display: 'flex', flexDirection: 'column', gap: '6px' };
const inputStyle = { height: '38px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', padding: '0 12px', fontSize: 'var(--fs-xs)', outline: 'none', width: '100%', boxSizing: 'border-box' };
const selectStyle = { ...inputStyle, height: '38px', padding: '0 8px', cursor: 'pointer' };
const textareaStyle = { ...inputStyle, minHeight: '120px', padding: '10px 12px', resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.45, whiteSpace: 'pre-wrap' };
const propertyDetailsTextareaStyle = { ...textareaStyle, minHeight: '150px' };
const interactionNotesTextareaStyle = { ...textareaStyle, minHeight: '190px' };

const toggleContainerStyle = { display: 'flex', gap: '8px', marginBottom: '6px' };
const toggleButtonStyle = { flex: 1, height: '32px', border: 'none', borderRadius: 'var(--radius-xs)', fontSize: '10px', fontWeight: 800, cursor: 'pointer' };

const selectedCustomerBoxStyle = { display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--bg-surface-elevated)', padding: '8px 12px', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-strong)' };
const clearCustomerButtonStyle = { marginLeft: 'auto', border: 'none', background: 'transparent', color: 'var(--accent-primary)', fontSize: '11px', fontWeight: 800, cursor: 'pointer' };

const dropdownStyle = { position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-surface)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', zIndex: 10, maxHeight: '180px', overflowY: 'auto', marginTop: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' };
const dropdownItemStyle = { padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid var(--border-subtle)', fontSize: '12px' };

const inlineFormStyle = { display: 'flex', flexDirection: 'column', gap: '8px' };

// Project info card
const projectInfoStyle = {
  background: 'var(--bg-surface-elevated)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-xs)',
  padding: '12px 14px',
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  marginTop: '4px'
};
const projectInfoGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
  gap: '10px'
};
const amenityBadgeStyle = {
  fontSize: '9px',
  fontWeight: 700,
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: '4px',
  padding: '2px 6px',
  color: 'var(--text-secondary)'
};

const submitButtonStyle = { height: '40px', border: 'none', borderRadius: 'var(--radius-xs)', background: 'var(--text-primary)', color: 'var(--bg-surface)', padding: '0 24px', fontSize: '12px', fontWeight: 800, cursor: 'pointer', width: 'fit-content' };
const secondaryButtonStyle = { height: '32px', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', padding: '0 14px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' };

// Processing / Spinner
const processingCardStyle = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 32px', background: 'var(--bg-surface)', textAlign: 'center' };
const spinnerStyle = { width: '32px', height: '32px', border: '3px solid var(--border-strong)', borderTop: '3px solid var(--text-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' };

// Results Layout
const resultGridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--sp-5)' };
const resultCardStyle = { background: 'var(--bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' };
const panelTitleStyle = { fontSize: '13px', fontWeight: 800, margin: '0 0 4px 0', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '6px', color: 'var(--text-primary)' };

const insightRowStyle = { display: 'flex', flexDirection: 'column', gap: '4px' };
const insightLabelStyle = { fontSize: '9px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em' };
const insightValueStyle = { fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 };
const insightSplitStyle = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' };
const badgeStyle = { fontSize: '9px', fontWeight: 700, padding: '3px 8px', borderRadius: '4px' };

const taskRowStyle = { display: 'flex', gap: '10px', alignItems: 'center', background: 'var(--bg-surface-elevated)', padding: '8px 12px', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)' };

const copyButtonStyle = { border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', padding: '4px 10px', fontSize: '10px', fontWeight: 800, cursor: 'pointer' };
const previewBoxStyle = { margin: 0, padding: '12px', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', fontSize: '11px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.4 };

const submitErrorStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '10px 14px',
  background: 'rgba(239, 68, 68, 0.08)',
  border: '1px solid rgba(239, 68, 68, 0.25)',
  borderLeft: '3px solid var(--status-error)',
  borderRadius: 'var(--radius-xs)',
  color: 'var(--status-error)',
  fontSize: '12px',
  fontWeight: 600,
  lineHeight: 1.4
};
