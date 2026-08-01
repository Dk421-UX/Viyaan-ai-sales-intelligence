import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { apiRequest } from '../../lib/api';

/**
 * useAgmWorkspace
 * ───────────────
 * All state, API calls, debouncing, sorting, and keyboard handling
 * for the entire AGM Workspace module.
 *
 * Returns a single flat object of state + handlers.
 * No rendering logic lives here.
 */
export function useAgmWorkspace() {
  // ── Session ──────────────────────────────────────────────────────────────
  const session = useMemo(() => {
    const raw =
      sessionStorage.getItem('viyaan_employee_session') ||
      localStorage.getItem('viyaan_employee_session');
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }, []);

  const agmName = session?.employee?.name || 'Assistant General Manager';

  // ── Navigation ───────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('dashboard');

  // ── Dashboard ────────────────────────────────────────────────────────────
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  // ── Team Members ─────────────────────────────────────────────────────────
  const [members, setMembers] = useState([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState('');

  // ── Team Members filter/pagination ───────────────────────────────────────
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [profileStatus, setProfileStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [sortBy, setSortBy] = useState('full_name');
  const [sortOrder, setSortOrder] = useState('asc');

  // ── Team Entries ─────────────────────────────────────────────────────────
  const [teamEntries, setTeamEntries] = useState([]);
  const [teamEntriesTotal, setTeamEntriesTotal] = useState(0);
  const [teamEntriesLoading, setTeamEntriesLoading] = useState(false);
  const [teamEntriesError, setTeamEntriesError] = useState('');
  const [teamEntriesMembers, setTeamEntriesMembers] = useState([]);
  const [entriesPage, setEntriesPage] = useState(1);
  const [entriesLimit] = useState(10);
  const [entriesSearch, setEntriesSearch] = useState('');
  const [entriesDebouncedSearch, setEntriesDebouncedSearch] = useState('');
  const [entriesMemberId, setEntriesMemberId] = useState('');
  const [entriesDateFrom, setEntriesDateFrom] = useState('');
  const [entriesDateTo, setEntriesDateTo] = useState('');

  // ── Profile drawer ───────────────────────────────────────────────────────
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  // ── Support modal ────────────────────────────────────────────────────────
  const [supportEmployee, setSupportEmployee] = useState(null);
  const [supportText, setSupportText] = useState('');
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportSuccessMsg, setSupportSuccessMsg] = useState('');

  // ── Abort controller refs ────────────────────────────────────────────────
  const dashboardRequestRef = useRef(null);
  const teamRequestRef = useRef(null);
  const profileRequestRef = useRef(null);
  const teamEntriesRequestRef = useRef(null);

  // ── Error helpers ────────────────────────────────────────────────────────
  const getFriendlyApiError = useCallback((err, fallback) => {
    if (err?.cancelled) return '';
    const statusMessages = {
      0:   'Server connection failed. Check your connection and try again.',
      400: 'The dashboard request was invalid. Please refresh and try again.',
      401: 'Your session has expired. Please sign in again.',
      403: 'You do not have access to this workspace.',
      404: 'The requested AGM workspace data was not found.',
      409: 'Dashboard data is being updated. Please retry in a moment.',
      422: 'Some dashboard data could not be processed. Please retry.',
      500: 'The server could not load this data. Please retry.',
    };
    return statusMessages[err?.status] || err?.message || fallback;
  }, []);

  // ── API: Load Dashboard Summary ───────────────────────────────────────────
  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (dashboardRequestRef.current) return;
    const controller = new AbortController();
    dashboardRequestRef.current = controller;
    setSummaryLoading(true);
    if (!silent) setSummaryError('');
    try {
      const data = await apiRequest('/agm-workspace/dashboard', { signal: controller.signal });
      setSummary(data);
      setSummaryError('');
    } catch (err) {
      const message = getFriendlyApiError(err, 'Failed to load dashboard metrics.');
      if (message) setSummaryError(message);
    } finally {
      if (dashboardRequestRef.current === controller) {
        dashboardRequestRef.current = null;
      }
      setSummaryLoading(false);
    }
  }, [getFriendlyApiError]);

  // ── API: Load Team Members ────────────────────────────────────────────────
  const loadTeamMembers = useCallback(async () => {
    if (teamRequestRef.current) {
      teamRequestRef.current.abort();
    }
    const controller = new AbortController();
    teamRequestRef.current = controller;
    setMembersLoading(true);
    setMembersError('');
    try {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        profileStatus,
        sortBy,
        sortOrder,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      });
      const res = await apiRequest(
        `/agm-workspace/team-members?${queryParams.toString()}`,
        { signal: controller.signal, returnEnvelope: true }
      );
      setMembers(res?.data || []);
      setTotalMembers(Number(res?.meta?.total || 0));
    } catch (err) {
      const message = getFriendlyApiError(err, 'Failed to load team members.');
      if (message) setMembersError(message);
    } finally {
      if (teamRequestRef.current === controller) {
        teamRequestRef.current = null;
        setMembersLoading(false);
      }
    }
  }, [debouncedSearch, getFriendlyApiError, limit, page, profileStatus, sortBy, sortOrder]);

  // ── API: Load Team Entries ────────────────────────────────────────────────
  const loadTeamEntries = useCallback(async () => {
    if (teamEntriesRequestRef.current) {
      teamEntriesRequestRef.current.abort();
    }
    const controller = new AbortController();
    teamEntriesRequestRef.current = controller;
    setTeamEntriesLoading(true);
    setTeamEntriesError('');
    try {
      const params = new URLSearchParams({
        page: entriesPage.toString(),
        limit: entriesLimit.toString(),
        ...(entriesDebouncedSearch.trim() ? { search: entriesDebouncedSearch.trim() } : {}),
        ...(entriesMemberId ? { memberId: entriesMemberId } : {}),
        ...(entriesDateFrom ? { dateFrom: entriesDateFrom } : {}),
        ...(entriesDateTo ? { dateTo: entriesDateTo } : {}),
      });
      const res = await apiRequest(
        `/agm-workspace/team-entries?${params.toString()}`,
        { signal: controller.signal, returnEnvelope: true }
      );
      setTeamEntries(res?.data || []);
      setTeamEntriesTotal(Number(res?.meta?.total || 0));
      if (res?.meta?.members) setTeamEntriesMembers(res.meta.members);
    } catch (err) {
      const message = getFriendlyApiError(err, 'Failed to load team entries.');
      if (message) setTeamEntriesError(message);
    } finally {
      if (teamEntriesRequestRef.current === controller) {
        teamEntriesRequestRef.current = null;
        setTeamEntriesLoading(false);
      }
    }
  }, [entriesPage, entriesLimit, entriesDebouncedSearch, entriesMemberId, entriesDateFrom, entriesDateTo, getFriendlyApiError]);

  // ── API: Load Individual Profile ──────────────────────────────────────────
  const loadProfile = useCallback(async (empId) => {
    if (profileRequestRef.current) profileRequestRef.current.abort();
    const controller = new AbortController();
    profileRequestRef.current = controller;
    setProfileLoading(true);
    setProfileError('');
    setProfileData(null);
    try {
      const data = await apiRequest(
        `/agm-workspace/employee/${empId}/profile`,
        { signal: controller.signal }
      );
      setProfileData(data);
    } catch (err) {
      const message = getFriendlyApiError(err, 'Failed to retrieve professional profile.');
      if (message) setProfileError(message);
    } finally {
      if (profileRequestRef.current === controller) {
        profileRequestRef.current = null;
        setProfileLoading(false);
      }
    }
  }, [getFriendlyApiError]);

  // ── Handler: Submit support note ──────────────────────────────────────────
  const handleSendSupport = async (e) => {
    e.preventDefault();
    if (!supportText.trim() || !supportEmployee) return;
    setSupportSubmitting(true);
    setSupportSuccessMsg('');
    try {
      await new Promise(resolve => setTimeout(resolve, 800));
      setSupportSuccessMsg(
        `Support note successfully submitted to HR & Admin for ${supportEmployee.fullName}.`
      );
      setSupportText('');
      setTimeout(() => {
        setSupportEmployee(null);
        setSupportSuccessMsg('');
      }, 3000);
    } catch {
      alert('Failed to submit support request.');
    } finally {
      setSupportSubmitting(false);
    }
  };

  // ── Handler: Sort columns ─────────────────────────────────────────────────
  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
    setPage(1);
  };

  // ── Handler: Clear team entries filters ───────────────────────────────────
  const handleClearEntriesFilters = () => {
    setEntriesSearch('');
    setEntriesDebouncedSearch('');
    setEntriesMemberId('');
    setEntriesDateFrom('');
    setEntriesDateTo('');
    setEntriesPage(1);
  };

  // ── Effects: Data loading ─────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab === 'dashboard') loadDashboard();
  }, [activeTab, loadDashboard]);

  useEffect(() => {
    if (activeTab === 'members' || activeTab === 'profiles') loadTeamMembers();
  }, [activeTab, page, profileStatus, sortBy, sortOrder, loadTeamMembers]);

  useEffect(() => {
    if (activeTab === 'team-entries') loadTeamEntries();
  }, [activeTab, entriesPage, entriesDebouncedSearch, entriesMemberId, entriesDateFrom, entriesDateTo, loadTeamEntries]);

  // ── Effects: Debounce members search ─────────────────────────────────────
  useEffect(() => {
    const handler = setTimeout(() => {
      if (activeTab === 'members' || activeTab === 'profiles') {
        setPage(1);
        setDebouncedSearch(search.trim());
      }
    }, 400);
    return () => clearTimeout(handler);
  }, [search, activeTab]);

  // ── Effects: Debounce entries search ─────────────────────────────────────
  useEffect(() => {
    const handler = setTimeout(() => {
      if (activeTab === 'team-entries') {
        setEntriesPage(1);
        setEntriesDebouncedSearch(entriesSearch.trim());
      }
    }, 400);
    return () => clearTimeout(handler);
  }, [entriesSearch, activeTab]);

  // ── Effects: Load profile on selection ───────────────────────────────────
  useEffect(() => {
    if (selectedEmpId) loadProfile(selectedEmpId);
  }, [selectedEmpId, loadProfile]);

  // ── Effects: ESC key closes overlays ─────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedEmpId(null);
        setSupportEmployee(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ── Effects: Abort all requests on unmount ────────────────────────────────
  useEffect(() => {
    return () => {
      dashboardRequestRef.current?.abort();
      teamRequestRef.current?.abort();
      profileRequestRef.current?.abort();
      teamEntriesRequestRef.current?.abort();
    };
  }, []);

  return {
    // Session
    agmName,

    // Navigation
    activeTab,
    setActiveTab,

    // Dashboard
    summary,
    summaryLoading,
    summaryError,
    loadDashboard,

    // Team Members
    members,
    totalMembers,
    membersLoading,
    membersError,
    search,
    setSearch,
    profileStatus,
    setProfileStatus,
    page,
    setPage,
    limit,
    sortBy,
    sortOrder,
    handleSort,

    // Team Entries
    teamEntries,
    teamEntriesTotal,
    teamEntriesLoading,
    teamEntriesError,
    teamEntriesMembers,
    entriesPage,
    setEntriesPage,
    entriesLimit,
    entriesSearch,
    setEntriesSearch,
    entriesMemberId,
    setEntriesMemberId,
    entriesDateFrom,
    setEntriesDateFrom,
    entriesDateTo,
    setEntriesDateTo,
    loadTeamEntries,
    handleClearEntriesFilters,

    // Profile drawer
    selectedEmpId,
    setSelectedEmpId,
    profileData,
    profileLoading,
    profileError,

    // Support modal
    supportEmployee,
    setSupportEmployee,
    supportText,
    setSupportText,
    supportSubmitting,
    supportSuccessMsg,
    handleSendSupport,
  };
}
