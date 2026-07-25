import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from 'react';
import { API_BASE_URL, authHeaders } from '../lib/api';

const AIContext = createContext();

function analysisToCard(analysis) {
  if (!analysis) return null;
  const entities = analysis.entities || [];
  const customerName = entities.find(e => e.type === 'customer' || e.type === 'person')?.value
    || analysis.customerName
    || 'Unknown Customer';
  const project = entities.find(e => e.type === 'project')?.value
    || analysis.project
    || 'General Inquiry';
  const budget = entities.find(e => e.type === 'budget')?.value
    || analysis.budget
    || 'Not disclosed';

  return {
    customer: customerName,
    project,
    budget,
    interest: analysis.buyingStage ? analysis.buyingStage.toUpperCase() : 'INTEREST',
    objection: analysis.hiddenObjection?.hiddenObjection || analysis.objections?.[0]?.text || analysis.keyObjection || 'No active objections',
    followUp: analysis.nextBestAction || analysis.followUps?.[0]?.title || analysis.nextFollowUp || 'Follow up required',
    priority: analysis.priority || (analysis.sentiment === 'positive' ? 'Hot' : 'Normal'),
    confidence: Number.isFinite(Number(analysis.confidenceScore ?? analysis.confidence))
      ? `${Math.round(Number(analysis.confidenceScore ?? analysis.confidence) * 100)}%`
      : '-'
  };
}

function analysisToInsight(analysis) {
  if (!analysis) return null;
  return {
    title: analysis.nextBestAction || 'Follow up with customer',
    desc: analysis.summary || 'Conversation analyzed. Check Customer Understanding for details.',
    action: analysis.intent ? analysis.intent.replace(/_/g, ' ').toUpperCase() : 'REVIEW'
  };
}

export const AIProvider = ({ children }) => {
  const [assistantState, setAssistantState] = useState('idle');
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [activeInsight, setActiveInsight] = useState({
    title: 'Start a voice recording',
    desc: 'Tap the microphone and speak naturally. Viyaan AI will extract customer intelligence automatically.',
    action: 'Record Conversation'
  });
  const [extractedCard, setExtractedCard] = useState({
    customer: '-',
    project: '-',
    budget: '-',
    interest: '-',
    objection: '-',
    followUp: '-',
    priority: '-',
    confidence: '-'
  });
  const [speechTimeline, setSpeechTimeline] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  // Lock to prevent concurrent duplicate conversation loads
  const loadInProgress = useRef(false);

  const loadConversations = useCallback(async () => {
    const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
    const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');
    if (!token || !workspaceId) return;

    // Deduplicate: if a load is already running, skip this call
    if (loadInProgress.current) return;
    loadInProgress.current = true;

    setTimelineLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/conversations?pageSize=20`, {
        headers: authHeaders()
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to load conversations.');
      }

      setSpeechTimeline((json.data || []).map(c => ({
        id: c.id,
        time: new Date(c.occurred_at).toLocaleString([], {
          hour: '2-digit',
          minute: '2-digit',
          month: 'short',
          day: 'numeric'
        }),
        transcript: c.transcript,
        summary: c.analysis?.summary || c.summary || 'Analyzed by Viyaan AI',
        status: 'Extracted and Synced',
        audioUrl: c.audio_url || null,
        analysis: c.analysis || null,
        channel: c.channel
      })));
    } catch (err) {
      console.warn('Could not load conversations from backend:', err.message);
    } finally {
      setTimelineLoading(false);
      loadInProgress.current = false;
    }
  }, []);

  useEffect(() => {
    loadConversations();
    window.addEventListener('viyaan:login', loadConversations);
    return () => window.removeEventListener('viyaan:login', loadConversations);
  }, [loadConversations]);

  const updateFromAnalysis = useCallback((transcript, analysis) => {
    setSpeechTimeline(prev => [{
      id: Date.now(),
      time: new Date().toLocaleString([], {
        hour: '2-digit',
        minute: '2-digit',
        month: 'short',
        day: 'numeric'
      }),
      transcript,
      summary: analysis?.summary || 'Conversation synced.',
      status: 'Extracted and Synced',
      analysis
    }, ...prev]);

    const card = analysisToCard(analysis);
    if (card) setExtractedCard(card);

    const insight = analysisToInsight(analysis);
    if (insight) setActiveInsight(insight);
  }, []);

  const performSearch = useCallback(async (q) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/knowledge/search?q=${encodeURIComponent(q)}`, {
        headers: authHeaders()
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error?.message || 'Search failed.');
      }
      setSearchResults((json.data || []).map(item => ({
        type: item.category ? item.category.replace(/_/g, ' ').toUpperCase() : 'Knowledge Base',
        title: item.title,
        desc: item.content || item.summary || '',
        score: item.similarity || item.rrfScore || 1.0
      })));
    } catch (err) {
      console.warn('Backend search failed:', err.message);
      setSearchResults([]);
    }
  }, []);

  const searchKnowledgeGraph = useCallback(() => [], []);

  return (
    <AIContext.Provider value={{
      assistantState,
      setAssistantState,
      showCommandPalette,
      setShowCommandPalette,
      activeInsight,
      setActiveInsight,
      extractedCard,
      setExtractedCard,
      speechTimeline,
      timelineLoading,
      searchQuery,
      searchResults,
      performSearch,
      searchKnowledgeGraph,
      updateFromAnalysis,
      loadConversations
    }}>
      {children}
    </AIContext.Provider>
  );
};

export const useAI = () => {
  const ctx = useContext(AIContext);
  if (!ctx) throw new Error('useAI must be used within an AIProvider');
  return ctx;
};
