import React, { useEffect, useMemo, useState } from 'react';
import { API_BASE_URL, authHeaders, getEmployeeSession } from '../lib/api';
import ProjectWorkspace from './ProjectWorkspace';
import ProfessionalProfile from './ProfessionalProfile';
import PerformanceDashboard from './PerformanceDashboard';

const ADMIN_TABS = [
  'Overview',
  'Employees',
  'Customers',
  'Conversations',
  'Timeline',
  'Tasks',
  'Project Workspace',
  'AI',
  'Storage',
  'System Health',
  'Environment',
  'Reports & Analytics',
  'Audit Logs',
  'Backups'
];

function formatDate(value) {
  if (!value) return 'No date';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No date';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatDisplayValue(value, fallback = '-') {
  if (React.isValidElement(value)) return value;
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

async function readApi(path, options = {}) {
  const headers = { ...authHeaders() };
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {})
    }
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json.data;
}

export default function AdminControlCenter({ onLogout }) {
  const session = useMemo(() => getEmployeeSession(), []);
  const role = session?.employee?.role || '';
  
  const isSystemAdmin = role === 'admin' || role === 'owner';
  const visibleTabs = useMemo(() => {
    if (isSystemAdmin) {
      return ['Overview', 'Performance', 'AGM Teams', 'Employees', 'Customers', 'Conversations', 'Timeline', 'Tasks', 'Project Workspace', 'AI', 'Storage', 'System Health', 'Environment', 'Reports & Analytics', 'Audit Logs', 'Backups'];
    }
    return ['Overview', 'Performance', 'Employees', 'Customers', 'Conversations', 'Timeline', 'Tasks', 'Project Workspace', 'AI', 'Storage', 'System Health'];
  }, [role, isSystemAdmin]);

  const [activeTab, setActiveTab] = useState('Overview');
  const [dashboard, setDashboard] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isAdmin = role === 'admin' || role === 'manager' || role === 'owner';
  const [profileEmployee, setProfileEmployee] = useState(null);

  // AGM Teams States
  const [teamsList, setTeamsList] = useState([]);
  const [availableAgms, setAvailableAgms] = useState([]);
  const [showTeamForm, setShowTeamForm] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [teamName, setTeamName] = useState('');
  const [teamAgmId, setTeamAgmId] = useState('');
  const [teamStatus, setTeamStatus] = useState('active');

  // Employee Transfer States
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferEmployee, setTransferEmployee] = useState(null);
  const [selectedTeamForTransfer, setSelectedTeamForTransfer] = useState('');

  const loadTeams = async () => {
    try {
      const data = await readApi('/agm-teams');
      setTeamsList(data || []);
    } catch (err) {}
  };

  const loadAvailableAgms = async (excludeTeamId) => {
    try {
      const path = excludeTeamId ? `/agm-teams/agms/available?excludeTeamId=${excludeTeamId}` : '/agm-teams/agms/available';
      const data = await readApi(path);
      setAvailableAgms(data || []);
    } catch (err) {}
  };

  const handleSaveTeam = async (e) => {
    if (e) e.preventDefault();
    if (!teamName.trim()) return;

    setKBLoading(true);
    setKBStatus(editingTeam ? 'Updating AGM Team...' : 'Creating AGM Team...');
    try {
      const payload = {
        teamName: teamName.trim(),
        assignedAgmUserId: teamAgmId || null,
        status: teamStatus
      };

      if (editingTeam) {
        await readApi(`/agm-teams/${editingTeam.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await readApi('/agm-teams', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      setTeamName('');
      setTeamAgmId('');
      setTeamStatus('active');
      setShowTeamForm(false);
      setEditingTeam(null);
      await loadAll();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const handleEditTeamClick = (team) => {
    setEditingTeam(team);
    setTeamName(team.teamName);
    setTeamAgmId(team.assignedAgmUserId || '');
    setTeamStatus(team.status);
    loadAvailableAgms(team.id);
    setShowTeamForm(true);
  };

  const handleCreateTeamClick = () => {
    setEditingTeam(null);
    setTeamName('');
    setTeamAgmId('');
    setTeamStatus('active');
    loadAvailableAgms();
    setShowTeamForm(true);
  };

  const handleOpenTransfer = (emp) => {
    setTransferEmployee(emp);
    setSelectedTeamForTransfer(emp.agm_team_id || emp.agmTeamId || '');
    setShowTransferModal(true);
  };

  const handleSaveTransfer = async () => {
    if (!transferEmployee) return;
    setKBLoading(true);
    setKBStatus('Transferring employee...');
    try {
      await readApi('/agm-teams/transfer-employee', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: transferEmployee.id,
          teamId: selectedTeamForTransfer || null
        })
      });
      setShowTransferModal(false);
      setTransferEmployee(null);
      await loadAll();
    } catch (err) {
      alert(`Transfer failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  // Project Library States
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectDetailTab, setProjectDetailTab] = useState('overview'); // 'overview' | 'inventory' | 'marketing' | 'json'
  const [projectDocType, setProjectDocType] = useState('Brochure'); // Brochure, Layout Plan, Floor Plan, Pricing Sheet, FAQ
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectLocation, setNewProjectLocation] = useState('');
  const [newProjectDescription, setNewProjectDescription] = useState('');
  const [showNewProjForm, setShowNewProjForm] = useState(false);
  const [projectJsonText, setProjectJsonText] = useState('');
  const [isEditingJson, setIsEditingJson] = useState(false);

  // Knowledge ingestion sub-states
  const [kbOption, setKBOption] = useState('website');
  const [crawlUrl, setCrawlUrl] = useState('https://novalifespace.in/');
  const [maxPages, setMaxPages] = useState(15);
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [docTags, setDocTags] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = React.useRef(null);
  const [kbLoading, setKBLoading] = useState(false);
  const [kbStatus, setKBStatus] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const auditsPromise = isSystemAdmin ? readApi('/admin/audit-logs') : Promise.resolve([]);
      const teamsPromise = isSystemAdmin ? readApi('/agm-teams') : Promise.resolve([]);

      const [dash, emp, cust, conv, tsk, know, ai, audits, projs, tms] = await Promise.all([
        readApi('/admin/dashboard'),
        readApi(`/admin/employees?search=${encodeURIComponent(query)}`),
        readApi(`/admin/customers?search=${encodeURIComponent(query)}`),
        readApi(`/admin/conversations?search=${encodeURIComponent(query)}`),
        readApi('/tasks'),
        readApi(`/knowledge/documents?status=all&search=${encodeURIComponent(query)}&pageSize=50`),
        readApi('/admin/ai/status'),
        auditsPromise,
        readApi('/projects'),
        teamsPromise
      ]);
      setDashboard(dash);
      setEmployees(emp);
      setCustomers(cust);
      setConversations(conv);
      setTasks(tsk);
      setKnowledge(know);
      setAiStatus(ai);
      setAuditLogs(audits);
      setProjects(projs || []);
      setTeamsList(tms || []);
    } catch (err) {
      setError(err.message || 'Admin data failed to load');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadAll();
  }, [isAdmin]);

  const approveKnowledge = async (id, status) => {
    setKBLoading(true);
    setKBStatus('Updating approval status...');
    try {
      await readApi(`/knowledge/documents/${id}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setKBStatus('Grounding status updated.');
      await loadAll();
    } catch (err) {
      setKBStatus(`Update failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const deleteKnowledge = async (id) => {
    setKBLoading(true);
    setKBStatus('Deleting object...');
    try {
      await readApi(`/knowledge/documents/${id}`, { method: 'DELETE' });
      setKBStatus('Knowledge object deleted.');
      await loadAll();
    } catch (err) {
      setKBStatus(`Delete failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const disableEmployee = async (id) => {
    await readApi(`/admin/employees/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'disabled' })
    });
    await loadAll();
  };

  const deleteRecord = async (path) => {
    await readApi(path, { method: 'DELETE' });
    await loadAll();
  };

  const handleCrawlSubmit = async (event) => {
    event.preventDefault();
    setKBLoading(true);
    setKBStatus('Crawling website pages and indexing knowledge...');
    try {
      const data = await readApi('/knowledge-ingestion/website', {
        method: 'POST',
        body: JSON.stringify({
          rootUrl: crawlUrl,
          maxPages: Number(maxPages)
        })
      });
      setKBStatus(`Website indexing complete. Crawled ${data?.pagesCrawled || 0} pages.`);
      await loadAll();
    } catch (err) {
      setKBStatus(`Website indexing failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const handleDocSubmit = async (event) => {
    event.preventDefault();
    setKBLoading(true);
    setKBStatus('Saving document and indexing knowledge...');
    try {
      await readApi('/knowledge/documents', {
        method: 'POST',
        body: JSON.stringify({
          title: docTitle,
          content: docContent,
          sourceType: 'admin_note',
          tags: docTags.split(',').map((tag) => tag.trim()).filter(Boolean)
        })
      });
      setKBStatus('Document grounding added successfully.');
      setDocTitle('');
      setDocContent('');
      setDocTags('');
      await loadAll();
    } catch (err) {
      setKBStatus(`Save failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const handleFileSubmit = async (event) => {
    if (event) event.preventDefault();
    if (!selectedFile) return;

    setKBLoading(true);
    setUploadProgress(0);
    setUploadError('');
    setKBStatus('Initializing upload...');

    try {
      // Validate type
      const ext = selectedFile.name.split('.').pop()?.toLowerCase();
      const allowed = ['pdf', 'doc', 'docx', 'txt'];
      if (!allowed.includes(ext)) {
        throw new Error('Invalid file format. Please upload a PDF, DOC, DOCX, or TXT file.');
      }

      // Validate size (10MB limit)
      if (selectedFile.size > 10 * 1024 * 1024) {
        throw new Error('File size exceeds the 10MB limit.');
      }

      const formData = new FormData();
      formData.append('document', selectedFile);

      const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
      const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');

      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${API_BASE_URL}/knowledge/documents`, true);
        xhr.setRequestHeader('Authorization', `Bearer ${token || ''}`);
        xhr.setRequestHeader('x-workspace-id', workspaceId || '');

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const percent = Math.round((e.loaded / e.total) * 100);
            setUploadProgress(percent);
            setKBStatus(`Uploading file: ${percent}%`);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(null);
          } else {
            try {
              const resJson = JSON.parse(xhr.responseText);
              reject(new Error(resJson.error?.message || 'Upload failed.'));
            } catch {
              reject(new Error(`Server error: status ${xhr.status}`));
            }
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error during file upload.'));
        };

        xhr.send(formData);
      });

      setKBStatus('File grounding uploaded and indexed successfully.');
      setSelectedFile(null);
      setUploadProgress(0);
      await loadAll();
    } catch (err) {
      setUploadError(err.message);
      setKBStatus(`Upload failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const handleCreateProject = async (e) => {
    if (e) e.preventDefault();
    if (!newProjectName.trim()) return;

    setKBLoading(true);
    setKBStatus('Creating new project...');
    try {
      await readApi('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: newProjectName.trim(),
          location: newProjectLocation.trim() || undefined,
          description: newProjectDescription.trim() || undefined
        })
      });
      setKBStatus('Project created successfully!');
      setNewProjectName('');
      setNewProjectLocation('');
      setNewProjectDescription('');
      setShowNewProjForm(false);
      await loadAll();
    } catch (err) {
      setKBStatus(`Creation failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const handleSaveProjectJson = async (projectId) => {
    setKBLoading(true);
    setKBStatus('Updating project structured data...');
    try {
      const parsed = JSON.parse(projectJsonText);
      await readApi(`/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          structuredData: parsed
        })
      });
      setKBStatus('Project structured data updated successfully.');
      setIsEditingJson(false);
      await loadAll();
    } catch (err) {
      alert(`Invalid JSON or update failed: ${err.message}`);
      setKBStatus(`Update failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  const handleUploadProjectDoc = async (projectId, file) => {
    if (!file) return;
    setKBLoading(true);
    setUploadProgress(0);
    setUploadError('');
    setKBStatus('Uploading project document to AI engine...');

    try {
      const formData = new FormData();
      formData.append('document', file);
      formData.append('documentType', projectDocType);

      const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
      const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');

      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${API_BASE_URL}/projects/${projectId}/documents`, true);
        xhr.setRequestHeader('Authorization', `Bearer ${token || ''}`);
        xhr.setRequestHeader('x-workspace-id', workspaceId || '');

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const percent = Math.round((e.loaded / e.total) * 100);
            setUploadProgress(percent);
            setKBStatus(`Ingesting and parsing document: ${percent}%`);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(null);
          } else {
            try {
              const resJson = JSON.parse(xhr.responseText);
              reject(new Error(resJson.error?.message || 'Upload failed.'));
            } catch {
              reject(new Error(`Server error: status ${xhr.status}`));
            }
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error during file upload.'));
        };

        xhr.send(formData);
      });

      setKBStatus('Document successfully processed! Real-time project data updated.');
      setSelectedFile(null);
      setUploadProgress(0);
      await loadAll();
    } catch (err) {
      setUploadError(err.message);
      setKBStatus(`Processing failed: ${err.message}`);
    } finally {
      setKBLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="content-card" style={panelStyle}>
        <h1 style={titleStyle}>Admin Control Center</h1>
        <p style={bodyStyle}>Administrator or Manager role is required to manage platform operations.</p>
      </div>
    );
  }

  if (profileEmployee) {
    return (
      <ProfessionalProfile
        mode="admin"
        employeeId={profileEmployee.id}
        employeeName={profileEmployee.full_name}
        onCancel={() => setProfileEmployee(null)}
        onComplete={loadAll}
      />
    );
  }

  return (
    <div style={pageStyle}>
      <section style={headerStyle}>
        <div>
          <h1 style={titleStyle}>Admin Portal</h1>
          <p style={bodyStyle}>Workspace operational control, settings, and knowledge management.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" onClick={loadAll} style={secondaryButtonStyle}>{loading ? 'Refreshing...' : 'Refresh'}</button>
          <button type="button" onClick={onLogout} style={signOutButtonStyle}>Sign Out</button>
        </div>
      </section>

      <form onSubmit={(event) => { event.preventDefault(); loadAll(); }} style={searchStyle}>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records, parameters, or knowledge..." style={inputStyle} />
        <button type="submit" style={secondaryButtonStyle}>Search</button>
      </form>

      {error && <div style={errorStyle}>{error}</div>}

      <nav style={tabBarStyle}>
        {visibleTabs.map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            ...tabStyle,
            background: activeTab === tab ? 'var(--text-primary)' : 'var(--bg-surface-elevated)',
            color: activeTab === tab ? 'var(--bg-surface)' : 'var(--text-primary)'
          }}>{tab}</button>
        ))}
      </nav>

      {activeTab === 'Performance' && (
        <PerformanceDashboard />
      )}

      {activeTab === 'Overview' && dashboard && (
        <>
          <section style={gridStyle}>
            {[
              ['Backend Status', dashboard.health.backend.status],
              ['Frontend Status', dashboard.health.frontend.status],
              ['Groq Status', dashboard.health.groq ? `${dashboard.health.groq.status} - ${dashboard.health.groq.model}` : 'offline'],
              ['Supabase Status', dashboard.health.supabase.status],
              ['Database Health', dashboard.health.database.status],
              ['Storage Usage', `${dashboard.storage.files} files / ${dashboard.storage.buckets} buckets`],
              ['Knowledge Base Size', dashboard.counts.knowledgeObjects],
              ['Total Customers', dashboard.counts.customers],
              ['Total Conversations', dashboard.counts.conversations],
              ['Total Employees', dashboard.counts.employees],
              ['Total Tasks', dashboard.counts.tasks],
              ['Total AI Analyses', dashboard.counts.aiAnalyses],
              ['Timeline Events', dashboard.counts.timelineEvents]
            ].map(([label, value]) => <Metric key={label} label={label} value={value} />)}
          </section>
          <section className="content-card" style={panelStyle}>
            <h2 style={sectionTitleStyle}>Recent Activity Logs</h2>
            <Rows rows={dashboard.recentActivity || []} columns={['type', 'title', 'status', 'at']} />
          </section>
        </>
      )}

      {activeTab === 'Employees' && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Employee Profiles</h2>
          <Rows rows={employees.map((employee) => ({
            id: employee.id,
            name: employee.full_name,
            email: employee.email,
            agmTeam: employee.agmTeamName || 'Not Assigned',
            status: employee.status,
            conversations: employee.metrics?.conversations ?? 0,
            tasks: employee.metrics?.tasks ?? 0,
            lastSessionAt: formatDate(employee.lastSessionAt),
            action: (
              <div style={actionGroupStyle}>
                <button style={tinyButtonStyle} onClick={() => setProfileEmployee(employee)}>Profile</button>
                {isSystemAdmin && (
                  <button style={tinyButtonStyle} onClick={() => handleOpenTransfer(employee)}>Assign Team</button>
                )}
                <button style={tinyButtonStyle} onClick={() => disableEmployee(employee.id)}>Disable</button>
              </div>
            )
          }))} columns={['name', 'email', 'agmTeam', 'status', 'conversations', 'tasks', 'lastSessionAt', 'action']} />
        </section>
      )}

      {activeTab === 'Customers' && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>All Workspace Customers</h2>
          <Rows rows={customers.map((customer) => ({
            id: customer.id,
            name: customer.display_name,
            phone: customer.phone || '',
            email: customer.email || '',
            stage: customer.buying_stage || 'New',
            updated: formatDate(customer.updated_at),
            action: <button style={dangerButtonStyle} onClick={() => deleteRecord(`/admin/customers/${customer.id}`)}>Delete</button>
          }))} columns={['name', 'phone', 'email', 'stage', 'updated', 'action']} />
        </section>
      )}

      {activeTab === 'Conversations' && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>All Workspace Conversations</h2>
          <Rows rows={conversations.map((conversation) => ({
            id: conversation.id,
            channel: conversation.channel,
            occurred: formatDate(conversation.occurred_at),
            transcript: conversation.transcript?.slice(0, 90),
            language: conversation.analysis?.language || '',
            audio: conversation.audio_url ? <a href={conversation.audio_url} target="_blank" rel="noreferrer">Open</a> : 'No audio',
            action: <button style={dangerButtonStyle} onClick={() => deleteRecord(`/admin/conversations/${conversation.id}`)}>Delete</button>
          }))} columns={['channel', 'occurred', 'language', 'transcript', 'audio', 'action']} />
        </section>
      )}

      {activeTab === 'Timeline' && dashboard && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>System Activity Timeline Feed</h2>
          <Rows rows={dashboard.recentActivity || []} columns={['type', 'title', 'status', 'at']} />
        </section>
      )}

      {activeTab === 'Tasks' && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Task Tracking & Follow-ups</h2>
          <Rows rows={tasks.map(t => ({
            id: t.id,
            title: t.title,
            priority: t.priority,
            status: t.status,
            due: formatDate(t.due_at),
            source: t.source
          }))} columns={['title', 'priority', 'status', 'due', 'source']} />
        </section>
      )}

      {activeTab === 'Project Workspace' && (
        <ProjectWorkspace projects={projects} onReload={loadAll} />
      )}

      {activeTab === 'Project Library' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
          {selectedProjectId === null ? (
            <>
              {/* Projects Directory List */}
              <section className="content-card" style={panelStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h2 style={sectionTitleStyle}>Project Library</h2>
                    <p style={bodyStyle}>Manage physical inventory, specifications, and AI grounding for all property developments.</p>
                  </div>
                  <button 
                    onClick={() => setShowNewProjForm(!showNewProjForm)}
                    style={primaryButtonStyle}
                  >
                    {showNewProjForm ? 'Close Form' : '➕ Launch New Project'}
                  </button>
                </div>

                {showNewProjForm && (
                  <form onSubmit={handleCreateProject} style={{ ...formStyle, marginTop: '20px', borderTop: '1px solid var(--border-subtle)', paddingTop: '20px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <label style={labelStyle}>
                        Project Name *
                        <input 
                          type="text" 
                          value={newProjectName} 
                          onChange={(e) => setNewProjectName(e.target.value)} 
                          required 
                          placeholder="e.g. Nova Pinnacle" 
                          style={inputStyle} 
                        />
                      </label>
                      <label style={labelStyle}>
                        Location (City / Area)
                        <input 
                          type="text" 
                          value={newProjectLocation} 
                          onChange={(e) => setNewProjectLocation(e.target.value)} 
                          placeholder="e.g. Coimbatore" 
                          style={inputStyle} 
                        />
                      </label>
                    </div>
                    <label style={labelStyle}>
                      Overview Description
                      <textarea 
                        value={newProjectDescription} 
                        onChange={(e) => setNewProjectDescription(e.target.value)} 
                        placeholder="Provide a brief summary of the development..." 
                        style={textareaStyle} 
                      />
                    </label>
                    <button type="submit" style={primaryButtonStyle} disabled={kbLoading}>
                      {kbLoading ? 'Launching...' : 'Create Project Workspace'}
                    </button>
                  </form>
                )}

                {kbStatus && (
                  <div style={{
                    ...statusStyle,
                    marginTop: '12px',
                    background: kbStatus.toLowerCase().includes('failed') ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                    color: kbStatus.toLowerCase().includes('failed') ? 'var(--status-error)' : 'var(--status-success)',
                    borderLeft: `3px solid ${kbStatus.toLowerCase().includes('failed') ? 'var(--status-error)' : 'var(--status-success)'}`
                  }}>
                    {kbStatus}
                  </div>
                )}
              </section>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
                {projects.map((proj) => {
                  const data = proj.structured_data || {};
                  return (
                    <div key={proj.id} className="content-card animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--bg-surface)', padding: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <h3 style={{ fontSize: '14px', fontWeight: 800, margin: 0 }}>🏢 {proj.name}</h3>
                        <span style={{ fontSize: '9px', padding: '2px 6px', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--status-success)', borderRadius: '4px', fontWeight: 700 }}>
                          {data.status || proj.status || 'Active'}
                        </span>
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>📍 {proj.location || 'Chennai'}</span>
                      <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', height: '32px' }}>
                        {proj.description || 'No overview description provided yet.'}
                      </p>
                      
                      <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', marginTop: 'auto' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                          📊 {data.plots?.length || 0} Plots · {data.apartments?.length || 0} Flats
                        </span>
                        <button 
                          onClick={() => {
                            setSelectedProjectId(proj.id);
                            setProjectDetailTab('overview');
                            setProjectJsonText(JSON.stringify(proj.structured_data || {}, null, 2));
                          }}
                          style={{
                            marginLeft: 'auto',
                            border: 'none',
                            background: 'var(--text-primary)',
                            color: 'var(--bg-surface)',
                            borderRadius: '4px',
                            padding: '4px 10px',
                            fontSize: '10px',
                            fontWeight: 800,
                            cursor: 'pointer'
                          }}
                        >
                          Manage →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            (() => {
              const activeProj = projects.find(p => p.id === selectedProjectId);
              if (!activeProj) {
                setSelectedProjectId(null);
                return null;
              }
              const data = activeProj.structured_data || {};
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* Detail Header */}
                  <section className="content-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', background: 'var(--bg-surface)' }}>
                    <button 
                      onClick={() => setSelectedProjectId(null)}
                      style={secondaryButtonStyle}
                    >
                      ← Back
                    </button>
                    <div>
                      <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0 }}>🏢 {activeProj.name}</h2>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Workspace Context: {activeProj.location || 'Chennai'}</span>
                    </div>
                  </section>

                  {/* Project Ingestion Status Status Bar */}
                  {kbStatus && (
                    <div style={{
                      ...statusStyle,
                      background: kbStatus.toLowerCase().includes('failed') ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                      color: kbStatus.toLowerCase().includes('failed') ? 'var(--status-error)' : 'var(--status-success)',
                      borderLeft: `3px solid ${kbStatus.toLowerCase().includes('failed') ? 'var(--status-error)' : 'var(--status-success)'}`
                    }}>
                      {kbStatus}
                    </div>
                  )}

                  {/* Workspace Menu Tabs */}
                  <div style={{ display: 'flex', gap: '6px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '6px' }}>
                    {[
                      ['overview', 'Overview'],
                      ['inventory', 'Inventory & Plots'],
                      ['marketing', 'Brochures & Grounding'],
                      ['json', 'Raw JSON Context']
                    ].map(([tabVal, tabLabel]) => (
                      <button
                        key={tabVal}
                        onClick={() => setProjectDetailTab(tabVal)}
                        style={{
                          border: 'none',
                          background: projectDetailTab === tabVal ? 'var(--text-primary)' : 'transparent',
                          color: projectDetailTab === tabVal ? 'var(--bg-surface)' : 'var(--text-secondary)',
                          padding: '6px 12px',
                          fontSize: '11px',
                          fontWeight: 800,
                          borderRadius: '4px',
                          cursor: 'pointer'
                        }}
                      >
                        {tabLabel}
                      </button>
                    ))}
                  </div>

                  {/* Tab Contents */}
                  {projectDetailTab === 'overview' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>
                      <div className="content-card" style={{ ...cardStyle, background: 'var(--bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <h3 style={sectionTitleStyle}>Description</h3>
                        <p style={{ fontSize: '12px', lineHeight: 1.6, color: 'var(--text-secondary)', margin: 0 }}>
                          {data.description || activeProj.description || 'No description extracted. Ingest a brochure or layout statement to populate.'}
                        </p>

                        <h3 style={sectionTitleStyle}>Project Highlights</h3>
                        {data.highlights && data.highlights.length > 0 ? (
                          <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {data.highlights.map((h, i) => <li key={i}>{formatDisplayValue(h)}</li>)}
                          </ul>
                        ) : (
                          <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', margin: 0 }}>No highlights extracted yet.</p>
                        )}
                      </div>

                      <div className="content-card" style={{ ...cardStyle, background: 'var(--bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <h3 style={sectionTitleStyle}>Overview Stats</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
                            <span style={{ color: 'var(--text-tertiary)', fontWeight: 700 }}>PROJECT NAME</span>
                            <span style={{ fontWeight: 800 }}>{formatDisplayValue(data.name || activeProj.name)}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
                            <span style={{ color: 'var(--text-tertiary)', fontWeight: 700 }}>CITY</span>
                            <span style={{ fontWeight: 800 }}>{formatDisplayValue(data.city, 'Chennai')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
                            <span style={{ color: 'var(--text-tertiary)', fontWeight: 700 }}>PROJECT TYPE</span>
                            <span style={{ fontWeight: 800 }}>{formatDisplayValue(data.projectType, 'Plots')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
                            <span style={{ color: 'var(--text-tertiary)', fontWeight: 700 }}>PRICING TIER</span>
                            <span style={{ fontWeight: 800 }}>{formatDisplayValue(data.pricing, 'On Request')}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
                            <span style={{ color: 'var(--text-tertiary)', fontWeight: 700 }}>RERA APPROVED</span>
                            <span style={{ fontWeight: 800 }}>{formatDisplayValue(data.specifications?.find((s) => String(s || '').toLowerCase().includes('rera')), 'Yes')}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {projectDetailTab === 'inventory' && (
                    <div className="content-card" style={{ background: 'var(--bg-surface)', padding: '20px' }}>
                      <h3 style={sectionTitleStyle}>Plot Inventory ({data.plots?.length || 0} Units)</h3>
                      {data.plots && data.plots.length > 0 ? (
                        <div style={{ maxHeight: '300px', overflowY: 'auto', marginTop: '10px' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
                            <thead>
                              <tr style={{ borderBottom: '2px solid var(--border-strong)', color: 'var(--text-tertiary)', fontWeight: 800 }}>
                                <th style={{ padding: '8px' }}>PLOT NO</th>
                                <th style={{ padding: '8px' }}>SIZE (SQ.FT)</th>
                                <th style={{ padding: '8px' }}>FACING</th>
                                <th style={{ padding: '8px' }}>ROAD WIDTH</th>
                                <th style={{ padding: '8px' }}>STATUS</th>
                              </tr>
                            </thead>
                            <tbody>
                              {data.plots.map((plot, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                                  <td style={{ padding: '8px', fontWeight: 800 }}>Plot {formatDisplayValue(plot.plotNumber || plot.number)}</td>
                                  <td style={{ padding: '8px' }}>{formatDisplayValue(plot.sizeSqFt || plot.size)}</td>
                                  <td style={{ padding: '8px' }}>{formatDisplayValue(plot.facing)}</td>
                                  <td style={{ padding: '8px' }}>{formatDisplayValue(plot.roadWidthFt || plot.roadWidth)}</td>
                                  <td style={{ padding: '8px' }}>
                                    <span style={{
                                      fontSize: '9px',
                                      fontWeight: 800,
                                      padding: '2px 6px',
                                      background: String(plot.status).toLowerCase().includes('sold') ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                                      color: String(plot.status).toLowerCase().includes('sold') ? 'var(--status-error)' : 'var(--status-success)',
                                      borderRadius: '4px'
                                    }}>
                                      {formatDisplayValue(plot.status, 'Available')}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p style={emptyTextStyle}>No plot listings parsed yet. Ingest a layout plan statement or area statement above.</p>
                      )}
                    </div>
                  )}

                  {projectDetailTab === 'marketing' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      {/* Document Grounding Uploader */}
                      <div className="content-card" style={{ background: 'var(--bg-surface)', padding: '20px' }}>
                        <h3 style={sectionTitleStyle}>Document Ingestion & AI Parsing</h3>
                        <p style={bodyStyle}>Upload PDFs, layouts, or pricing sheets. The AI will immediately parse and merge details into the project knowledge workspace.</p>

                        <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          <label style={labelStyle}>
                            Document Category
                            <select 
                              value={projectDocType} 
                              onChange={(e) => setProjectDocType(e.target.value)}
                              style={selectStyle}
                            >
                              <option value="Brochure">Project Brochure</option>
                              <option value="Layout Plan">Layout Plan / Plot Statements</option>
                              <option value="Floor Plan">Floor Plan / Flat statement</option>
                              <option value="Pricing Sheet">Pricing Sheet & Offers</option>
                              <option value="FAQ">Project FAQ & Sales Notes</option>
                            </select>
                          </label>

                          <input
                            type="file"
                            ref={fileInputRef}
                            accept=".txt,.md,.pdf,.doc,.docx"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              if (file) {
                                setSelectedFile(file);
                              }
                            }}
                            style={{ display: 'none' }}
                          />

                          {!selectedFile ? (
                            <div 
                              onClick={() => fileInputRef.current?.click()}
                              style={{
                                border: '2px dashed var(--border-strong)',
                                borderRadius: '4px',
                                padding: '20px',
                                textAlign: 'center',
                                background: 'var(--bg-surface-elevated)',
                                cursor: 'pointer'
                              }}
                            >
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Click to pick brochure, layout, or floor plan</span>
                              <div style={{ fontSize: '9px', color: 'var(--text-tertiary)', marginTop: '4px' }}>Supports PDF, DOCX, TXT</div>
                            </div>
                          ) : (
                            <div style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-strong)', borderRadius: '4px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '11px', fontWeight: 800 }}>📄 {selectedFile.name}</span>
                                <button onClick={() => setSelectedFile(null)} style={{ border: 'none', background: 'transparent', color: 'var(--status-error)', cursor: 'pointer', fontWeight: 700 }}>✕</button>
                              </div>
                              <button 
                                onClick={() => handleUploadProjectDoc(activeProj.id, selectedFile)}
                                style={primaryButtonStyle}
                                disabled={kbLoading}
                              >
                                {kbLoading ? `Processing Ingestion: ${uploadProgress}%` : '⚡ Process Document'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Amenities and connectivity */}
                      <div className="content-card" style={{ background: 'var(--bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <h3 style={sectionTitleStyle}>Project Amenities</h3>
                        {data.amenities && data.amenities.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {data.amenities.map((am, i) => (
                              <span key={i} style={{ fontSize: '10px', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '4px', padding: '4px 8px', fontWeight: 700 }}>
                                🌳 {formatDisplayValue(am)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p style={emptyTextStyle}>No amenities extracted yet.</p>
                        )}

                        <h3 style={sectionTitleStyle}>FAQs</h3>
                        {data.faqs && data.faqs.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                            {data.faqs.map((faq, i) => (
                              <div key={i} style={{ background: 'var(--bg-surface-elevated)', padding: '8px', borderRadius: '4px' }}>
                                <strong style={{ fontSize: '10px', color: 'var(--text-primary)', display: 'block' }}>Q: {formatDisplayValue(faq.question)}</strong>
                                <span style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginTop: '2px' }}>A: {formatDisplayValue(faq.answer)}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p style={emptyTextStyle}>No FAQs generated yet.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {projectDetailTab === 'json' && (
                    <div className="content-card" style={{ background: 'var(--bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 style={sectionTitleStyle}>Raw Project JSON Workspace Context</h3>
                        <button 
                          onClick={() => {
                            if (isEditingJson) {
                              handleSaveProjectJson(activeProj.id);
                            } else {
                              setProjectJsonText(JSON.stringify(data, null, 2));
                              setIsEditingJson(true);
                            }
                          }}
                          style={primaryButtonStyle}
                        >
                          {isEditingJson ? '💾 Save JSON Changes' : '📝 Edit JSON Context'}
                        </button>
                      </div>

                      {isEditingJson ? (
                        <textarea
                          value={projectJsonText}
                          onChange={(e) => setProjectJsonText(e.target.value)}
                          style={{
                            width: '100%',
                            height: '400px',
                            fontFamily: 'monospace',
                            fontSize: '11px',
                            background: '#1e1e1e',
                            color: '#d4d4d4',
                            padding: '12px',
                            borderRadius: '4px',
                            border: '1px solid var(--border-strong)',
                            outline: 'none',
                            resize: 'vertical'
                          }}
                        />
                      ) : (
                        <pre style={{
                          margin: 0,
                          padding: '12px',
                          background: 'var(--bg-surface-elevated)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '4px',
                          fontFamily: 'monospace',
                          fontSize: '10px',
                          color: 'var(--text-secondary)',
                          maxHeight: '400px',
                          overflowY: 'auto'
                        }}>
                          {JSON.stringify(data, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}

      {activeTab === 'AI' && aiStatus && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>AI Engine Metrics</h2>
          <div style={gridStyle}>
            <Metric label="Provider" value={aiStatus.provider} />
            <Metric label="Model" value={aiStatus.model} />
            <Metric label="Configured" value={aiStatus.configured ? 'Yes' : 'No'} />
            <Metric label="Timeout" value={`${aiStatus.timeoutMs} ms`} />
          </div>
          <Rows rows={(Array.isArray(aiStatus.latest) ? aiStatus.latest : []).map((row) => ({
            provider: row.provider,
            status: row.status,
            latency: `${row.latency_ms} ms`,
            prompt: `${row.prompt_name} ${row.prompt_version}`,
            at: formatDate(row.created_at)
          }))} columns={['provider', 'status', 'latency', 'prompt', 'at']} />
        </section>
      )}

      {activeTab === 'Storage' && dashboard && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Storage Metrics</h2>
          <div style={gridStyle}>
            <Metric label="Total Files" value={dashboard.storage?.files} />
            <Metric label="Total Buckets" value={dashboard.storage?.buckets} />
            <Metric label="Total Size (MB)" value={Number.isFinite(Number(dashboard.storage?.bytes)) ? (Number(dashboard.storage.bytes) / 1024 / 1024).toFixed(2) : '0.00'} />
          </div>
          <Rows rows={Array.isArray(dashboard.storage?.bucketDetails) ? dashboard.storage.bucketDetails : []} columns={['name', 'files', 'bytes']} />
        </section>
      )}

      {activeTab === 'System Health' && dashboard && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>System Health Diagnostics</h2>
          <div style={gridStyle}>
            <Metric label="API Gateway" value={dashboard.health?.api?.status} />
            <Metric label="Database Connection" value={dashboard.health?.database?.status} />
            <Metric label="Node Server Memory" value={`${dashboard.monitoring?.memoryUsageMb ?? 0} MB`} />
            <Metric label="System Uptime" value={`${Math.round(Number(dashboard.monitoring?.uptimeSeconds ?? 0) / 60)} minutes`} />
          </div>
        </section>
      )}

      {activeTab === 'Environment' && dashboard && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Environment Configuration</h2>
          <div style={gridStyle}>
            <Metric label="Node Version" value={dashboard.monitoring?.nodeVersion} />
            <Metric label="API Version" value={dashboard.health?.api?.version} />
            <Metric label="AI Provider" value={aiStatus?.configured ? 'Groq' : 'Offline'} />
            <Metric label="Active Model" value={aiStatus?.model} />
          </div>
        </section>
      )}

      {activeTab === 'Reports & Analytics' && dashboard && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Reports</h2>
          <div style={gridStyle}>
            <Metric label="Total Conversations" value={dashboard.counts?.conversations} />
            <Metric label="Pending Tasks" value={dashboard.counts?.tasks} />
            <Metric label="Indexed Knowledge" value={dashboard.counts?.knowledgeObjects} />
          </div>
        </section>
      )}

      {activeTab === 'Audit Logs' && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Administrative Audit Logs</h2>
          <Rows rows={auditLogs.map(l => ({
            id: l.id,
            action: l.action,
            entity: l.entity_type,
            at: formatDate(l.created_at),
            metadata: JSON.stringify(l.metadata)
          }))} columns={['action', 'entity', 'at', 'metadata']} />
        </section>
      )}

      {activeTab === 'Backups' && (
        <section className="content-card" style={panelStyle}>
          <h2 style={sectionTitleStyle}>Backup & Recovery Management</h2>
          <div style={gridStyle}>
            <Metric label="Database Backup" value="Offline Archive Approved" />
            <Metric label="Audio Backup" value="Offline Archive Approved" />
          </div>
        </section>
      )}

      {activeTab === 'AGM Teams' && isSystemAdmin && (
        <section className="content-card" style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={sectionTitleStyle}>AGM Teams Master</h2>
            <button onClick={handleCreateTeamClick} style={tinyButtonStyle}>+ Create Team</button>
          </div>

          {showTeamForm && (
            <form onSubmit={handleSaveTeam} style={formStyle}>
              <h3 style={sectionTitleStyle}>{editingTeam ? 'Edit AGM Team' : 'Create AGM Team'}</h3>
              <label style={labelStyle}>
                Team Name
                <input value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="e.g. Suresh Team" style={inputStyle} required />
              </label>
              <label style={labelStyle}>
                Assigned AGM (Manager)
                <select value={teamAgmId} onChange={e => setTeamAgmId(e.target.value)} style={selectStyle}>
                  <option value="">No AGM Assigned</option>
                  {editingTeam && editingTeam.agm && (
                    <option value={editingTeam.agm.id}>{editingTeam.agm.full_name} (Current)</option>
                  )}
                  {availableAgms.map(agm => (
                    <option key={agm.id} value={agm.id}>{agm.full_name} ({agm.employee_code || agm.id})</option>
                  ))}
                </select>
              </label>
              <label style={labelStyle}>
                Status
                <select value={teamStatus} onChange={e => setTeamStatus(e.target.value)} style={selectStyle}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
                <button type="button" onClick={() => setShowTeamForm(false)} style={secondaryButtonStyle}>Cancel</button>
                <button type="submit" style={primaryButtonStyle}>Save Team</button>
              </div>
            </form>
          )}

          <Rows rows={teamsList.map(team => ({
            id: team.id,
            teamName: team.teamName,
            status: team.status,
            agm: team.agm ? `${team.agm.full_name} (${team.agm.employee_code || 'No Code'})` : 'Unassigned',
            members: team.memberCount ?? 0,
            action: (
              <button style={tinyButtonStyle} onClick={() => handleEditTeamClick(team)}>Edit</button>
            )
          }))} columns={['teamName', 'status', 'agm', 'members', 'action']} />
        </section>
      )}

      {showTransferModal && transferEmployee && (
        <div style={dialogBackdropStyle} role="presentation">
          <div className="content-card" style={dialogStyle} role="dialog" aria-modal="true">
            <span style={eyebrowStyle}>Transfer Employee</span>
            <h2 style={sectionTitleStyle}>Assign AGM Team</h2>
            <p style={bodyStyle}>Select the team to assign <strong>{transferEmployee.full_name || transferEmployee.name}</strong> to:</p>
            
            <select 
              value={selectedTeamForTransfer} 
              onChange={e => setSelectedTeamForTransfer(e.target.value)} 
              style={{ ...selectStyle, marginTop: 8 }}
            >
              <option value="">No Team Assigned</option>
              {teamsList.map(team => (
                <option key={team.id} value={team.id}>{team.teamName}</option>
              ))}
            </select>

            <div style={dialogActionsStyle}>
              <button type="button" onClick={() => { setShowTransferModal(false); setTransferEmployee(null); }} style={secondaryButtonStyle}>Cancel</button>
              <button type="button" onClick={handleSaveTransfer} style={primaryButtonStyle}>Confirm Assignment</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="content-card" style={metricStyle}>
      <span style={metricLabelStyle}>{label}</span>
      <strong style={metricValueStyle}>{formatDisplayValue(value, '0')}</strong>
    </div>
  );
}

function Rows({ rows, columns }) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const safeColumns = Array.isArray(columns) ? columns : [];
  if (!safeRows.length || !safeColumns.length) return <p style={bodyStyle}>No records found.</p>;
  return (
    <div style={tableStyle}>
      {safeRows.map((row) => (
        <div key={row.id || JSON.stringify(row)} style={rowStyle}>
          {safeColumns.map((column) => (
            <div key={column} style={cellStyle}>
              <span style={cellLabelStyle}>{column}</span>
              <span style={cellValueStyle}>{formatDisplayValue(row[column])}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const pageStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)', paddingBottom: 'var(--sp-6)' };
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-3)' };
const titleStyle = { fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--text-primary)' };
const sectionTitleStyle = { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--text-primary)' };
const bodyStyle = { fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', lineHeight: 1.5 };
const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 'var(--sp-3)' };
const panelStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', background: 'var(--bg-surface)' };
const metricStyle = { display: 'flex', flexDirection: 'column', gap: 5, background: 'var(--bg-surface-elevated)' };
const metricLabelStyle = { fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 800, textTransform: 'uppercase' };
const metricValueStyle = { fontSize: 'var(--fs-sm)', color: 'var(--text-primary)', overflowWrap: 'anywhere' };
const tabBarStyle = { display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 };
const tabStyle = { border: 'none', borderRadius: 'var(--radius-xs)', padding: '8px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' };
const searchStyle = { display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 };
const inputStyle = { minWidth: 0, height: 40, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', padding: '0 12px', fontSize: 'var(--fs-xs)', outline: 'none' };
const primaryButtonStyle = { height: 40, border: 'none', borderRadius: 'var(--radius-sm)', background: 'var(--text-primary)', color: 'var(--bg-surface)', padding: '0 14px', fontSize: 11, fontWeight: 800, cursor: 'pointer' };
const secondaryButtonStyle = { ...primaryButtonStyle, background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' };
const errorStyle = { padding: 10, borderRadius: 'var(--radius-xs)', color: 'var(--status-error)', background: 'rgba(239,68,68,0.08)', fontSize: 11, fontWeight: 700 };
const tableStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' };
const rowStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 'var(--sp-3)', paddingTop: 'var(--sp-3)', borderTop: '1px solid var(--border-subtle)' };
const cellStyle = { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 };
const cellLabelStyle = { fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 800, textTransform: 'uppercase' };
const cellValueStyle = { fontSize: 11, color: 'var(--text-primary)', overflowWrap: 'anywhere', lineHeight: 1.35 };
const tinyButtonStyle = { border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)', color: 'var(--text-primary)', padding: '5px 8px', fontSize: 10, fontWeight: 800, cursor: 'pointer' };
const dangerButtonStyle = { ...tinyButtonStyle, color: 'var(--status-error)' };
const actionGroupStyle = { display: 'flex', flexWrap: 'wrap', gap: 6 };

const innerTabBarStyle = {
  display: 'flex',
  gap: 'var(--sp-2)',
  background: 'var(--bg-surface-elevated)',
  padding: 4,
  borderRadius: 'var(--radius-xs)',
  alignSelf: 'flex-start'
};

const innerTabButtonStyle = {
  padding: '6px 12px',
  borderRadius: 'var(--radius-xs)',
  fontSize: 11,
  color: 'var(--text-secondary)',
  cursor: 'pointer',
  outline: 'none',
  transition: 'all var(--tr-fast)'
};

const formStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--sp-3)'
};

const labelStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  fontSize: 11,
  fontWeight: 700,
  color: 'var(--text-secondary)'
};

const textareaStyle = {
  ...inputStyle,
  height: 120,
  padding: '8px 12px',
  resize: 'vertical',
  fontFamily: 'inherit',
  lineHeight: 1.45
};

const statusStyle = {
  padding: '8px 12px',
  fontSize: 11,
  borderRadius: 'var(--radius-xs)',
  lineHeight: 1.4,
  textAlign: 'left',
  fontWeight: 700
};

const signOutButtonStyle = {
  ...primaryButtonStyle,
  background: 'var(--accent-primary-alpha)',
  color: 'var(--accent-primary)'
};

const selectStyle = { ...inputStyle, appearance: 'auto' };
const dialogBackdropStyle = { position: 'fixed', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--sp-4)', background: 'color-mix(in srgb, var(--bg-app) 82%, transparent)' };
const dialogStyle = { width: 'min(100%, 420px)', background: 'var(--bg-surface)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' };
const dialogActionsStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--sp-2)', marginTop: 'var(--sp-2)' };
const eyebrowStyle = { fontSize: 10, fontWeight: 800, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0 };
