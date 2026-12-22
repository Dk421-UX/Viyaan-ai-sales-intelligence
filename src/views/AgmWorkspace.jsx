import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAgmWorkspace } from '../agm/hooks/useAgmWorkspace';

// Layout
import AgmWorkspaceLayout from '../agm/AgmWorkspaceLayout';

// Tab pages
import AgmDashboard    from '../agm/tabs/AgmDashboard';
import AgmTeamEntries  from '../agm/tabs/AgmTeamEntries';
import AgmTeamMembers  from '../agm/tabs/AgmTeamMembers';
import AgmProfiles     from '../agm/tabs/AgmProfiles';
import AgmSettings     from '../agm/tabs/AgmSettings';

// Overlays
import AgmProfileDrawer from '../agm/overlays/AgmProfileDrawer';
import AgmSupportModal  from '../agm/overlays/AgmSupportModal';

// PerformanceDashboard stays as-is — untouched
import PerformanceDashboard from './PerformanceDashboard';
import SalesIntelligence from './SalesIntelligence';
import MeetingCommandCenter from './MeetingCommandCenter';
import ReportsCenter from './ReportsCenter';
import SalesManagerCommandCenter from './SalesManagerCommandCenter';

/**
 * AgmWorkspace
 * ────────────
 * Thin orchestrator only.
 * - Invokes the useAgmWorkspace hook for all state + API logic.
 * - Renders AgmWorkspaceLayout with the correct tab active.
 * - Passes state/handlers as props to each isolated tab component.
 *
 * No rendering logic lives here. No inline styles. No API calls.
 */
export default function AgmWorkspace({ onLogout }) {
  const { theme, toggleTheme } = useTheme();
  const ws = useAgmWorkspace();

  return (
    <AgmWorkspaceLayout
      teamName={ws.summary?.teamName}
      activeTab={ws.activeTab}
      setActiveTab={ws.setActiveTab}
    >
      {/* ── Performance tab ───────────────────────────────────────── */}
      {ws.activeTab === 'performance' && (
        <PerformanceDashboard />
      )}
      {ws.activeTab === 'sales-intelligence' && <SalesIntelligence />}
      {ws.activeTab === 'meetings' && <MeetingCommandCenter />}
      {ws.activeTab === 'reports' && <ReportsCenter />}
      {ws.activeTab === 'operations' && <SalesManagerCommandCenter />}

      {/* ── Team Entries tab ──────────────────────────────────────── */}
      {ws.activeTab === 'team-entries' && (
        <AgmTeamEntries
          entries={ws.teamEntries}
          total={ws.teamEntriesTotal}
          loading={ws.teamEntriesLoading}
          error={ws.teamEntriesError}
          members={ws.teamEntriesMembers}
          page={ws.entriesPage}
          limit={ws.entriesLimit}
          search={ws.entriesSearch}
          memberId={ws.entriesMemberId}
          dateFrom={ws.entriesDateFrom}
          dateTo={ws.entriesDateTo}
          onPageChange={ws.setEntriesPage}
          onSearchChange={ws.setEntriesSearch}
          onMemberChange={(v) => { ws.setEntriesMemberId(v); ws.setEntriesPage(1); }}
          onDateFromChange={(v) => { ws.setEntriesDateFrom(v); ws.setEntriesPage(1); }}
          onDateToChange={(v) => { ws.setEntriesDateTo(v); ws.setEntriesPage(1); }}
          onClearFilters={ws.handleClearEntriesFilters}
          onRetry={ws.loadTeamEntries}
        />
      )}

      {/* ── Dashboard tab ─────────────────────────────────────────── */}
      {ws.activeTab === 'dashboard' && (
        <AgmDashboard
          agmName={ws.agmName}
          summary={ws.summary}
          summaryLoading={ws.summaryLoading}
          summaryError={ws.summaryError}
          onRetry={ws.loadDashboard}
          onSelectEmployee={ws.setSelectedEmpId}
          onSelectTab={ws.setActiveTab}
        />
      )}

      {/* ── Team Members tab ──────────────────────────────────────── */}
      {ws.activeTab === 'members' && (
        <AgmTeamMembers
          members={ws.members}
          totalMembers={ws.totalMembers}
          membersLoading={ws.membersLoading}
          membersError={ws.membersError}
          search={ws.search}
          setSearch={ws.setSearch}
          profileStatus={ws.profileStatus}
          setProfileStatus={ws.setProfileStatus}
          page={ws.page}
          setPage={ws.setPage}
          limit={ws.limit}
          sortBy={ws.sortBy}
          sortOrder={ws.sortOrder}
          handleSort={ws.handleSort}
          onSelectEmployee={ws.setSelectedEmpId}
          onSupportEmployee={ws.setSupportEmployee}
        />
      )}

      {/* ── Profiles tab ──────────────────────────────────────────── */}
      {ws.activeTab === 'profiles' && (
        <AgmProfiles
          members={ws.members}
          membersLoading={ws.membersLoading}
          membersError={ws.membersError}
          search={ws.search}
          setSearch={ws.setSearch}
          onSelectEmployee={ws.setSelectedEmpId}
        />
      )}

      {/* ── Settings tab ──────────────────────────────────────────── */}
      {ws.activeTab === 'settings' && (
        <AgmSettings
          theme={theme}
          toggleTheme={toggleTheme}
          onLogout={onLogout}
        />
      )}

      {/* ── Profile Drawer overlay ────────────────────────────────── */}
      {ws.selectedEmpId && (
        <AgmProfileDrawer
          profileData={ws.profileData}
          profileLoading={ws.profileLoading}
          profileError={ws.profileError}
          onClose={() => ws.setSelectedEmpId(null)}
        />
      )}

      {/* ── Support Modal overlay ─────────────────────────────────── */}
      {ws.supportEmployee && (
        <AgmSupportModal
          supportEmployee={ws.supportEmployee}
          supportText={ws.supportText}
          setSupportText={ws.setSupportText}
          supportSubmitting={ws.supportSubmitting}
          supportSuccessMsg={ws.supportSuccessMsg}
          onClose={() => ws.setSupportEmployee(null)}
          onSubmit={ws.handleSendSupport}
        />
      )}
    </AgmWorkspaceLayout>
  );
}
