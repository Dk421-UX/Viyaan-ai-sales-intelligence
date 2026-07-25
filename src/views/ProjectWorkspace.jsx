import React, { useEffect, useMemo, useState } from 'react';
import { API_BASE_URL, authHeaders } from '../lib/api';

/* ─── Constants ─────────────────────────────────────────────────────────────── */

const PROJECT_STATUSES = ['Upcoming', 'Ongoing', 'Completed', 'Coming Soon', 'Archived'];
const PROJECT_TYPES = ['Plotted Development', 'Apartments', 'Villas', 'Commercial'];
const INVENTORY_STATUSES = ['Available', 'Blocked', 'Booked', 'Sold', 'Reserved'];
const SORTS = ['Name', 'City', 'Status', 'Availability'];
const TABS = ['Overview', 'Inventory', 'Amenities', 'Documents', 'Sales Playbook'];
const ASSET_TYPES = [
  'Brochure',
  'Layout Plan',
  'Floor Plan',
  'Price Sheet',
  'Inventory Sheet',
  'Image',
  'Video'
];
const AMENITY_LIBRARY = [
  'Clubhouse',
  'Security',
  'CCTV',
  'Power Backup',
  "Children's Park",
  'Solar Lights',
  'EV Charging',
  'Black Top Roads',
  'Metro Water',
  'Underground EB',
  'Boundary Wall',
  'Swimming Pool',
  'Gym',
  'Walking Track',
  'Community Hall',
  'Avenue Trees',
  'Drainage',
  'Rainwater Harvesting',
  'Landscaped Gardens',
  'Jogging Track'
];
const BANNED_PROJECT_PATTERN = /(verification|duplicate|test|demo|placeholder|synthetic|e2e)/i;
const EMPTY_INVENTORY = {
  inventoryId: '',
  plotNumber: '',
  flatNumber: '',
  villaNumber: '',
  tower: '',
  block: '',
  phase: '',
  area: '',
  facing: '',
  price: '',
  offerPrice: '',
  status: 'Available'
};

/* ─── Helpers ───────────────────────────────────────────────────────────────── */

function slug(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function isPlainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function formatDisplayValue(value, fallback = '—') {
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

function projectIdFor(data, project) {
  return data.projectId || `NOVA-${slug(data.name || project?.name || 'PROJECT')}`;
}

function emptyWorkspace(project = {}) {
  const name = project.name || '';
  return {
    projectId: `NOVA-${slug(name || 'PROJECT')}`,
    name,
    logoUrl: '/nova_logo.png',
    bannerImage: '',
    description: '',
    status: 'Ongoing',
    projectType: 'Plotted Development',
    city: '',
    area: project.location || '',
    address: project.location || '',
    googleMaps: '',
    startingPrice: '',
    priceRange: '',
    availableConfigurations: '',
    currentOffers: '',
    projectUSP: '',
    salesNotes: '',
    amenities: [],
    salesPlaybook: '',
    plots: [],
    apartments: [],
    villas: [],
    commercial: [],
    units: [],
    assets: [],
    pricing: { basePrice: '', offerPrice: '' },
    documentIntelligence: { autoExtract: true, permanentStructuredStorage: true, lastProcessed: '' }
  };
}

function normalizeData(project) {
  const raw = isPlainObject(project?.structured_data) ? project.structured_data : {};
  const base = emptyWorkspace(project);
  const pricing = isPlainObject(raw.pricing)
    ? { ...base.pricing, ...raw.pricing }
    : { ...base.pricing, basePrice: raw.pricing || '' };
  return {
    ...base,
    ...raw,
    name: raw.name || project?.name || '',
    area: raw.area || raw.location || project?.location || '',
    city: raw.city || inferCity(project?.location || raw.location),
    logoUrl: raw.logoUrl || '/nova_logo.png',
    projectId: raw.projectId || projectIdFor(raw, project),
    projectType: raw.projectType || base.projectType,
    pricing,
    documentIntelligence: { ...base.documentIntelligence, ...(raw.documentIntelligence || {}) }
  };
}

function inferCity(location = '') {
  if (/coimbatore/i.test(location)) return 'Coimbatore';
  if (/tiruvallur/i.test(location)) return 'Tiruvallur';
  if (/red hills|chennai|mogappair|adyar|arumbakkam|manapakkam|anna nagar|urapakkam/i.test(location)) return 'Chennai';
  return '';
}

function inventoryArrays(data) {
  return [
    ...asArray(data?.plots).map((item) => ({ ...(isPlainObject(item) ? item : {}), inventoryType: 'Plot', number: item?.plotNumber || item?.number || item?.inventoryId })),
    ...asArray(data?.apartments).map((item) => ({ ...(isPlainObject(item) ? item : {}), inventoryType: 'Apartment', number: item?.flatNumber || item?.number || item?.inventoryId })),
    ...asArray(data?.villas).map((item) => ({ ...(isPlainObject(item) ? item : {}), inventoryType: 'Villa', number: item?.villaNumber || item?.number || item?.inventoryId })),
    ...asArray(data?.commercial).map((item) => ({ ...(isPlainObject(item) ? item : {}), inventoryType: 'Commercial', number: item?.unitNumber || item?.number || item?.inventoryId })),
    ...asArray(data?.units).map((item) => ({ ...(isPlainObject(item) ? item : {}), inventoryType: item?.inventoryType || 'Unit', number: item?.unitNumber || item?.number || item?.inventoryId }))
  ].filter((item) => item.number || item.inventoryId);
}

function inventoryKey(item) {
  return `${item.inventoryType || 'Unit'}:${item.inventoryId || item.number || item.plotNumber || item.flatNumber || item.villaNumber || item.unitNumber || ''}`;
}

function availableCount(data) {
  return inventoryArrays(data).filter((item) => String(item.status || 'Available').toLowerCase() === 'available').length;
}

function scoreAlternative(sold, candidate) {
  let score = 0;
  if (sold.inventoryType === candidate.inventoryType) score += 10;
  if (sold.phase && sold.phase === candidate.phase) score += 30;
  if (sold.block && sold.block === candidate.block) score += 20;
  if (sold.facing && sold.facing === candidate.facing) score += 18;
  const soldArea = Number(sold.area || sold.sizeSqFt || sold.superBuiltUpAreaSqFt || 0);
  const candidateArea = Number(candidate.area || candidate.sizeSqFt || candidate.superBuiltUpAreaSqFt || 0);
  if (soldArea && candidateArea) score += Math.max(0, 20 - Math.abs(soldArea - candidateArea) / 50);
  return score;
}

async function readApi(path, options = {}) {
  const headers = { ...authHeaders() };
  if (options.body instanceof FormData) delete headers['Content-Type'];
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) }
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json.data;
}

/* ─── Main Component ────────────────────────────────────────────────────────── */

export default function ProjectWorkspace({ projects = [], onReload }) {
  const realProjects = useMemo(
    () => projects.filter((project) => !BANNED_PROJECT_PATTERN.test(`${project.name} ${project.description || ''}`)),
    [projects]
  );
  const [selectedId, setSelectedId] = useState(realProjects?.[0]?.id || '');
  const [activeTab, setActiveTab] = useState('Overview');
  const [status, setStatus] = useState('');
  const [draft, setDraft] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [cityFilter, setCityFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [sortBy, setSortBy] = useState('Name');
  const [assetType, setAssetType] = useState('Brochure');
  const [uploading, setUploading] = useState(false);
  const [inventoryDraft, setInventoryDraft] = useState(EMPTY_INVENTORY);
  const [selectedInventoryKey, setSelectedInventoryKey] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newProject, setNewProject] = useState({ name: '', city: '', area: '', projectType: 'Plotted Development', status: 'Upcoming' });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedProject = useMemo(
    () => realProjects.find((project) => project.id === selectedId) || realProjects[0] || null,
    [realProjects, selectedId]
  );

  const projectRows = useMemo(() => realProjects.map((project) => ({ project, data: normalizeData(project) })), [realProjects]);
  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = projectRows.filter(({ project, data }) => {
      const matchesQuery = !q || [project.name, data.city, data.area, data.status, data.projectType].some((value) => String(value || '').toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'All' || data.status === statusFilter;
      const matchesCity = cityFilter === 'All' || data.city === cityFilter;
      const matchesType = typeFilter === 'All' || data.projectType === typeFilter;
      return matchesQuery && matchesStatus && matchesCity && matchesType;
    });
    return rows.sort((a, b) => {
      if (sortBy === 'City') return String(a.data.city).localeCompare(String(b.data.city));
      if (sortBy === 'Status') return String(a.data.status).localeCompare(String(b.data.status));
      if (sortBy === 'Availability') return availableCount(b.data) - availableCount(a.data);
      return String(a.data.name).localeCompare(String(b.data.name));
    });
  }, [projectRows, query, statusFilter, cityFilter, typeFilter, sortBy]);

  const cityOptions = useMemo(() => ['All', ...Array.from(new Set(projectRows.map(({ data }) => data.city).filter(Boolean))).sort()], [projectRows]);
  const typeOptions = useMemo(() => ['All', ...Array.from(new Set(projectRows.map(({ data }) => data.projectType).filter(Boolean))).sort()], [projectRows]);
  const inventory = useMemo(() => inventoryArrays(draft || {}), [draft]);
  const selectedInventory = useMemo(
    () => inventory.find((item) => inventoryKey(item) === selectedInventoryKey) || null,
    [inventory, selectedInventoryKey]
  );
  const smartRecommendations = useMemo(() => {
    if (!selectedInventory || !String(selectedInventory.status || '').toLowerCase().match(/sold|booked|reserved|blocked/)) return [];
    return inventory
      .filter((item) => !String(item.status || '').toLowerCase().match(/sold|booked|reserved|blocked/))
      .map((item) => ({ item, score: scoreAlternative(selectedInventory, item) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((entry) => entry.item);
  }, [inventory, selectedInventory]);

  useEffect(() => {
    if (!selectedId && realProjects?.[0]?.id) setSelectedId(realProjects[0].id);
  }, [realProjects, selectedId]);

  useEffect(() => {
    if (!selectedProject) {
      setDraft(null);
      return;
    }
    setDraft(normalizeData(selectedProject));
    setSelectedInventoryKey('');
    setStatus('');
    setConfirmDelete(false);
  }, [selectedProject]);

  function updateDraft(path, value) {
    setDraft((prev) => {
      const next = { ...(prev || {}) };
      if (Array.isArray(path)) {
        let cursor = next;
        path.slice(0, -1).forEach((key) => {
          cursor[key] = { ...(cursor[key] || {}) };
          cursor = cursor[key];
        });
        cursor[path[path.length - 1]] = value;
      } else {
        next[path] = value;
      }
      return next;
    });
  }

  async function saveProject(nextDraft = draft) {
    if (!selectedProject || !nextDraft) return;
    setStatus('Saving project workspace...');
    await readApi(`/projects/${selectedProject.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: nextDraft.name || selectedProject.name,
        location: nextDraft.area || nextDraft.city || undefined,
        status: selectedProject.status || 'active',
        description: nextDraft.description || undefined,
        structuredData: nextDraft,
        metadata: { projectId: nextDraft.projectId, source: 'nova_project_workspace' }
      })
    });
    setStatus('Project workspace saved.');
    await onReload();
  }

  async function createProject(event) {
    event.preventDefault();
    if (!newProject.name.trim()) return;
    setStatus('Creating project workspace...');
    const created = await readApi('/projects', {
      method: 'POST',
      body: JSON.stringify({
        name: newProject.name.trim(),
        location: [newProject.area, newProject.city].filter(Boolean).join(', ') || undefined,
        status: 'active',
        description: ''
      })
    });
    const createdDraft = {
      ...emptyWorkspace(created),
      projectId: `NOVA-${slug(newProject.name)}`,
      name: newProject.name.trim(),
      city: newProject.city.trim(),
      area: newProject.area.trim(),
      projectType: newProject.projectType,
      status: newProject.status
    };
    await readApi(`/projects/${created.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ structuredData: createdDraft, metadata: { projectId: createdDraft.projectId, source: 'admin_created_project_workspace' } })
    });
    setNewProject({ name: '', city: '', area: '', projectType: 'Plotted Development', status: 'Upcoming' });
    setSelectedId(created.id);
    setShowCreateForm(false);
    setStatus('Project workspace created.');
    await onReload();
  }

  async function archiveProject() {
    if (!selectedProject) return;
    setStatus('Archiving project...');
    try {
      await readApi(`/projects/${selectedProject.id}/archive`, { method: 'PATCH' });
      setStatus('Project archived.');
      await onReload();
    } catch (err) {
      // Fallback: use regular update if endpoint doesn't exist yet
      await readApi(`/projects/${selectedProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'archived' })
      });
      setStatus('Project archived.');
      await onReload();
    }
  }

  async function activateProject() {
    if (!selectedProject) return;
    setStatus('Activating project...');
    try {
      await readApi(`/projects/${selectedProject.id}/activate`, { method: 'PATCH' });
      setStatus('Project activated.');
      await onReload();
    } catch (err) {
      await readApi(`/projects/${selectedProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'active' })
      });
      setStatus('Project activated.');
      await onReload();
    }
  }

  async function deleteProject() {
    if (!selectedProject) return;
    setStatus('Deleting project...');
    try {
      await readApi(`/projects/${selectedProject.id}`, { method: 'DELETE' });
    } catch {
      // Fallback: soft delete via update
      await readApi(`/projects/${selectedProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'archived' })
      });
    }
    setConfirmDelete(false);
    setSelectedId('');
    setStatus('Project deleted.');
    await onReload();
  }

  function upsertInventory(event) {
    event.preventDefault();
    const number = (inventoryDraft.plotNumber || inventoryDraft.flatNumber || inventoryDraft.villaNumber || inventoryDraft.inventoryId).trim();
    if (!number) return;
    const projectType = draft?.projectType || 'Plotted Development';
    let collectionKey = 'plots';
    const item = { ...inventoryDraft, number, status: inventoryDraft.status || 'Available' };
    if (!item.inventoryId) item.inventoryId = `${projectIdFor(draft)}-${slug(number)}`;
    if (projectType === 'Apartments') {
      collectionKey = 'apartments';
      item.flatNumber = item.flatNumber || number;
    } else if (projectType === 'Villas') {
      collectionKey = 'villas';
      item.villaNumber = item.villaNumber || number;
    } else if (projectType === 'Commercial') {
      collectionKey = 'commercial';
      item.unitNumber = item.unitNumber || number;
    } else {
      item.plotNumber = item.plotNumber || number;
    }
    const nextItems = [...(draft?.[collectionKey] || [])];
    const existingIndex = nextItems.findIndex((entry) => {
      const entryId = entry.inventoryId || entry.plotNumber || entry.flatNumber || entry.villaNumber || entry.unitNumber || entry.number;
      const itemId = item.inventoryId || item.plotNumber || item.flatNumber || item.villaNumber || item.unitNumber || item.number;
      return entryId === itemId;
    });
    if (existingIndex >= 0) nextItems[existingIndex] = item;
    else nextItems.push(item);
    updateDraft(collectionKey, nextItems);
    setSelectedInventoryKey(inventoryKey(item));
    setInventoryDraft(EMPTY_INVENTORY);
  }

  async function uploadAsset(file) {
    if (!selectedProject || !file) return;
    setUploading(true);
    setStatus('Reading, extracting, and storing structured project intelligence...');
    const formData = new FormData();
    formData.append('document', file);
    formData.append('documentType', assetType);
    try {
      await readApi(`/projects/${selectedProject.id}/documents`, {
        method: 'POST',
        body: formData
      });
      setStatus('Document intelligence saved into the project workspace.');
      await onReload();
    } finally {
      setUploading(false);
    }
  }

  const isArchived = selectedProject?.status === 'archived' || draft?.status === 'Archived';

  /* ─── Empty state ─────────────────────────────────────────────────────────── */

  if (!draft) {
    return (
      <section className="content-card" style={panelStyle}>
        <h2 style={titleStyle}>Nova Lifespace — Project Database</h2>
        <p style={bodyStyle}>No live projects found. Create the first official project workspace below.</p>
        <ProjectCreateForm value={newProject} setValue={setNewProject} onSubmit={createProject} />
      </section>
    );
  }

  /* ─── Main Render ─────────────────────────────────────────────────────────── */

  return (
    <div style={workspaceStyle}>
      <section className="content-card" style={shellStyle}>
        {/* Header */}
        <div style={headerStyle}>
          <div>
            <h2 style={titleStyle}>Nova Lifespace — Project Database</h2>
            <p style={bodyStyle}>Single source of truth for projects, inventory, pricing, documents, and sales intelligence.</p>
          </div>
          <div style={actionBarStyle}>
            <button type="button" onClick={() => setShowCreateForm(!showCreateForm)} style={secondaryButtonStyle}>
              {showCreateForm ? 'Cancel' : '+ Create Project'}
            </button>
            <button type="button" onClick={() => saveProject()} style={primaryButtonStyle}>Save Workspace</button>
          </div>
        </div>

        {/* Create Project Form */}
        {showCreateForm && (
          <ProjectCreateForm value={newProject} setValue={setNewProject} onSubmit={createProject} compact />
        )}

        <div style={layoutStyle}>
          {/* ── Left Panel: Search + Project List ──────────────────────────────── */}
          <aside style={leftPanelStyle}>
            <div style={filterPanelStyle}>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects..." style={inputStyle} />
              <SelectField label="Status" value={statusFilter} values={['All', ...PROJECT_STATUSES]} onChange={setStatusFilter} compact />
              <SelectField label="City" value={cityFilter} values={cityOptions} onChange={setCityFilter} compact />
              <SelectField label="Type" value={typeFilter} values={typeOptions} onChange={setTypeFilter} compact />
              <SelectField label="Sort" value={sortBy} values={SORTS} onChange={setSortBy} compact />
            </div>

            <div style={projectListStyle}>
              {filteredProjects.map(({ project, data }) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  data={data}
                  selected={project.id === selectedProject?.id}
                  onSelect={() => setSelectedId(project.id)}
                />
              ))}
              {filteredProjects.length === 0 && <p style={emptyStyle}>No projects match your filters.</p>}
            </div>
          </aside>

          {/* ── Right Panel: Project Detail ─────────────────────────────────────── */}
          <main style={detailStyle}>
            {/* Hero */}
            <ProjectHero data={draft} project={selectedProject} inventory={inventory} />

            {/* Lifecycle Controls */}
            <div style={lifecycleBarStyle}>
              <div style={lifecycleInfoStyle}>
                <StatusBadge status={draft.status} />
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                  {draft.projectType} · {draft.city || 'City not set'}
                </span>
              </div>
              <div style={actionBarStyle}>
                {isArchived ? (
                  <button type="button" onClick={activateProject} style={activateButtonStyle}>Activate</button>
                ) : (
                  <button type="button" onClick={archiveProject} style={archiveButtonStyle}>Archive</button>
                )}
                {confirmDelete ? (
                  <div style={confirmDeleteStyle}>
                    <span style={{ fontSize: 10, color: 'var(--status-error)', fontWeight: 900 }}>Confirm permanent delete?</span>
                    <button type="button" onClick={deleteProject} style={deleteConfirmButtonStyle}>Yes, Delete</button>
                    <button type="button" onClick={() => setConfirmDelete(false)} style={secondaryButtonStyle}>Cancel</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmDelete(true)} style={deleteButtonStyle}>Delete</button>
                )}
              </div>
            </div>

            {/* Document Intelligence Bar */}
            <div style={intelligenceBarStyle}>
              <SelectField label="Upload Type" value={assetType} values={ASSET_TYPES} onChange={setAssetType} compact />
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.md,.csv,.json,.jpg,.jpeg,.png,.webp,.mp4,.mov,.xlsx,.xls"
                onChange={(event) => uploadAsset(event.target.files?.[0]).catch((err) => setStatus(err.message))}
                disabled={uploading}
                style={fileInputStyle}
              />
              <div style={miniInfoStyle}>
                <strong>Document Intelligence</strong>
                <span>Uploads are auto-parsed. Project info, inventory, pricing, and AI context are updated instantly.</span>
              </div>
            </div>

            {/* Tab Bar */}
            <div style={tabBarStyle}>
              {TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  style={{
                    ...tabStyle,
                    background: activeTab === tab ? 'var(--text-primary)' : 'var(--bg-surface-elevated)',
                    color: activeTab === tab ? 'var(--bg-surface)' : 'var(--text-primary)'
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Status bar */}
            {status && <div style={statusBarStyle}>{status}</div>}

            {/* ──── TAB: Overview ────────────────────────────────────────────────── */}
            {activeTab === 'Overview' && (
              <SectionGrid>
                <Field label="Project ID" value={draft.projectId} onChange={(value) => updateDraft('projectId', value)} />
                <Field label="Project Name" value={draft.name} onChange={(value) => updateDraft('name', value)} />
                <Field label="Logo URL" value={draft.logoUrl} onChange={(value) => updateDraft('logoUrl', value)} />
                <Field label="Banner Image URL" value={draft.bannerImage} onChange={(value) => updateDraft('bannerImage', value)} />
                <SelectField label="Status" value={draft.status} values={PROJECT_STATUSES} onChange={(value) => updateDraft('status', value)} />
                <SelectField label="Type" value={draft.projectType} values={PROJECT_TYPES} onChange={(value) => updateDraft('projectType', value)} />
                <Field label="City" value={draft.city} onChange={(value) => updateDraft('city', value)} />
                <Field label="Area" value={draft.area} onChange={(value) => updateDraft('area', value)} />
                <Field label="Address" value={draft.address} onChange={(value) => updateDraft('address', value)} />
                <Field label="Google Maps Link" value={draft.googleMaps} onChange={(value) => updateDraft('googleMaps', value)} />
                <TextArea label="Short Description" value={draft.description} onChange={(value) => updateDraft('description', value)} wide />

                <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border-subtle)', paddingTop: 12, marginTop: 4 }}>
                  <h3 style={sectionTitleStyle}>Sales Information</h3>
                </div>
                <Field label="Starting Price" value={draft.startingPrice || draft.pricing?.basePrice} onChange={(value) => { updateDraft('startingPrice', value); updateDraft(['pricing', 'basePrice'], value); }} />
                <Field label="Price Range" value={draft.priceRange} onChange={(value) => updateDraft('priceRange', value)} />
                <Field label="Available Configurations" value={draft.availableConfigurations} onChange={(value) => updateDraft('availableConfigurations', value)} />
                <TextArea label="Current Offers" value={draft.currentOffers} onChange={(value) => updateDraft('currentOffers', value)} />
                <TextArea label="Project USP" value={draft.projectUSP || draft.usp} onChange={(value) => { updateDraft('projectUSP', value); updateDraft('usp', value); }} />
                <TextArea label="Sales Notes" value={draft.salesNotes} onChange={(value) => updateDraft('salesNotes', value)} wide />
              </SectionGrid>
            )}

            {/* ──── TAB: Inventory ───────────────────────────────────────────────── */}
            {activeTab === 'Inventory' && (
              <div style={sectionStackStyle}>
                <form onSubmit={upsertInventory} style={inventoryFormStyle}>
                  <Field label="Inventory ID" value={inventoryDraft.inventoryId} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, inventoryId: value }))} />
                  <Field label={draft.projectType === 'Apartments' ? 'Flat Number' : draft.projectType === 'Villas' ? 'Villa Number' : draft.projectType === 'Commercial' ? 'Unit Number' : 'Plot Number'} value={inventoryDraft.plotNumber || inventoryDraft.flatNumber || inventoryDraft.villaNumber} onChange={(value) => {
                    if (draft.projectType === 'Apartments') setInventoryDraft((prev) => ({ ...prev, flatNumber: value }));
                    else if (draft.projectType === 'Villas') setInventoryDraft((prev) => ({ ...prev, villaNumber: value }));
                    else setInventoryDraft((prev) => ({ ...prev, plotNumber: value }));
                  }} />
                  <Field label="Tower" value={inventoryDraft.tower} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, tower: value }))} />
                  <Field label="Block" value={inventoryDraft.block} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, block: value }))} />
                  <Field label="Phase" value={inventoryDraft.phase} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, phase: value }))} />
                  <Field label="Area (sq.ft)" value={inventoryDraft.area} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, area: value }))} />
                  <Field label="Facing" value={inventoryDraft.facing} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, facing: value }))} />
                  <Field label="Price" value={inventoryDraft.price} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, price: value }))} />
                  <Field label="Offer Price" value={inventoryDraft.offerPrice} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, offerPrice: value }))} />
                  <SelectField label="Availability" value={inventoryDraft.status} values={INVENTORY_STATUSES} onChange={(value) => setInventoryDraft((prev) => ({ ...prev, status: value }))} compact />
                  <button type="submit" style={primaryButtonStyle}>Add / Update</button>
                </form>
                <InventoryTable items={inventory} selectedKey={selectedInventoryKey} onSelect={setSelectedInventoryKey} />
                {smartRecommendations.length > 0 && <RecommendationPanel items={smartRecommendations} />}
              </div>
            )}

            {/* ──── TAB: Amenities ──────────────────────────────────────────────── */}
            {activeTab === 'Amenities' && (
              <div style={sectionStackStyle}>
                <h3 style={sectionTitleStyle}>Amenity Checklist</h3>
                <div style={amenityGridStyle}>
                  {AMENITY_LIBRARY.map((amenity) => {
                    const selected = (draft.amenities || []).includes(amenity);
                    return (
                      <button key={amenity} type="button" onClick={() => {
                        const next = selected ? draft.amenities.filter((item) => item !== amenity) : [...(draft.amenities || []), amenity];
                        updateDraft('amenities', next);
                      }} style={{ ...chipButtonStyle, borderColor: selected ? 'var(--accent-primary)' : 'var(--border-subtle)', background: selected ? 'var(--accent-primary-alpha)' : 'var(--bg-surface)', color: selected ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                        {selected ? '✓ ' : ''}{amenity}
                      </button>
                    );
                  })}
                </div>
                <h3 style={{ ...sectionTitleStyle, marginTop: 12 }}>Custom Amenities</h3>
                <TextArea
                  label="Add custom amenities (one per line)"
                  value={(draft.amenities || []).filter((a) => !AMENITY_LIBRARY.includes(a)).join('\n')}
                  onChange={(value) => {
                    const librarySelected = (draft.amenities || []).filter((a) => AMENITY_LIBRARY.includes(a));
                    const custom = value.split('\n').map((s) => s.trim()).filter(Boolean);
                    updateDraft('amenities', [...librarySelected, ...custom]);
                  }}
                  wide
                />
              </div>
            )}

            {/* ──── TAB: Documents ──────────────────────────────────────────────── */}
            {activeTab === 'Documents' && (
              <div style={sectionStackStyle}>
                <h3 style={sectionTitleStyle}>Uploaded Documents</h3>
                <AssetList items={draft.assets || []} />
              </div>
            )}

            {/* ──── TAB: Sales Playbook ─────────────────────────────────────────── */}
            {activeTab === 'Sales Playbook' && (
              <div style={sectionStackStyle}>
                <div style={playbookHeaderStyle}>
                  <div>
                    <h3 style={sectionTitleStyle}>Sales Playbook</h3>
                    <p style={{ ...bodyStyle, marginTop: 4 }}>
                      Enter all business knowledge for this project. The AI uses this during customer interactions, follow-ups, and recommendations.
                    </p>
                  </div>
                </div>
                <div style={playbookHintStyle}>
                  <strong>Suggested sections:</strong>
                  <span>Project Highlights • Investment Benefits • Nearby Schools • Nearby Hospitals • Nearby IT Parks • Metro Connectivity • Common Customer Questions • Competitor Comparison • Loan Information • Target Customers • Construction Updates • Festival Offers • Sales Tips</span>
                </div>
                <textarea
                  value={draft.salesPlaybook || ''}
                  onChange={(event) => updateDraft('salesPlaybook', event.target.value)}
                  placeholder={'## Project Highlights\n- DTCP approved plots\n- Gated community\n\n## Investment Benefits\n- 20% appreciation in 2 years\n\n## Nearby Schools\n- DAV School — 2 km\n- Kendriya Vidyalaya — 4 km\n\n## Nearby Hospitals\n- Apollo Hospital — 5 km\n\n## Common Customer Questions\nQ: Is home loan available?\nA: Yes, approved by SBI, HDFC, ICICI\n\n## Competitor Comparison\n- Alliance vs Nova: Better amenities at lower price\n\n## Sales Tips\n- Focus on location advantage\n- Mention upcoming metro station'}
                  style={playbookTextareaStyle}
                />
              </div>
            )}
          </main>
        </div>
      </section>
    </div>
  );
}

/* ─── Sub-components ────────────────────────────────────────────────────────── */

function ProjectCreateForm({ value, setValue, onSubmit, compact }) {
  return (
    <form onSubmit={onSubmit} style={compact ? compactCreateStyle : createStyle}>
      <Field label="Project Name" value={value.name} onChange={(next) => setValue((prev) => ({ ...prev, name: next }))} />
      <Field label="City" value={value.city} onChange={(next) => setValue((prev) => ({ ...prev, city: next }))} />
      <Field label="Area / Location" value={value.area} onChange={(next) => setValue((prev) => ({ ...prev, area: next }))} />
      <SelectField label="Type" value={value.projectType} values={PROJECT_TYPES} onChange={(next) => setValue((prev) => ({ ...prev, projectType: next }))} compact />
      <SelectField label="Status" value={value.status} values={PROJECT_STATUSES} onChange={(next) => setValue((prev) => ({ ...prev, status: next }))} compact />
      <button type="submit" style={primaryButtonStyle}>Create Project</button>
    </form>
  );
}

function ProjectCard({ project, data, selected, onSelect }) {
  const available = availableCount(data);
  const total = inventoryArrays(data).length || Number(data.numberOfUnits || 0);
  return (
    <button type="button" onClick={onSelect} style={{ ...projectButtonStyle, borderColor: selected ? 'var(--accent-primary)' : 'var(--border-subtle)', background: selected ? 'var(--accent-primary-alpha)' : 'var(--bg-surface)' }}>
      <div style={projectCardTopStyle}>
        <img src={data.logoUrl || '/nova_logo.png'} alt="" style={logoStyle} />
        <div style={{ minWidth: 0 }}>
          <strong style={projectNameStyle}>{formatDisplayValue(data.name || project.name, 'Project')}</strong>
          <span style={projectMetaStyle}>{formatDisplayValue(data.area, 'Area not set')}{data.city ? `, ${formatDisplayValue(data.city)}` : ''}</span>
        </div>
      </div>
      <div style={projectTagsStyle}>
        <StatusBadge status={data.status} small />
        <span style={tagStyle}>{formatDisplayValue(data.projectType, 'Plotted Development')}</span>
        {total > 0 && <span style={tagStyle}>{available}/{total} available</span>}
      </div>
    </button>
  );
}

function StatusBadge({ status, small }) {
  const colors = {
    'Ongoing': { bg: 'rgba(16, 185, 129, 0.1)', color: '#10B981' },
    'Upcoming': { bg: 'rgba(245, 158, 11, 0.1)', color: '#F59E0B' },
    'Coming Soon': { bg: 'rgba(139, 92, 246, 0.1)', color: '#8B5CF6' },
    'Completed': { bg: 'rgba(107, 114, 128, 0.1)', color: '#6B7280' },
    'Archived': { bg: 'rgba(107, 114, 128, 0.1)', color: '#6B7280' }
  };
  const c = colors[status] || colors['Ongoing'];
  return (
    <span style={{ fontSize: small ? 9 : 10, fontWeight: 900, padding: small ? '2px 6px' : '3px 8px', borderRadius: 5, background: c.bg, color: c.color }}>
      {status || 'Ongoing'}
    </span>
  );
}

function ProjectHero({ data, project, inventory }) {
  return (
    <section style={heroStyle}>
      <div style={heroIdentityStyle}>
        <img src={data.logoUrl || '/nova_logo.png'} alt="" style={heroLogoStyle} />
        <div>
          <span style={eyebrowStyle}>{formatDisplayValue(projectIdFor(data, project))}</span>
          <h3 style={heroTitleStyle}>{formatDisplayValue(data.name || project?.name, 'Project')}</h3>
          <p style={bodyStyle}>{formatDisplayValue(data.area, 'Area not set')}{data.city ? `, ${formatDisplayValue(data.city)}` : ''}</p>
        </div>
      </div>
      <div style={heroMetricsStyle}>
        <Metric label="Status" value={data.status} compact />
        <Metric label="Type" value={data.projectType} compact />
        <Metric label="Inventory" value={inventory.length} compact />
        <Metric label="Available" value={availableCount(data)} compact />
      </div>
    </section>
  );
}

function InventoryTable({ items, selectedKey, onSelect }) {
  if (!items.length) return <p style={emptyStyle}>No inventory saved for this project yet. Use the form above or upload an Inventory Sheet.</p>;
  return (
    <div style={tableStyle}>
      <div style={{ ...inventoryRowStyle, ...tableHeadStyle }}>
        <span>Inventory ID</span><span>Unit</span><span>Tower / Block / Phase</span><span>Facing</span><span>Area</span><span>Availability</span><span>Price</span><span>Offer Price</span>
      </div>
      {items.map((item) => (
        <button
          key={inventoryKey(item)}
          type="button"
          onClick={() => onSelect(inventoryKey(item))}
          style={{ ...inventoryRowStyle, borderColor: selectedKey === inventoryKey(item) ? 'var(--accent-primary)' : 'var(--border-subtle)', background: selectedKey === inventoryKey(item) ? 'var(--accent-primary-alpha)' : 'var(--bg-surface)' }}
        >
          <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{formatDisplayValue(item.inventoryId || inventoryKey(item))}</span>
          <strong>{formatDisplayValue(item.inventoryType, 'Unit')} {formatDisplayValue(item.number)}</strong>
          <span>{[item.tower, item.block, item.phase].filter(Boolean).join(' / ') || '—'}</span>
          <span>{formatDisplayValue(item.facing)}</span>
          <span>{formatDisplayValue(item.area || item.sizeSqFt || item.superBuiltUpAreaSqFt)}</span>
          <span><StatusBadge status={item.status || 'Available'} small /></span>
          <span>{formatDisplayValue(item.price)}</span>
          <span>{formatDisplayValue(item.offerPrice)}</span>
        </button>
      ))}
    </div>
  );
}

function RecommendationPanel({ items }) {
  return (
    <section style={recommendationStyle}>
      <h3 style={sectionTitleStyle}>💡 Smart Inventory Recommendations</h3>
      <p style={{ ...bodyStyle, marginBottom: 6 }}>Similar available inventory when the selected unit is sold/booked:</p>
      {items.map((item) => (
        <div key={inventoryKey(item)} style={recommendationRowStyle}>
          <strong>{formatDisplayValue(item.inventoryType, 'Unit')} {formatDisplayValue(item.number)}</strong>
          <span>{formatDisplayValue(item.facing, 'Same project')}</span>
          <span>{formatDisplayValue(item.area || item.sizeSqFt)}</span>
          <span>{formatDisplayValue(item.offerPrice || item.price)}</span>
        </div>
      ))}
    </section>
  );
}

function AssetList({ items = [] }) {
  if (!items.length) return <p style={emptyStyle}>No documents uploaded yet. Upload brochures, layout plans, floor plans, price sheets, or inventory sheets above.</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {items.map((asset, index) => (
        <div key={`${asset.filename || asset.name || index}`} style={assetRowStyle}>
          <span style={assetTypeBadgeStyle}>{formatDisplayValue(asset.documentType || asset.type, 'Document')}</span>
          <span style={{ fontSize: 11, color: 'var(--text-primary)' }}>{formatDisplayValue(asset.filename || asset.name)}</span>
          <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{asset.processedAt ? new Date(asset.processedAt).toLocaleString() : ''}</span>
          {asset.extractedFields?.length > 0 && (
            <span style={{ fontSize: 9, color: 'var(--accent-secondary)' }}>Extracted: {asArray(asset.extractedFields).map((field) => formatDisplayValue(field, '')).filter(Boolean).join(', ')}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function SectionGrid({ children }) {
  return <div style={gridStyle}>{children}</div>;
}

function Field({ label, value, onChange }) {
  return (
    <label style={labelStyle}>
      {label}
      <input value={formatDisplayValue(value, '')} onChange={(event) => onChange(event.target.value)} style={inputStyle} />
    </label>
  );
}

function SelectField({ label, value, values, onChange, compact }) {
  return (
    <label style={compact ? compactLabelStyle : labelStyle}>
      {label}
      <select value={formatDisplayValue(value, values[0])} onChange={(event) => onChange(event.target.value)} style={inputStyle}>
        {values.map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
    </label>
  );
}

function TextArea({ label, value, onChange, wide }) {
  return (
    <label style={{ ...labelStyle, gridColumn: wide ? '1 / -1' : undefined }}>
      {label}
      <textarea
        value={formatDisplayValue(value, '')}
        onChange={(event) => onChange(event.target.value)}
        style={textareaStyle}
      />
    </label>
  );
}

function Metric({ label, value, compact }) {
  return (
    <div className={compact ? '' : 'content-card'} style={compact ? metricCompactStyle : metricStyle}>
      <span style={metricLabelStyle}>{label}</span>
      <strong style={metricValueStyle}>{formatDisplayValue(value, '0')}</strong>
    </div>
  );
}

/* ─── Styles ────────────────────────────────────────────────────────────────── */

const workspaceStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' };
const shellStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', padding: 16, background: 'var(--bg-surface)' };
const panelStyle = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', background: 'var(--bg-surface)' };
const headerStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' };
const actionBarStyle = { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' };
const titleStyle = { fontSize: 'var(--fs-lg)', fontWeight: 900, color: 'var(--text-primary)', margin: 0, letterSpacing: 0 };
const sectionTitleStyle = { fontSize: 11, fontWeight: 900, color: 'var(--text-primary)', margin: 0, textTransform: 'uppercase', letterSpacing: 0 };
const bodyStyle = { fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.45, margin: 0 };
const layoutStyle = { display: 'grid', gridTemplateColumns: '300px minmax(0, 1fr)', gap: 14, alignItems: 'start' };
const leftPanelStyle = { display: 'flex', flexDirection: 'column', gap: 10, position: 'sticky', top: 12 };
const filterPanelStyle = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, padding: 10, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)' };
const projectListStyle = { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 'calc(100vh - 300px)', overflowY: 'auto', paddingRight: 2 };
const projectButtonStyle = { textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 10, padding: 12, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', color: 'var(--text-primary)', cursor: 'pointer', transition: 'all 160ms ease' };
const projectCardTopStyle = { display: 'grid', gridTemplateColumns: '42px minmax(0, 1fr)', gap: 10, alignItems: 'center' };
const logoStyle = { width: 42, height: 42, objectFit: 'contain', borderRadius: 6, border: '1px solid var(--border-subtle)', background: '#fff' };
const projectNameStyle = { display: 'block', fontSize: 13, fontWeight: 900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const projectMetaStyle = { display: 'block', fontSize: 10, color: 'var(--text-secondary)', marginTop: 2 };
const projectTagsStyle = { display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' };
const tagStyle = { fontSize: 9, fontWeight: 800, color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 5, padding: '2px 6px', background: 'var(--bg-surface-elevated)' };
const detailStyle = { display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 };
const heroStyle = { display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) minmax(320px, .8fr)', gap: 12, padding: 14, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'linear-gradient(135deg, rgba(47,128,237,0.06), rgba(16,185,129,0.04))' };
const heroIdentityStyle = { display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 };
const heroLogoStyle = { width: 58, height: 58, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--border-subtle)', background: '#fff', flexShrink: 0 };
const eyebrowStyle = { display: 'block', fontSize: 9, fontWeight: 900, color: 'var(--text-tertiary)', textTransform: 'uppercase' };
const heroTitleStyle = { margin: '2px 0', fontSize: 20, fontWeight: 900, color: 'var(--text-primary)', letterSpacing: 0 };
const heroMetricsStyle = { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 };
const intelligenceBarStyle = { display: 'grid', gridTemplateColumns: '180px minmax(210px, 1fr) minmax(220px, .8fr)', gap: 10, alignItems: 'end', padding: 10, border: '1px solid rgba(59,130,246,0.22)', borderRadius: 'var(--radius-xs)', background: 'rgba(59,130,246,0.06)' };
const miniInfoStyle = { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.35 };
const tabBarStyle = { display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 };
const tabStyle = { border: 'none', borderRadius: 'var(--radius-xs)', padding: '8px 14px', fontSize: 11, fontWeight: 900, cursor: 'pointer', whiteSpace: 'nowrap', transition: 'background 160ms ease, color 160ms ease' };
const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 };
const createStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, alignItems: 'end' };
const compactCreateStyle = { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(120px, 1fr)) 110px', gap: 8, alignItems: 'end', padding: 10, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)' };
const sectionStackStyle = { display: 'flex', flexDirection: 'column', gap: 10 };
const labelStyle = { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 10, fontWeight: 900, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0 };
const compactLabelStyle = { ...labelStyle, fontSize: 9 };
const inputStyle = { minWidth: 0, width: '100%', height: 36, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', padding: '0 9px', fontSize: 11, outline: 'none', boxSizing: 'border-box' };
const textareaStyle = { ...inputStyle, height: 'auto', minHeight: 90, padding: 9, resize: 'vertical', lineHeight: 1.45 };
const fileInputStyle = { ...inputStyle, paddingTop: 8 };
const primaryButtonStyle = { height: 36, border: 'none', borderRadius: 'var(--radius-xs)', background: 'var(--text-primary)', color: 'var(--bg-surface)', padding: '0 14px', fontSize: 11, fontWeight: 900, cursor: 'pointer', whiteSpace: 'nowrap' };
const secondaryButtonStyle = { ...primaryButtonStyle, background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-strong)' };
const archiveButtonStyle = { ...secondaryButtonStyle, color: 'var(--status-warning)', borderColor: 'rgba(245, 158, 11, 0.3)' };
const activateButtonStyle = { ...secondaryButtonStyle, color: 'var(--status-success)', borderColor: 'rgba(16, 185, 129, 0.3)' };
const deleteButtonStyle = { ...secondaryButtonStyle, color: 'var(--status-error)', borderColor: 'rgba(239, 68, 68, 0.3)' };
const deleteConfirmButtonStyle = { ...primaryButtonStyle, background: 'var(--status-error)' };
const statusBarStyle = { padding: 9, borderRadius: 'var(--radius-xs)', background: 'rgba(16,185,129,0.08)', color: 'var(--status-success)', fontSize: 11, fontWeight: 900 };
const inventoryFormStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 9, alignItems: 'end', padding: 10, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)' };
const tableStyle = { display: 'flex', flexDirection: 'column', gap: 5, overflowX: 'auto' };
const inventoryRowStyle = { display: 'grid', gridTemplateColumns: '1.2fr .7fr 1fr .7fr .7fr .8fr .8fr .8fr', gap: 8, minWidth: 800, padding: 9, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface)', color: 'var(--text-primary)', textAlign: 'left', cursor: 'pointer', fontSize: 10, alignItems: 'center' };
const tableHeadStyle = { cursor: 'default', background: 'var(--bg-surface-elevated)', color: 'var(--text-tertiary)', fontWeight: 900, textTransform: 'uppercase' };
const recommendationStyle = { padding: 12, borderRadius: 'var(--radius-xs)', border: '1px solid rgba(59,130,246,0.24)', background: 'rgba(59,130,246,0.06)', display: 'flex', flexDirection: 'column', gap: 8 };
const recommendationRowStyle = { display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr', gap: 8, fontSize: 11 };
const amenityGridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 };
const chipButtonStyle = { height: 36, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', fontSize: 11, fontWeight: 800, cursor: 'pointer', transition: 'all 160ms ease', padding: '0 12px' };
const assetRowStyle = { display: 'grid', gridTemplateColumns: '120px minmax(0, 1fr) 150px auto', gap: 10, padding: 10, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', alignItems: 'center' };
const assetTypeBadgeStyle = { fontSize: 9, fontWeight: 900, color: 'var(--accent-primary)', background: 'var(--accent-primary-alpha)', padding: '3px 8px', borderRadius: 4, textTransform: 'uppercase' };
const metricStyle = { display: 'flex', flexDirection: 'column', gap: 5, background: 'var(--bg-surface-elevated)', padding: 12 };
const metricCompactStyle = { display: 'flex', flexDirection: 'column', gap: 4, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', padding: 9, minWidth: 0 };
const metricLabelStyle = { fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 900, textTransform: 'uppercase' };
const metricValueStyle = { fontSize: 15, color: 'var(--text-primary)', overflowWrap: 'anywhere', fontWeight: 900 };
const emptyStyle = { fontSize: 11, color: 'var(--text-tertiary)', margin: 0, padding: 10, border: '1px dashed var(--border-subtle)', borderRadius: 'var(--radius-xs)' };
const lifecycleBarStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'var(--bg-surface-elevated)', flexWrap: 'wrap' };
const lifecycleInfoStyle = { display: 'flex', gap: 10, alignItems: 'center' };
const confirmDeleteStyle = { display: 'flex', gap: 8, alignItems: 'center' };
const playbookHeaderStyle = { padding: 0 };
const playbookHintStyle = { display: 'flex', flexDirection: 'column', gap: 4, padding: 10, borderRadius: 'var(--radius-xs)', background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.18)', fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.45 };
const playbookTextareaStyle = { ...inputStyle, height: 'auto', minHeight: 520, padding: 14, resize: 'vertical', lineHeight: 1.6, fontSize: 12, fontFamily: 'var(--font-sans)' };
