import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from 'react';
import { API_BASE_URL, authHeaders } from '../lib/api';

const SalesContext = createContext();

function toLead(customer) {
  return {
    id: customer.id,
    name: customer.display_name,
    phone: customer.phone || '',
    email: customer.email || '',
    company: customer.source || '',
    interest: customer.metadata?.interest || '',
    status: customer.buying_stage || 'New',
    stage: customer.buying_stage || 'Initial Contact',
    budget: customer.metadata?.budget || '',
    notes: customer.metadata?.notes || '',
    created_at: customer.created_at,
    timeline: []
  };
}

export const SalesProvider = ({ children }) => {
  const [projects, setProjects] = useState([]);
  const [units, setUnits] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastError, setLastError] = useState('');
  // Lock to prevent concurrent duplicate syncs (e.g. mount + viyaan:login firing together)
  const syncInProgress = useRef(false);

  const syncWorkspaceData = useCallback(async () => {
    const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
    const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');
    if (!token || !workspaceId) return;

    // Deduplicate: if a sync is already running, skip this call
    if (syncInProgress.current) return;
    syncInProgress.current = true;

    setLoading(true);
    setLastError('');

    try {
      const [projectRes, customerRes] = await Promise.all([
        fetch(`${API_BASE_URL}/projects`, { headers: authHeaders() }),
        fetch(`${API_BASE_URL}/customers?pageSize=50`, { headers: authHeaders() })
      ]);

      const projectJson = await projectRes.json().catch(() => ({}));
      const customerJson = await customerRes.json().catch(() => ({}));

      if (!projectRes.ok) {
        throw new Error(projectJson.error?.message || 'Failed to load projects.');
      }
      if (!customerRes.ok) {
        throw new Error(customerJson.error?.message || 'Failed to load customers.');
      }

      setProjects(projectJson.data || []);
      setLeads((customerJson.data || []).map(toLead));
    } catch (err) {
      setLastError(err.message || 'Failed to load workspace data.');
      throw err;
    } finally {
      setLoading(false);
      syncInProgress.current = false;
    }
  }, []);

  useEffect(() => {
    setUnits([]);
    setRelationships([]);
  }, []);

  useEffect(() => {
    syncWorkspaceData().catch(() => {});
    window.addEventListener('viyaan:login', syncWorkspaceData);
    return () => window.removeEventListener('viyaan:login', syncWorkspaceData);
  }, [syncWorkspaceData]);

  const addLead = async (newLead, force = false) => {
    const res = await fetch(`${API_BASE_URL}/customers`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        displayName: newLead.name,
        phone: newLead.phone,
        email: newLead.email,
        source: newLead.company,
        force
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error?.message || 'Failed to add customer.');
    }

    if (newLead.status) {
      const patchRes = await fetch(`${API_BASE_URL}/customers/${json.data.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ buyingStage: newLead.status })
      });
      if (!patchRes.ok) {
        const patchJson = await patchRes.json().catch(() => ({}));
        throw new Error(patchJson.error?.message || 'Failed to update customer stage.');
      }
    }

    await syncWorkspaceData();
    return json.data;
  };

  const updateLead = async (leadId, updatedFields) => {
    const payload = {};
    if (updatedFields.name) payload.displayName = updatedFields.name;
    if (updatedFields.phone !== undefined) payload.phone = updatedFields.phone;
    if (updatedFields.email !== undefined) payload.email = updatedFields.email;
    if (updatedFields.company !== undefined) payload.source = updatedFields.company;
    if (updatedFields.status !== undefined) payload.buyingStage = updatedFields.status;

    const res = await fetch(`${API_BASE_URL}/customers/${leadId}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify(payload)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error?.message || 'Failed to update customer.');
    }

    await syncWorkspaceData();
    return json.data;
  };

  const addTimelineEvent = (leadId, title, desc) => {
    setLeads(prev => prev.map(lead => {
      if (lead.id !== leadId) return lead;
      return {
        ...lead,
        timeline: [
          { id: `local_${Date.now()}`, date: new Date().toISOString().split('T')[0], title, desc },
          ...lead.timeline
        ]
      };
    }));
  };

  return (
    <SalesContext.Provider value={{
      projects,
      units,
      relationships,
      leads,
      loading,
      lastError,
      addLead,
      updateLead,
      addTimelineEvent,
      syncWorkspaceData
    }}>
      {children}
    </SalesContext.Provider>
  );
};

export const useSales = () => {
  const context = useContext(SalesContext);
  if (!context) throw new Error('useSales must be used within a SalesProvider');
  return context;
};
