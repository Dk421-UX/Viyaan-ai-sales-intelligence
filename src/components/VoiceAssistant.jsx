import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAI } from '../context/AIContext';
import { useSales } from '../context/SalesContext';
import { API_BASE_URL } from '../lib/api';

// State machine: idle → recording → paused → review → processing → completed | error
const STATES = {
  IDLE: 'idle',
  RECORDING: 'recording',
  PAUSED: 'paused',
  REVIEW: 'review',
  PROCESSING: 'processing',
  ANALYZING: 'analyzing',
  COMPLETED: 'completed',
  ERROR: 'error'
};

export default function VoiceAssistant() {
  const { setAssistantState, updateFromAnalysis, extractedCard } = useAI();
  const { leads } = useSales();
  const [recState, setRecState] = useState(STATES.IDLE);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [hasMicPermission, setHasMicPermission] = useState(null); // null=unknown, true, false

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const audioBlobRef = useRef(null);

  // Check mic permission on mount
  useEffect(() => {
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'microphone' }).then((result) => {
        setHasMicPermission(result.state === 'granted');
        result.onchange = () => setHasMicPermission(result.state === 'granted');
      }).catch(() => setHasMicPermission(null));
    }
  }, []);

  // Timer
  useEffect(() => {
    if (recState === STATES.RECORDING) {
      timerRef.current = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    } else {
      clearInterval(timerRef.current);
      if (recState === STATES.IDLE) setElapsedSeconds(0);
    }
    return () => clearInterval(timerRef.current);
  }, [recState]);

  const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const initRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN'; // Supports English + Tamil/Tanglish better

    rec.onresult = (event) => {
      let interim = '';
      let final = finalTranscriptRef.current;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += ' ' + t;
          finalTranscriptRef.current = final.trim();
        } else {
          interim += t;
        }
      }
      setFinalTranscript(finalTranscriptRef.current);
      setLiveTranscript(finalTranscriptRef.current + (interim ? ' ' + interim : ''));
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed') {
        setHasMicPermission(false);
        setErrorMsg('Microphone access denied. Please allow microphone in browser settings.');
      } else if (event.error === 'no-speech') {
        // silent — just keep going
      } else {
        setErrorMsg(`Speech recognition error: ${event.error}`);
      }
    };

    return rec;
  }, []);

  const startRecording = async () => {
    setErrorMsg('');
    setFinalTranscript('');
    setLiveTranscript('');
    finalTranscriptRef.current = '';
    audioBlobRef.current = null;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg('Speech recognition is not supported in this browser. Use Chrome or Edge.');
      setRecState(STATES.ERROR);
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setHasMicPermission(true);
    } catch {
      setHasMicPermission(false);
      setErrorMsg('Microphone access denied. Please allow microphone access and try again.');
      setRecState(STATES.ERROR);
      return;
    }

    const mediaRecorder = new MediaRecorder(stream);
    mediaRecorderRef.current = mediaRecorder;
    audioChunksRef.current = [];

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunksRef.current.push(event.data);
      }
    };

    mediaRecorder.start(250); // Capture audio in 250ms chunks

    const rec = initRecognition();
    if (!rec) return;
    recognitionRef.current = rec;
    rec.start();
    setRecState(STATES.RECORDING);
    setAssistantState('listening');
    setStatusMsg('Listening... speak naturally.');
  };

  const pauseRecording = () => {
    recognitionRef.current?.stop();
    mediaRecorderRef.current?.pause();
    setRecState(STATES.PAUSED);
    setStatusMsg('Paused. Resume or review when ready.');
    setAssistantState('idle');
  };

  const resumeRecording = () => {
    const rec = initRecognition();
    if (!rec) return;
    recognitionRef.current = rec;
    rec.start();
    mediaRecorderRef.current?.resume();
    setRecState(STATES.RECORDING);
    setAssistantState('listening');
    setStatusMsg('Listening... speak naturally.');
  };

  const stopRecordingAndReview = async () => {
    setStatusMsg('Stopping recording...');
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    
    const audioBlob = await stopMediaRecorder();
    if (audioBlob) {
      audioBlobRef.current = audioBlob;
    }
    
    setRecState(STATES.REVIEW);
    setAssistantState('idle');
    setStatusMsg('Review and correct the transcript below.');
  };

  const cancelRecording = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    if (mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      mediaRecorderRef.current = null;
    }
    audioChunksRef.current = [];
    audioBlobRef.current = null;
    setRecState(STATES.IDLE);
    setFinalTranscript('');
    setLiveTranscript('');
    finalTranscriptRef.current = '';
    setElapsedSeconds(0);
    setErrorMsg('');
    setStatusMsg('');
    setAssistantState('idle');
  };

  const stopMediaRecorder = () => {
    return new Promise((resolve) => {
      const mr = mediaRecorderRef.current;
      if (!mr || mr.state === 'inactive') {
        resolve(null);
        return;
      }
      mr.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        resolve(audioBlob);
      };
      mr.stop();
      mr.stream.getTracks().forEach(track => track.stop());
    });
  };

  const submitTranscript = async () => {
    const text = finalTranscript.trim();
    if (!text) {
      setErrorMsg('No transcript to submit. Please enter or say something.');
      return;
    }

    setRecState(STATES.PROCESSING);
    setAssistantState('understanding');
    setStatusMsg('Submitting to Viyaan AI...');

    const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
    const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');

    try {
      setRecState(STATES.ANALYZING);
      setAssistantState('thinking');
      setStatusMsg('Viyaan AI is analyzing the conversation...');

      const formData = new FormData();
      formData.append('transcript', text);
      formData.append('channel', 'voice');
      if (elapsedSeconds) {
        formData.append('durationSeconds', String(elapsedSeconds));
      }
      if (audioBlobRef.current) {
        formData.append('audio', audioBlobRef.current, 'conversation.webm');
      }

      // Resolve matching customerId dynamically from Leads Context
      if (extractedCard && extractedCard.customer && extractedCard.customer !== '—') {
        const match = leads.find(l => 
          l.name.toLowerCase().includes(extractedCard.customer.toLowerCase()) || 
          extractedCard.customer.toLowerCase().includes(l.name.toLowerCase())
        );
        if (match) {
          formData.append('customerId', match.id);
        }
      }

      const res = await fetch(`${API_BASE_URL}/conversations/ingest`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token || ''}`,
          'x-workspace-id': workspaceId || ''
        },
        body: formData
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Analysis failed');

      const { analysis } = json.data;
      setRecState(STATES.COMPLETED);
      setAssistantState('completed');
      setStatusMsg('Intelligence extracted and saved.');

      // Update the dashboard cards from live analysis
      if (analysis && updateFromAnalysis) {
        updateFromAnalysis(text, analysis);
      }

      // Reset after 3s
      setTimeout(() => {
        setRecState(STATES.IDLE);
        setFinalTranscript('');
        setLiveTranscript('');
        finalTranscriptRef.current = '';
        audioBlobRef.current = null;
        setElapsedSeconds(0);
        setStatusMsg('');
        setAssistantState('idle');
      }, 3000);
    } catch (err) {
      console.error('Ingest failed:', err);
      setRecState(STATES.ERROR);
      setAssistantState('idle');
      setErrorMsg(err.message || 'Conversation ingest failed.');
      setStatusMsg('');
    }
  };

  // ─── RENDER ─────────────────────────────────────────────────────────────────

  const isProcessing = recState === STATES.PROCESSING || recState === STATES.ANALYZING;
  const isDone = recState === STATES.COMPLETED || recState === STATES.ERROR;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--sp-5)', width: '100%' }}>

      {/* Waveform animation when recording */}
      {recState === STATES.RECORDING && (
        <div className="animate-fade-in" style={{ width: '100%', height: '36px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '3px' }}>
          {Array.from({ length: 18 }).map((_, i) => (
            <div
              key={i}
              style={{
                width: '3px',
                background: 'var(--accent-primary)',
                borderRadius: '2px',
                opacity: 0.6 + (i % 3) * 0.15,
                animation: `waveBar 0.8s ease-in-out infinite`,
                animationDelay: `${i * 0.05}s`,
                minHeight: '4px',
                maxHeight: '28px',
                height: `${8 + Math.sin(i) * 8 + 8}px`
              }}
            />
          ))}
        </div>
      )}

      {/* Main Microphone Button */}
      {recState !== STATES.REVIEW && (
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          {/* Glow ring */}
          {recState === STATES.RECORDING && (
            <div style={{
              position: 'absolute',
              width: '110px',
              height: '110px',
              borderRadius: '50%',
              background: 'var(--accent-primary-alpha)',
              filter: 'blur(18px)',
              animation: 'pulse 2s ease-in-out infinite'
            }} />
          )}

          <button
            id="viyaan-mic-btn"
            onClick={recState === STATES.IDLE ? startRecording : ((recState === STATES.RECORDING || recState === STATES.PAUSED) ? stopRecordingAndReview : undefined)}
            disabled={isProcessing || isDone}
            style={{
              width: '92px',
              height: '92px',
              borderRadius: '50%',
              background: recState === STATES.RECORDING
                ? 'var(--accent-primary)'
                : recState === STATES.COMPLETED
                ? 'rgba(16,185,129,0.12)'
                : recState === STATES.ERROR
                ? 'rgba(239,68,68,0.12)'
                : 'var(--bg-surface-elevated)',
              border: `2px solid ${recState === STATES.RECORDING ? 'transparent' : recState === STATES.COMPLETED ? 'var(--status-success)' : recState === STATES.ERROR ? 'var(--status-error)' : 'var(--border-strong)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: recState === STATES.RECORDING ? '#fff' : 'var(--text-primary)',
              cursor: isProcessing || isDone ? 'default' : 'pointer',
              boxShadow: recState === STATES.RECORDING ? '0 0 24px rgba(99,102,241,0.4)' : 'var(--shadow-card)',
              transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              position: 'relative',
              zIndex: 2,
              outline: 'none'
            }}
          >
            {recState === STATES.RECORDING ? (
              // Stop icon while recording
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2"/>
              </svg>
            ) : recState === STATES.PAUSED ? (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2"/>
              </svg>
            ) : isProcessing ? (
              <div style={{ display: 'flex', gap: '4px' }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{
                    width: '6px', height: '6px', borderRadius: '50%',
                    background: 'var(--accent-primary)',
                    animation: 'bounceDot 1.2s ease-in-out infinite',
                    animationDelay: `${i * 0.2}s`
                  }} />
                ))}
              </div>
            ) : recState === STATES.COMPLETED ? (
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--status-success)" strokeWidth="3">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            ) : recState === STATES.ERROR ? (
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--status-error)" strokeWidth="3">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            ) : (
              // Idle mic icon
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" strokeWidth="2.5">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                <path d="M19 10v1a7 7 0 0 1-14 0v-1"/>
                <line x1="12" y1="19" x2="12" y2="22"/>
              </svg>
            )}
          </button>
        </div>
      )}

      {/* Timer badge */}
      {(recState === STATES.RECORDING || recState === STATES.PAUSED) && (
        <div style={{
          fontSize: '13px',
          fontWeight: 700,
          color: recState === STATES.PAUSED ? 'var(--text-tertiary)' : 'var(--accent-primary)',
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '0.05em'
        }}>
          {formatTime(elapsedSeconds)} {recState === STATES.PAUSED ? '— PAUSED' : '● REC'}
        </div>
      )}

      {/* REVIEW TRANSCRIPT STATE PANEL */}
      {recState === STATES.REVIEW && (
        <div className="animate-slide-up" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Review & Correct Transcript
          </label>
          <textarea
            value={finalTranscript}
            onChange={(e) => setFinalTranscript(e.target.value)}
            style={{
              width: '100%',
              height: '150px',
              padding: '12px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-strong)',
              color: 'var(--text-primary)',
              fontSize: 'var(--fs-xs)',
              lineHeight: 1.5,
              resize: 'vertical',
              fontFamily: 'var(--font-sans)',
              outline: 'none'
            }}
            placeholder="No speech recognized. Type your conversation notes directly..."
          />
          <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
            <button
              onClick={submitTranscript}
              disabled={!finalTranscript.trim() || isProcessing}
              style={{
                flex: 2,
                height: '42px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--text-primary)',
                color: 'var(--bg-surface)',
                border: 'none',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer',
                transition: 'opacity 0.2s',
                opacity: finalTranscript.trim() ? 1 : 0.5
              }}
            >
              ✓ Submit to Viyaan AI
            </button>
            <button
              onClick={cancelRecording}
              disabled={isProcessing}
              style={{
                flex: 1,
                height: '42px',
                borderRadius: 'var(--radius-sm)',
                background: 'transparent',
                border: '1px solid var(--border-strong)',
                color: 'var(--text-secondary)',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Status / transcript preview */}
      {recState !== STATES.REVIEW && (statusMsg || liveTranscript || errorMsg) && (
        <div className="animate-slide-up" style={{
          fontSize: 'var(--fs-xs)',
          color: errorMsg ? 'var(--status-error)' : 'var(--text-secondary)',
          textAlign: 'center',
          padding: '6px 12px',
          background: 'var(--bg-surface-elevated)',
          borderRadius: 'var(--radius-sm)',
          border: `1px solid ${errorMsg ? 'var(--status-error)' : 'var(--border-subtle)'}`,
          maxWidth: '100%',
          lineHeight: 1.5,
          maxHeight: '80px',
          overflowY: 'auto'
        }}>
          {errorMsg || (liveTranscript
            ? `"${liveTranscript.slice(-180)}${liveTranscript.length > 180 ? '...' : ''}"`
            : statusMsg)}
        </div>
      )}

      {/* Mic permission warning */}
      {hasMicPermission === false && recState === STATES.IDLE && (
        <p style={{ fontSize: '11px', color: 'var(--status-error)', textAlign: 'center' }}>
          Microphone access required. Enable it in your browser settings and refresh.
        </p>
      )}

      {/* Controls row when active (recording/paused) */}
      {(recState === STATES.RECORDING || recState === STATES.PAUSED) && (
        <div style={{ display: 'flex', gap: 'var(--sp-3)', width: '100%' }}>
          {recState === STATES.PAUSED ? (
            <button
              onClick={resumeRecording}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--accent-primary-alpha)',
                border: '1px solid var(--accent-primary)',
                color: 'var(--accent-primary)',
                fontSize: 'var(--fs-xs)',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ▶ Resume
            </button>
          ) : (
            <button
              onClick={pauseRecording}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text-secondary)',
                fontSize: 'var(--fs-xs)',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ⏸ Pause
            </button>
          )}
          <button
            onClick={stopRecordingAndReview}
            style={{
              flex: 2,
              padding: '10px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--text-primary)',
              border: 'none',
              color: 'var(--bg-surface)',
              fontSize: 'var(--fs-xs)',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            ⏹ Stop & Review
          </button>
          <button
            onClick={cancelRecording}
            style={{
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              background: 'transparent',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-tertiary)',
              fontSize: 'var(--fs-xs)',
              cursor: 'pointer'
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Idle hint */}
      {recState === STATES.IDLE && (
        <p style={{
          fontSize: '11px',
          color: 'var(--text-tertiary)',
          textAlign: 'center',
          lineHeight: 1.5
        }}>
          Tap the mic and speak naturally — in English, Tamil, or Tanglish.
          <br/>Viyaan AI will extract customer intelligence automatically.
        </p>
      )}
    </div>
  );
}
