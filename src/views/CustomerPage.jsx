import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSales } from '../context/SalesContext';
import CustomerPulseQrModal from '../customer-pulse/CustomerPulseQrModal';
import { API_BASE_URL, apiRequest, authHeaders } from '../lib/api';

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

  // Selected Tab inside Form
  const [formTab, setFormTab] = useState("general"); // general | call | site_visit

  // Call tracking states
  const [callPhone, setCallPhone] = useState("");
  const [callStartTime, setCallStartTime] = useState("");
  const [callEndTime, setCallEndTime] = useState("");
  const [callDuration, setCallDuration] = useState("");
  const [callPurpose, setCallPurpose] = useState("");
  const [callOutcome, setCallOutcome] = useState("");
  const [callFollowUp, setCallFollowUp] = useState(false);

  // Site visit tracking states
  const [visitProjectName, setVisitProjectName] = useState("");
  const [visitTime, setVisitTime] = useState("");
  const [visitDuration, setVisitDuration] = useState("");
  const [visitNotes, setVisitNotes] = useState("");
  const [visitLatitude, setVisitLatitude] = useState("");
  const [visitLongitude, setVisitLongitude] = useState("");
  const [visitAccuracy, setVisitAccuracy] = useState("");
  const [visitPhotoUrl, setVisitPhotoUrl] = useState("");
  const [visitSignatureUrl, setVisitSignatureUrl] = useState("");
  const [pulseGeneratingVisitId, setPulseGeneratingVisitId] = useState(null);
  const [pulseQr, setPulseQr] = useState(null);
  const [pulseSummary, setPulseSummary] = useState(null);

  // Prefill phone number when customer loads
  useEffect(() => {
    if (customer?.phone) {
      setCallPhone(customer.phone);
    }
  }, [customer]);

  // Submit Call Tracking
  const handleCallSubmit = async (e) => {
    e.preventDefault();
    if (!callPhone || !callStartTime || !callEndTime || !callDuration) {
      alert("Please fill all required call tracking fields.");
      return;
    }
    setInteractionSubmitting(true);
    try {
      const payload = {
        phone: callPhone,
        startTime: new Date(callStartTime).toISOString(),
        endTime: new Date(callEndTime).toISOString(),
        durationSeconds: Number(callDuration),
        purpose: callPurpose || undefined,
        outcome: callOutcome || undefined,
        followUpRequired: !!callFollowUp
      };

      const res = await fetch(`${API_BASE_URL}/customers/${customerId}/calls`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Failed to log call tracking");

      alert("Call tracked successfully!");
      setCallStartTime("");
      setCallEndTime("");
      setCallDuration("");
      setCallPurpose("");
      setCallOutcome("");
      setCallFollowUp(false);
      setShowInteractionForm(false);
      loadSalesHistory();
    } catch (err) {
      alert(err.message || "Failed to log call.");
    } finally {
      setInteractionSubmitting(false);
    }
  };

  // Prefill geolocation mock for site visits
  const handlePrefillGeo = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setVisitLatitude(String(position.coords.latitude));
          setVisitLongitude(String(position.coords.longitude));
          setVisitAccuracy(String(position.coords.accuracy));
        },
        (error) => {
          setVisitLatitude("13.0827");
          setVisitLongitude("80.2707");
          setVisitAccuracy("15");
        }
      );
    } else {
      setVisitLatitude("13.0827");
      setVisitLongitude("80.2707");
      setVisitAccuracy("10");
    }
  };

  // Submit Site Visit Tracking
  const handleSiteVisitSubmit = async (e) => {
    e.preventDefault();
    if (!visitTime) {
      alert("Visit time is required.");
      return;
    }
    setInteractionSubmitting(true);
    try {
      const payload = {
        propertyProjectName: visitProjectName || undefined,
        visitTime: new Date(visitTime).toISOString(),
        visitDurationMinutes: visitDuration ? Number(visitDuration) : undefined,
        notes: visitNotes || undefined,
        gpsLatitude: visitLatitude ? Number(visitLatitude) : undefined,
        gpsLongitude: visitLongitude ? Number(visitLongitude) : undefined,
        geoAccuracyMeters: visitAccuracy ? Number(visitAccuracy) : undefined,
        photoProofUrl: visitPhotoUrl || undefined,
        customerSignatureUrl: visitSignatureUrl || undefined
      };

      const res = await fetch(`${API_BASE_URL}/customers/${customerId}/site-visits`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Failed to log site visit");

      alert("Site visit logged successfully!");
      setVisitProjectName("");
      setVisitTime("");
      setVisitDuration("");
      setVisitNotes("");
      setVisitLatitude("");
      setVisitLongitude("");
      setVisitAccuracy("");
      setVisitPhotoUrl("");
      setVisitSignatureUrl("");
      setShowInteractionForm(false);
      loadSalesHistory();
    } catch (err) {
      alert(err.message || "Failed to log site visit.");
    } finally {
      setInteractionSubmitting(false);
    }
  };

  // Verification actions (Admin / AGM)
  const handleVerifyCall = async (callId, status) => {
    try {
      const res = await fetch(`${API_BASE_URL}/customers/calls/${callId}/verify`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status })
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.message || "Failed to verify call");
      }
      alert(`Call verification updated to: ${status}`);
      loadSalesHistory();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleVerifySiteVisit = async (visitId, status) => {
    try {
      const res = await fetch(`${API_BASE_URL}/customers/site-visits/${visitId}/verify`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status })
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.message || "Failed to verify site visit");
      }
      alert(`Site visit verification updated to: ${status}`);
      loadSalesHistory();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleGeneratePulseQr = async (visit) => {
    setPulseGeneratingVisitId(visit.id);
    try {
      const result = await apiRequest('/customer-pulse/session', {
        method: 'POST',
        body: JSON.stringify({
          customerId,
          siteVisitId: visit.id
        })
      });
      setPulseQr(result);
    } catch (err) {
      alert(err.message || 'Failed to generate Customer Pulse QR.');
    } finally {
      setPulseGeneratingVisitId(null);
    }
  };

  // Form states for customer interaction (Sales Intelligence)

  const [showInteractionForm, setShowInteractionForm] = useState(false);
  const [interactionNotes, setInteractionNotes] = useState("");
  const [loanInfo, setLoanInfo] = useState("");
  const [financialInfo, setFinancialInfo] = useState("");
  const [conversationNotes, setConversationNotes] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");
  
  // Property capture states
  const [projectName, setProjectName] = useState("");
  const [builder, setBuilder] = useState("");
  const [propertyType, setPropertyType] = useState("Apartment");
  const [location, setLocation] = useState("");
  const [area, setArea] = useState("");
  const [unitNumber, setUnitNumber] = useState("");
  const [constructionStatus, setConstructionStatus] = useState("Under Construction");
  const [propertyCost, setPropertyCost] = useState("");
  const [bookingAmount, setBookingAmount] = useState("");
  const [loanAmount, setLoanAmount] = useState("");
  const [downPayment, setDownPayment] = useState("");
  const [registrationDate, setRegistrationDate] = useState("");

  const [interactionSubmitting, setInteractionSubmitting] = useState(false);
  const [salesHistory, setSalesHistory] = useState({ interactions: [], propertyDetails: null, allProperties: [], aiAnalyses: [] });

  // Load Sales History (Interactions, Property Details, AI Analysis)
  const loadSalesHistory = async () => {
    try {
      const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/customers/${customerId}/interactions`, {
        headers: authHeaders()
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setSalesHistory(json.data);
        if (json.data.propertyDetails) {
          const p = json.data.propertyDetails;
          setProjectName(p.project_name || "");
          setBuilder(p.builder || "");
          setPropertyType(p.property_type || "Apartment");
          setLocation(p.location || "");
          setArea(p.area || "");
          setUnitNumber(p.unit_number || "");
          setConstructionStatus(p.construction_status || "Under Construction");
          setPropertyCost(p.property_cost || "");
          setBookingAmount(p.booking_amount || "");
          setLoanAmount(p.loan_amount || "");
          setDownPayment(p.down_payment || "");
          setRegistrationDate(p.registration_date || "");
        }
      }
    } catch (err) {
      console.error("Failed to load customer sales history", err);
    }
  };

  const handleInteractionSubmit = async (e) => {
    e.preventDefault();
    if (!interactionNotes.trim()) {
      alert("Interaction notes are required.");
      return;
    }
    setInteractionSubmitting(true);
    try {
      const payload = {
        interactionNotes,
        loanInformation: loanInfo || undefined,
        financialInformation: financialInfo || undefined,
        conversationNotes: conversationNotes || undefined,
        followUpNotes: followUpNotes || undefined,
        propertyDetails: (projectName || unitNumber) ? {
          projectName: projectName || undefined,
          builder: builder || undefined,
          propertyType: propertyType || undefined,
          location: location || undefined,
          area: area || undefined,
          unitNumber: unitNumber || undefined,
          constructionStatus: constructionStatus || undefined,
          propertyCost: propertyCost ? Number(propertyCost) : null,
          bookingAmount: bookingAmount ? Number(bookingAmount) : null,
          loanAmount: loanAmount ? Number(loanAmount) : null,
          downPayment: downPayment ? Number(downPayment) : null,
          registrationDate: registrationDate || null
        } : undefined
      };

      const res = await fetch(`${API_BASE_URL}/customers/${customerId}/interactions`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Failed to save interaction");

      alert("Interaction recorded and analyzed successfully!");
      setInteractionNotes("");
      setLoanInfo("");
      setFinancialInfo("");
      setConversationNotes("");
      setFollowUpNotes("");
      setShowInteractionForm(false);
      
      loadSalesHistory();
      fetchAll();
    } catch (err) {
      alert(err.message || "Failed to submit interaction.");
    } finally {
      setInteractionSubmitting(false);
    }
  };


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

      // 5. Fetch Customer Pulse summary
      const pulseRes = await fetch(`${API_BASE_URL}/customer-pulse/customer/${customerId}`, { headers: authHeaders() });
      if (pulseRes.ok) {
        const pulseJson = await pulseRes.json().catch(() => ({}));
        setPulseSummary(pulseJson.data || null);
      } else {
        setPulseSummary(null);
      }

    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to sync customer details.');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    fetchAll();
    loadSalesHistory();
  }, [customerId, fetchAll]);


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

  // Must be declared here (before any early returns) to satisfy React Rules of Hooks.
  const summaryObj = useMemo(() => {
    if (!pulseSummary) return null;
    const summary = pulseSummary.customer_pulse_summary;
    if (Array.isArray(summary)) return summary[0];
    return summary;
  }, [pulseSummary]);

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
      <CustomerPulseQrModal 
        pulse={pulseQr} 
        customerName={customer?.display_name} 
        customerPhone={customer?.phone} 
        onClose={() => setPulseQr(null)} 
      />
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
        <div style={{ display: 'flex', gap: 10, marginLeft: 16 }}>
          <button 
            onClick={() => setShowInteractionForm(!showInteractionForm)} 
            style={{ 
              padding: '8px 16px',
              background: showInteractionForm ? 'var(--bg-surface-elevated)' : 'var(--accent-primary)',
              border: showInteractionForm ? '1px solid var(--border-strong)' : 'none',
              borderRadius: 'var(--radius-xs)',
              fontSize: '11px',
              fontWeight: 800,
              color: showInteractionForm ? 'var(--text-primary)' : 'white',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <span>{showInteractionForm ? "Close Form" : "📝 Log Interaction / Property"}</span>
          </button>
        </div>
      </div>


      {/* Interaction Submission & Property Capture Form */}
      {showInteractionForm && (
        <div className="content-card animate-slide-up" style={{ ...cardStyle, marginBottom: 'var(--sp-5)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 12, marginBottom: 16 }}>
            <h3 style={{ ...sectionTitleStyle, margin: 0 }}>Log Sales Activity</h3>
            <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>Select activity type to record and process database entries.</span>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            {[
              { key: 'general', label: '📝 General Notes' },
              { key: 'call',    label: '📞 Phone Call' },
              { key: 'site_visit', label: '🏠 Site Visit' }
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setFormTab(key)}
                style={{
                  height: 32,
                  padding: '0 14px',
                  background: formTab === key ? 'var(--accent-primary)' : 'var(--bg-surface-elevated)',
                  border: formTab === key ? '1px solid var(--accent-primary)' : '1px solid var(--border-strong)',
                  color: formTab === key ? '#FFFFFF' : 'var(--text-secondary)',
                  borderRadius: 'var(--radius-xs)',
                  fontWeight: 800,
                  fontSize: 10,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {formTab === "general" && (
            <form onSubmit={handleInteractionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
              
              {/* Left Column: Notes & Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h4 style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent-primary)', margin: '0 0 4px 0', textTransform: 'uppercase' }}>Activity Details</h4>
                
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Activity Notes *
                  <textarea
                    rows={4}
                    value={interactionNotes}
                    onChange={(e) => setInteractionNotes(e.target.value)}
                    style={{ ...textareaStyle, marginTop: 4 }}
                    required
                    placeholder="Describe what was discussed (e.g. customer called looking for a 2BHK. Price sensitive but ready with booking amount. Wants ground floor for parents)."
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Conversation Logs
                  <textarea
                    rows={3}
                    value={conversationNotes}
                    onChange={(e) => setConversationNotes(e.target.value)}
                    style={{ ...textareaStyle, marginTop: 4 }}
                    placeholder="Paste email transcripts, chat logs or raw call notes..."
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Loan Eligibility Notes
                    <input
                      type="text"
                      value={loanInfo}
                      onChange={(e) => setLoanInfo(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. HDFC bank pre-approved"
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Financial Details
                    <input
                      type="text"
                      value={financialInfo}
                      onChange={(e) => setFinancialInfo(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. Self financing, ready in 30 days"
                    />
                  </label>
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Follow-up
                  <input
                    type="text"
                    value={followUpNotes}
                    onChange={(e) => setFollowUpNotes(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    placeholder="e.g. Call back on Monday to schedule site visit"
                  />
                </label>
              </div>

              {/* Right Column: Property Captured */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h4 style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent-primary)', margin: '0 0 4px 0', textTransform: 'uppercase' }}>Property Capture (Optional)</h4>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Project Name
                    <input
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. Nova Edens"
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Builder
                    <input
                      type="text"
                      value={builder}
                      onChange={(e) => setBuilder(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. Nova Lifespace"
                    />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Property Type
                    <select
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                      style={{ ...selectStyle, marginTop: 4 }}
                    >
                      <option value="Apartment">Apartment</option>
                      <option value="Villa">Villa</option>
                      <option value="Plot">Plot</option>
                      <option value="Commercial">Commercial</option>
                    </select>
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Construction Status
                    <select
                      value={constructionStatus}
                      onChange={(e) => setConstructionStatus(e.target.value)}
                      style={{ ...selectStyle, marginTop: 4 }}
                    >
                      <option value="Under Construction">Under Construction</option>
                      <option value="Ready to Move">Ready to Move</option>
                      <option value="Upcoming">Upcoming / Launching</option>
                      <option value="Resale">Resale</option>
                    </select>
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Location
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. Manapakkam, Chennai"
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Area / Sq.Ft
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. 1200"
                    />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Unit Number
                    <input
                      type="text"
                      value={unitNumber}
                      onChange={(e) => setUnitNumber(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. Block A - F4"
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Registration Date
                    <input
                      type="date"
                      value={registrationDate}
                      onChange={(e) => setRegistrationDate(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                    />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Property Cost (₹)
                    <input
                      type="number"
                      min="0"
                      value={propertyCost}
                      onChange={(e) => setPropertyCost(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. 6500000"
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Booking Amount (₹)
                    <input
                      type="number"
                      min="0"
                      value={bookingAmount}
                      onChange={(e) => setBookingAmount(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. 100000"
                    />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Loan Amount (₹)
                    <input
                      type="number"
                      min="0"
                      value={loanAmount}
                      onChange={(e) => setLoanAmount(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. 5000000"
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Down Payment (₹)
                    <input
                      type="number"
                      min="0"
                      value={downPayment}
                      onChange={(e) => setDownPayment(e.target.value)}
                      style={{ ...inputStyle, marginTop: 4 }}
                      placeholder="e.g. 1400000"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <button type="button" style={secondaryButtonStyle} onClick={() => setShowInteractionForm(false)}>Cancel</button>
              <button
                type="submit"
                disabled={interactionSubmitting}
                style={formSubmitButtonStyle(interactionSubmitting)}
              >
                {interactionSubmitting ? 'Processing...' : 'Save Interaction'}
              </button>
            </div>
          </form>
          )}

          {/* Phone Call Activity Form */}
          {formTab === "call" && (
            <form onSubmit={handleCallSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Phone Number *
                  <input
                    type="text"
                    value={callPhone}
                    onChange={(e) => setCallPhone(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    required
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Duration (Seconds) *
                  <input
                    type="number"
                    min="0"
                    value={callDuration}
                    onChange={(e) => setCallDuration(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    required
                    placeholder="e.g. 180"
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Start Time *
                  <input
                    type="datetime-local"
                    value={callStartTime}
                    onChange={(e) => setCallStartTime(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    required
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  End Time *
                  <input
                    type="datetime-local"
                    value={callEndTime}
                    onChange={(e) => setCallEndTime(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    required
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Call Purpose
                  <select
                    value={callPurpose}
                    onChange={(e) => setCallPurpose(e.target.value)}
                    style={{ ...selectStyle, marginTop: 4 }}
                  >
                    <option value="">Select Purpose</option>
                    <option value="Initial Inquiry">Initial Inquiry</option>
                    <option value="Follow-up Call">Follow-up Call</option>
                    <option value="Pricing Negotiation">Pricing Negotiation</option>
                    <option value="Schedule Site Visit">Schedule Site Visit</option>
                    <option value="Post Site Visit Review">Post Site Visit Review</option>
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Call Outcome
                  <select
                    value={callOutcome}
                    onChange={(e) => setCallOutcome(e.target.value)}
                    style={{ ...selectStyle, marginTop: 4 }}
                  >
                    <option value="">Select Outcome</option>
                    <option value="Answered / Connected">Answered / Connected</option>
                    <option value="Busy / No Answer">Busy / No Answer</option>
                    <option value="Switch Off">Switch Off</option>
                    <option value="Callback Scheduled">Callback Scheduled</option>
                    <option value="Not Interested">Not Interested</option>
                  </select>
                </label>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-secondary)', marginTop: 8 }}>
                <input
                  type="checkbox"
                  checked={callFollowUp}
                  onChange={(e) => setCallFollowUp(e.target.checked)}
                  style={{ width: 16, height: 16, cursor: 'pointer' }}
                />
                Follow-up required
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
                <button type="button" style={secondaryButtonStyle} onClick={() => setShowInteractionForm(false)}>Cancel</button>
                <button type="submit" disabled={interactionSubmitting} style={formSubmitButtonStyle(interactionSubmitting)}>
                  {interactionSubmitting ? 'Logging...' : 'Log Phone Call'}
                </button>
              </div>
            </form>
          )}

          {/* Site Visit Activity Form */}
          {formTab === "site_visit" && (
            <form onSubmit={handleSiteVisitSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Property / Project Name
                  <input
                    type="text"
                    value={visitProjectName}
                    onChange={(e) => setVisitProjectName(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    placeholder="e.g. Nova Edens"
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Visit Time *
                  <input
                    type="datetime-local"
                    value={visitTime}
                    onChange={(e) => setVisitTime(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    required
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Visit Duration (Minutes)
                  <input
                    type="number"
                    min="0"
                    value={visitDuration}
                    onChange={(e) => setVisitDuration(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    placeholder="e.g. 45"
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  GPS Coordinates (Geo Tracking)
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <input
                      type="text"
                      value={visitLatitude}
                      readOnly
                      placeholder="Latitude"
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <input
                      type="text"
                      value={visitLongitude}
                      readOnly
                      placeholder="Longitude"
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={handlePrefillGeo}
                      style={{
                        padding: '0 12px',
                        background: 'var(--accent-primary)',
                        color: 'white',
                        border: 'none',
                        borderRadius: 'var(--radius-xs)',
                        fontWeight: 800,
                        fontSize: 10,
                        cursor: 'pointer'
                      }}
                    >
                      📍 Fetch GPS
                    </button>
                  </div>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Photo Proof URL (Optional)
                  <input
                    type="text"
                    value={visitPhotoUrl}
                    onChange={(e) => setVisitPhotoUrl(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    placeholder="e.g. https://storage.viyaan.ai/photo_proof_123.jpg"
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Customer Signature URL (Optional)
                  <input
                    type="text"
                    value={visitSignatureUrl}
                    onChange={(e) => setVisitSignatureUrl(e.target.value)}
                    style={{ ...inputStyle, marginTop: 4 }}
                    placeholder="e.g. https://storage.viyaan.ai/signature_123.png"
                  />
                </label>
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Visit Notes
                <textarea
                  rows={3}
                  value={visitNotes}
                  onChange={(e) => setVisitNotes(e.target.value)}
                  style={{ ...textareaStyle, marginTop: 4 }}
                  placeholder="Describe details discussed during the property visit..."
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
                <button type="button" style={secondaryButtonStyle} onClick={() => setShowInteractionForm(false)}>Cancel</button>
                <button type="submit" disabled={interactionSubmitting} style={formSubmitButtonStyle(interactionSubmitting)}>
                  {interactionSubmitting ? 'Logging...' : 'Log Site Visit'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}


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

          {/* Detailed Sales Interaction Log */}
          {salesHistory?.interactions && salesHistory.interactions.length > 0 && (
            <div className="content-card animate-slide-up" style={{ ...cardStyle, marginTop: 'var(--sp-4)' }}>
              <h3 style={sectionTitleStyle}>Detailed Sales Interaction Log</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
                {salesHistory.interactions.map((inter) => (
                  <div key={inter.id} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontWeight: 800 }}>
                        {new Date(inter.interaction_date).toLocaleString()}
                      </span>
                      {inter.aiAnalysis && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <span style={{ fontSize: '9px', fontWeight: 800, padding: '2px 6px', background: 'var(--accent-primary-alpha)', color: 'var(--accent-primary)', borderRadius: 4 }}>
                            {inter.aiAnalysis.buying_intent || "Medium"} Intent
                          </span>
                          <span style={{ fontSize: '9px', fontWeight: 800, padding: '2px 6px', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-strong)', color: 'var(--text-secondary)', borderRadius: 4 }}>
                            {inter.aiAnalysis.customer_sentiment || "Curious"}
                          </span>
                        </div>
                      )}
                    </div>

                    <p style={{ fontSize: '12px', color: 'var(--text-primary)', margin: 0, lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>
                      {inter.interaction_notes}
                    </p>

                    {(inter.loan_information || inter.financial_information) && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, background: 'var(--bg-surface-elevated)', padding: 8, borderRadius: 4 }}>
                        {inter.loan_information && (
                          <div>
                            <span style={{ fontSize: '9px', color: 'var(--text-tertiary)', fontWeight: 800 }}>LOAN INFO</span>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 700 }}>{inter.loan_information}</div>
                          </div>
                        )}
                        {inter.financial_information && (
                          <div>
                            <span style={{ fontSize: '9px', color: 'var(--text-tertiary)', fontWeight: 800 }}>FINANCIALS</span>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 700 }}>{inter.financial_information}</div>
                          </div>
                        )}
                      </div>
                    )}

                    {inter.follow_up_notes && (
                      <div style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: 700 }}>
                        📅 Follow-up: {inter.follow_up_notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Phone Call Activity Log */}
          {salesHistory?.calls && salesHistory.calls.length > 0 && (
            <div className="content-card animate-slide-up" style={{ ...cardStyle, marginTop: 'var(--sp-4)' }}>
              <h3 style={sectionTitleStyle}>Call Activity</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
                {salesHistory.calls.map((call) => (
                  <div key={call.id} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontWeight: 800 }}>
                        {new Date(call.start_time).toLocaleString()}
                      </span>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span style={{ 
                          fontSize: '9px', 
                          fontWeight: 800, 
                          padding: '2px 6px', 
                          background: call.verification_status === 'verified' ? 'rgba(16, 185, 129, 0.1)' : 
                                      call.verification_status === 'rejected' ? 'rgba(239, 68, 68, 0.1)' : 
                                      call.verification_status === 'flagged' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(107, 114, 128, 0.1)', 
                          color: call.verification_status === 'verified' ? 'var(--status-success, #10B981)' : 
                                 call.verification_status === 'rejected' ? 'var(--status-error, #EF4444)' : 
                                 call.verification_status === 'flagged' ? 'var(--status-warning, #F59E0B)' : 'var(--text-secondary)',
                          borderRadius: 4 
                        }}>
                          {call.verification_status.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div style={{ fontSize: '12px', color: 'var(--text-primary)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div><strong>Phone:</strong> {call.phone}</div>
                      <div><strong>Duration:</strong> {call.duration_seconds} seconds</div>
                      {call.purpose && <div><strong>Purpose:</strong> {call.purpose}</div>}
                      {call.outcome && <div><strong>Outcome:</strong> {call.outcome}</div>}
                    </div>

                    {/* Verification Actions (Admin / AGM Only) */}
                    {(sessionStorage.getItem('viyaan_user_role') === 'administrator' || sessionStorage.getItem('viyaan_user_role') === 'agm') && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                        <button onClick={() => handleVerifyCall(call.id, 'verified')} style={{ padding: '3px 8px', fontSize: '9px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid var(--status-success, #10B981)', color: 'var(--status-success, #10B981)', borderRadius: 4, cursor: 'pointer', fontWeight: 800 }}>Verify</button>
                        <button onClick={() => handleVerifyCall(call.id, 'rejected')} style={{ padding: '3px 8px', fontSize: '9px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid var(--status-error, #EF4444)', color: 'var(--status-error, #EF4444)', borderRadius: 4, cursor: 'pointer', fontWeight: 800 }}>Reject</button>
                        <button onClick={() => handleVerifyCall(call.id, 'flagged')} style={{ padding: '3px 8px', fontSize: '9px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid var(--status-warning, #F59E0B)', color: 'var(--status-warning, #F59E0B)', borderRadius: 4, cursor: 'pointer', fontWeight: 800 }}>Flag</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Site Visit Activity Log */}
          {salesHistory?.siteVisits && salesHistory.siteVisits.length > 0 && (
            <div className="content-card animate-slide-up" style={{ ...cardStyle, marginTop: 'var(--sp-4)' }}>
              <h3 style={sectionTitleStyle}>Visit Activity</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
                {salesHistory.siteVisits.map((visit) => (
                  <div key={visit.id} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontWeight: 800 }}>
                        {new Date(visit.visit_time).toLocaleString()}
                      </span>
                      <span style={{ 
                        fontSize: '9px', 
                        fontWeight: 800, 
                        padding: '2px 6px', 
                        background: visit.verification_status === 'verified' ? 'rgba(16, 185, 129, 0.1)' : 
                                    visit.verification_status === 'rejected' ? 'rgba(239, 68, 68, 0.1)' : 
                                    visit.verification_status === 'flagged' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(107, 114, 128, 0.1)', 
                        color: visit.verification_status === 'verified' ? 'var(--status-success, #10B981)' : 
                               visit.verification_status === 'rejected' ? 'var(--status-error, #EF4444)' : 
                               visit.verification_status === 'flagged' ? 'var(--status-warning, #F59E0B)' : 'var(--text-secondary)',
                        borderRadius: 4 
                      }}>
                        {visit.verification_status.toUpperCase()}
                      </span>
                    </div>

                    <div style={{ fontSize: '12px', color: 'var(--text-primary)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {visit.property_project_name && <div><strong>Project:</strong> {visit.property_project_name}</div>}
                      {visit.visit_duration_minutes && <div><strong>Duration:</strong> {visit.visit_duration_minutes} minutes</div>}
                      {visit.gps_latitude && (
                        <div style={{ gridColumn: 'span 2' }}>
                          <strong>📍 GPS Geo Location:</strong> Lat {visit.gps_latitude}, Lon {visit.gps_longitude} (Accuracy: {visit.geo_accuracy_meters}m)
                        </div>
                      )}
                      {visit.photo_proof_url && (
                        <div style={{ gridColumn: 'span 2' }}>
                          <strong>📸 Photo Proof:</strong> <a href={visit.photo_proof_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'underline' }}>View Uploaded Proof</a>
                        </div>
                      )}
                      {visit.customer_signature_url && (
                        <div style={{ gridColumn: 'span 2' }}>
                          <strong>✍️ Customer Signature:</strong> <a href={visit.customer_signature_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'underline' }}>View Signature Image</a>
                        </div>
                      )}
                    </div>

                    {visit.notes && (
                      <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '4px 0 0 0', fontStyle: 'italic' }}>
                        Notes: "{visit.notes}"
                      </p>
                    )}

                    {/* Verification Actions (Admin / AGM Only) */}
                    <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => handleGeneratePulseQr(visit)}
                        disabled={pulseGeneratingVisitId === visit.id}
                        style={{ padding: '5px 10px', fontSize: '9px', background: 'var(--accent-primary-alpha)', border: '1px solid var(--accent-primary)', color: 'var(--accent-primary)', borderRadius: 4, cursor: pulseGeneratingVisitId === visit.id ? 'wait' : 'pointer', fontWeight: 800 }}
                      >
                        {pulseGeneratingVisitId === visit.id ? 'Generating Review...' : 'Send Customer Review'}
                      </button>
                      {(sessionStorage.getItem('viyaan_user_role') === 'administrator' || sessionStorage.getItem('viyaan_user_role') === 'agm') && (
                        <>
                          <button onClick={() => handleVerifySiteVisit(visit.id, 'verified')} style={{ padding: '3px 8px', fontSize: '9px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid var(--status-success, #10B981)', color: 'var(--status-success, #10B981)', borderRadius: 4, cursor: 'pointer', fontWeight: 800 }}>Verify</button>
                          <button onClick={() => handleVerifySiteVisit(visit.id, 'rejected')} style={{ padding: '3px 8px', fontSize: '9px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid var(--status-error, #EF4444)', color: 'var(--status-error, #EF4444)', borderRadius: 4, cursor: 'pointer', fontWeight: 800 }}>Reject</button>
                          <button onClick={() => handleVerifySiteVisit(visit.id, 'flagged')} style={{ padding: '3px 8px', fontSize: '9px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid var(--status-warning, #F59E0B)', color: 'var(--status-warning, #F59E0B)', borderRadius: 4, cursor: 'pointer', fontWeight: 800 }}>Flag</button>
                        </>
                      )}
                      </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={rightColStyle}>
          {/* Customer Feedback Intelligence Summary Card */}
          {summaryObj?.summary_data && (
            <div className="content-card animate-slide-up" style={{ ...cardStyle, borderLeft: '4px solid var(--status-success, #10B981)', background: 'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-surface-elevated) 100%)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ ...sectionTitleStyle, color: 'var(--status-success, #10B981)', borderBottom: 'none', paddingBottom: 0 }}>✨ Nova Customer Experience</h3>
                <span style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', padding: '2px 6px', borderRadius: 4, background: summaryObj.summary_data.follow_up_priority === 'High' ? 'rgba(239, 68, 68, 0.1)' : summaryObj.summary_data.follow_up_priority === 'Medium' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)', color: summaryObj.summary_data.follow_up_priority === 'High' ? 'var(--status-error)' : summaryObj.summary_data.follow_up_priority === 'Medium' ? 'var(--status-warning)' : 'var(--status-success)' }}>
                  {summaryObj.summary_data.follow_up_priority} Priority
                </span>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '11px', marginTop: 8 }}>
                <div>
                  <span style={memoryLabelStyle}>Visit Experience</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: '#FBBF24' }}>
                      {'★'.repeat(summaryObj.summary_data.overall_satisfaction || 0)}
                      {'☆'.repeat(5 - (summaryObj.summary_data.overall_satisfaction || 0))}
                    </span>
                    <span style={{ fontSize: '10px' }}>
                      {summaryObj.summary_data.visit_rating ? summaryObj.summary_data.visit_rating.replace(/[\u263a-\u263f\ud83c-\ud83e\udc00-\udfff]/g, '').trim() : (summaryObj.summary_data.overall_satisfaction === 5 ? 'Excellent' : summaryObj.summary_data.overall_satisfaction === 4 ? 'Very Good' : 'Good')}
                    </span>
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Buying Stage</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {summaryObj.summary_data.buying_stage || "Exploring"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Timeline</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {summaryObj.summary_data.purchase_timeline || "N/A"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Main Decision Factor</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {summaryObj.summary_data.primary_concern || "N/A"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Preferred Contact</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {summaryObj.summary_data.contact_preference || "N/A"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Confidence</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {Math.round((summaryObj.summary_data.confidence || 0.95) * 100)}%
                  </div>
                </div>

                <div style={{ gridColumn: 'span 2', marginTop: 4, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                  <span style={{ ...memoryLabelStyle, color: 'var(--status-success, #10B981)' }}>Recommended Action</span>
                  <p style={{ ...recommendationStyle, marginTop: 4, color: 'var(--text-primary)', fontWeight: 700 }}>
                    {summaryObj.summary_data.recommended_action || "No action recommended."}
                  </p>
                </div>

                {summaryObj.summary_data.key_observations?.length > 0 && (
                  <div style={{ gridColumn: 'span 2', marginTop: 4 }}>
                    <span style={memoryLabelStyle}>Key Observations</span>
                    <ul style={{ margin: '4px 0 0 0', paddingLeft: 14, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      {summaryObj.summary_data.key_observations.map((obs, i) => (
                        <li key={i}>{obs}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AI Sales Intelligence Insights */}
          {salesHistory?.aiAnalyses && salesHistory.aiAnalyses.length > 0 && (
            <div className="content-card animate-slide-up" style={{ ...cardStyle, borderLeft: '4px solid var(--accent-primary)', background: 'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-surface-elevated) 100%)' }}>
              <h3 style={{ ...sectionTitleStyle, color: 'var(--accent-primary)' }}>✨ AI Sales Intelligence</h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '11px', marginTop: 8 }}>
                <div>
                  <span style={memoryLabelStyle}>Sentiment</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.aiAnalyses[0].customer_sentiment || "Curious"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Buying Intent</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.aiAnalyses[0].buying_intent || "Medium"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Urgency</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.aiAnalyses[0].urgency || "Medium"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Financial Readiness</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.aiAnalyses[0].financial_readiness || "N/A"}
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <span style={memoryLabelStyle}>Loan Eligibility Indicators</span>
                  <div style={{ fontWeight: 700, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {salesHistory.aiAnalyses[0].loan_eligibility_indicators || "N/A"}
                  </div>
                </div>
                {salesHistory.aiAnalyses[0].property_preference && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <span style={memoryLabelStyle}>Property Preference</span>
                    <div style={{ fontWeight: 700, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {salesHistory.aiAnalyses[0].property_preference}
                    </div>
                  </div>
                )}
                {salesHistory.aiAnalyses[0].family_requirements && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <span style={memoryLabelStyle}>Family Requirements</span>
                    <div style={{ fontWeight: 700, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {salesHistory.aiAnalyses[0].family_requirements}
                    </div>
                  </div>
                )}
              </div>

              {salesHistory.aiAnalyses[0].pain_points?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <span style={memoryLabelStyle}>Pain Points</span>
                  <div style={tagsContainerStyle}>
                    {salesHistory.aiAnalyses[0].pain_points.map((pt, i) => (
                      <span key={i} style={{ ...tagStyle, background: 'rgba(239, 68, 68, 0.05)', color: 'var(--status-error)' }}>{pt}</span>
                    ))}
                  </div>
                </div>
              )}

              {salesHistory.aiAnalyses[0].risk_factors?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <span style={memoryLabelStyle}>Risk Factors</span>
                  <div style={tagsContainerStyle}>
                    {salesHistory.aiAnalyses[0].risk_factors.map((rf, i) => (
                      <span key={i} style={{ ...tagStyle, background: 'rgba(239, 68, 68, 0.05)', color: 'var(--status-error)' }}>⚠️ {rf}</span>
                    ))}
                  </div>
                </div>
              )}

              {salesHistory.aiAnalyses[0].competitor_mentions?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <span style={memoryLabelStyle}>Competitors Mentioned</span>
                  <div style={tagsContainerStyle}>
                    {salesHistory.aiAnalyses[0].competitor_mentions.map((comp, i) => (
                      <span key={i} style={{ ...tagStyle, background: 'rgba(245, 158, 11, 0.05)', color: 'var(--status-warning)' }}>{comp}</span>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                <span style={{ ...memoryLabelStyle, color: 'var(--accent-primary)' }}>Next Best Action</span>
                <p style={{ ...recommendationStyle, marginTop: 4 }}>
                  {salesHistory.aiAnalyses[0].next_best_action || "Schedule follow-up to check document readiness."}
                </p>
              </div>

              <div style={{ marginTop: 4 }}>
                <span style={memoryLabelStyle}>Recommended Follow-up</span>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: 2, fontWeight: 700 }}>
                  {salesHistory.aiAnalyses[0].recommended_follow_up || "Within 3 days"}
                </div>
              </div>
            </div>
          )}

          {/* Property Capture Details Card */}
          {salesHistory?.propertyDetails && (
            <div className="content-card animate-slide-up" style={cardStyle}>
              <h3 style={sectionTitleStyle}>Captured Property Details</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '11px', marginTop: 8 }}>
                <div>
                  <span style={memoryLabelStyle}>Project Name</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.project_name || "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Builder</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.builder || "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Property Type</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.property_type || "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Location</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.location || "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Unit Number</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.unit_number || "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Area</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.area || "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Status</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.construction_status || "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Property Cost</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.property_cost ? `₹${Number(salesHistory.propertyDetails.property_cost).toLocaleString()}` : "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Booking Amount</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.booking_amount ? `₹${Number(salesHistory.propertyDetails.booking_amount).toLocaleString()}` : "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Loan Amount</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.loan_amount ? `₹${Number(salesHistory.propertyDetails.loan_amount).toLocaleString()}` : "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Down Payment</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.down_payment ? `₹${Number(salesHistory.propertyDetails.down_payment).toLocaleString()}` : "-"}
                  </div>
                </div>
                <div>
                  <span style={memoryLabelStyle}>Registration Date</span>
                  <div style={{ fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                    {salesHistory.propertyDetails.registration_date || "-"}
                  </div>
                </div>
              </div>
            </div>
          )}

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
const formSubmitButtonStyle = (disabled) => ({ height: '36px', padding: '0 22px', background: disabled ? 'var(--text-tertiary)' : 'var(--text-primary)', color: 'var(--bg-surface)', border: 'none', borderRadius: 'var(--radius-xs)', fontSize: '11px', fontWeight: 800, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.65 : 1, transition: 'all 0.15s ease', whiteSpace: 'nowrap' });

const inputStyle = { width: '100%', minWidth: 0, height: 44, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', padding: '0 12px', fontSize: 'var(--fs-xs)', outline: 'none' };
const selectStyle = { ...inputStyle, appearance: 'auto' };
const textareaStyle = { ...inputStyle, height: 'auto', minHeight: '90px', padding: '10px 12px', resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.45 };
