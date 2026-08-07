import React, { useEffect, useMemo, useState } from 'react';
import { API_BASE_URL } from '../lib/api';

export default function CustomerPulsePublicPage({ token }) {
  const [metadata, setMetadata] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  
  // Wizard steps: 
  // -1: Welcome
  // 0 to N-1: Question steps
  // N: Success screen
  const [step, setStep] = useState(-1);
  const [animationDirection, setAnimationDirection] = useState('next'); // next | prev

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetch(`${API_BASE_URL}/customer-pulse/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const json = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(json.error?.message || 'This experience review link is unavailable.');
        return json.data;
      })
      .then((data) => {
        if (!active) return;
        setMetadata(data);
        setSubmitted(Boolean(data?.submitted));
        if (data?.submitted) {
          setStep(99); // Skip to end
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'This review link is unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const questions = useMemo(() => metadata?.questions || [], [metadata]);
  const totalSteps = questions.length;

  const currentQuestion = useMemo(() => {
    if (step >= 0 && step < totalSteps) return questions[step];
    return null;
  }, [step, questions, totalSteps]);

  const currentAnswer = useMemo(() => {
    if (!currentQuestion) return null;
    return answers[currentQuestion.key];
  }, [currentQuestion, answers]);

  const isStepValid = useMemo(() => {
    if (!currentQuestion) return true;
    if (!currentQuestion.required) return true;
    const ans = answers[currentQuestion.key];
    if (Array.isArray(ans)) return ans.length > 0;
    return ans !== undefined && ans !== null && ans !== '';
  }, [currentQuestion, answers]);

  const handleNext = () => {
    if (!isStepValid) return;
    if (step < totalSteps - 1) {
      setAnimationDirection('next');
      setStep(prev => prev + 1);
    } else {
      submitFeedback();
    }
  };

  const handlePrev = () => {
    if (step > -1) {
      setAnimationDirection('prev');
      setStep(prev => prev - 1);
    }
  };

  const selectSingleChoice = (key, val) => {
    setAnswers(prev => ({ ...prev, [key]: val }));
    // Auto-advance single choice options for rapid completion
    setTimeout(() => {
      if (step < totalSteps - 1) {
        setAnimationDirection('next');
        setStep(prev => prev + 1);
      } else {
        // Last step, trigger submit payload
        setStep(totalSteps); // Set to transition before submitting
        submitFeedback({ ...answers, [key]: val });
      }
    }, 280);
  };

  const toggleMultiChoice = (key, option) => {
    const current = Array.isArray(answers[key]) ? answers[key] : [];
    const updated = current.includes(option)
      ? current.filter(o => o !== option)
      : [...current, option];
    setAnswers(prev => ({ ...prev, [key]: updated }));
  };

  const handleTextChange = (key, text) => {
    setAnswers(prev => ({ ...prev, [key]: text }));
  };

  const submitFeedback = async (finalAnswersObj = answers) => {
    const payload = {
      answers: questions
        .filter((q) => {
          const val = finalAnswersObj[q.key];
          if (Array.isArray(val)) return val.length > 0;
          return val !== undefined && val !== null && val !== '';
        })
        .map((q) => ({
          questionKey: q.key,
          questionType: q.type,
          answer: finalAnswersObj[q.key]
        }))
    };

    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE_URL}/customer-pulse/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (json.error?.code === 'CUSTOMER_PULSE_ALREADY_SUBMITTED') {
          setSubmitted(true);
          setStep(99);
          return;
        }
        throw new Error(json.error?.message || 'Unable to submit review.');
      }
      setSubmitted(true);
      setStep(99);
    } catch (err) {
      setError(err.message || 'Unable to submit review.');
      // Rollback to last step if failed
      setStep(totalSteps - 1);
    } finally {
      setSubmitting(false);
    }
  };

  // Progress percentage
  const progressPercent = useMemo(() => {
    if (step < 0) return 0;
    if (step >= totalSteps) return 100;
    return Math.round(((step) / totalSteps) * 100);
  }, [step, totalSteps]);

  return (
    <div style={pageStyle}>
      <style>{keyframesStyle}</style>
      <main style={shellStyle}>
        
        {/* Welcome Screen */}
        {step === -1 && !loading && metadata && (
          <div style={animateSlideStyle('next')} className="welcome-container">
            <div style={logoWrapperStyle}>
              <span style={logoCharStyle}>N</span>
            </div>
            <h1 style={welcomeTitleStyle}>Nova Customer Experience</h1>
            <p style={welcomeSubtitleStyle}>
              Thank you for visiting <strong>{metadata.siteVisit?.propertyProjectName || metadata.workspaceName}</strong>. 
              We value your experience.
            </p>
            
            <div style={welcomeCardStyle}>
              <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                Your feedback helps us refine every customer's journey. This simple review takes less than one minute.
              </p>
            </div>

            <button 
              type="button" 
              onClick={() => {
                setAnimationDirection('next');
                setStep(0);
              }} 
              style={primaryButtonStyle}
            >
              Begin Review
            </button>
          </div>
        )}

        {/* Wizard Form Screens */}
        {step >= 0 && step < totalSteps && !loading && currentQuestion && (
          <div key={currentQuestion.key} style={{ ...animateSlideStyle(animationDirection), width: '100%' }}>
            {/* Top Navigation & Progress Bar */}
            <div style={progressHeaderStyle}>
              <button 
                type="button" 
                onClick={handlePrev} 
                style={backButtonStyle}
              >
                ← Back
              </button>
              <span style={stepIndicatorStyle}>
                Step {step + 1} of {totalSteps}
              </span>
            </div>
            
            <div style={progressBarBgStyle}>
              <div style={{ ...progressBarFillStyle, width: `${progressPercent}%` }} />
            </div>

            <div style={cardStyle}>
              <h2 style={questionTitleStyle}>
                {currentQuestion.label}
                {currentQuestion.required && <span style={{ color: 'var(--status-error)' }}> *</span>}
              </h2>

              {/* Question: Rating (Emojis mapped to single_choice options) */}
              {currentQuestion.type === 'single_choice' && (
                <div style={optionsGridStyle}>
                  {(currentQuestion.options || []).map((option) => {
                    const isSelected = currentAnswer === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => selectSingleChoice(currentQuestion.key, option)}
                        style={{
                          ...optionCardStyle,
                          background: isSelected ? 'var(--accent-primary-alpha)' : 'var(--bg-surface-elevated)',
                          borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-strong)',
                        }}
                      >
                        <span style={optionTextStyle}>{option}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Question: Multi Choice */}
              {currentQuestion.type === 'multi_choice' && (
                <div style={optionsGridStyle}>
                  {(currentQuestion.options || []).map((option) => {
                    const currentArray = Array.isArray(currentAnswer) ? currentAnswer : [];
                    const isSelected = currentArray.includes(option);
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => toggleMultiChoice(currentQuestion.key, option)}
                        style={{
                          ...optionCardStyle,
                          background: isSelected ? 'var(--accent-primary-alpha)' : 'var(--bg-surface-elevated)',
                          borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-strong)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '14px 20px'
                        }}
                      >
                        <span style={optionTextStyle}>{option}</span>
                        <div style={{
                          ...checkboxStyle,
                          background: isSelected ? 'var(--accent-primary)' : 'transparent',
                          borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-strong)',
                        }}>
                          {isSelected && '✓'}
                        </div>
                      </button>
                    );
                  })}
                  
                  <button 
                    type="button" 
                    onClick={handleNext}
                    disabled={!isStepValid}
                    style={{
                      ...primaryButtonStyle,
                      marginTop: 10,
                      opacity: isStepValid ? 1 : 0.6,
                      cursor: isStepValid ? 'pointer' : 'not-allowed'
                    }}
                  >
                    Continue
                  </button>
                </div>
              )}

              {/* Question: Text */}
              {currentQuestion.type === 'text' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <textarea
                    value={currentAnswer || ''}
                    onChange={(e) => handleTextChange(currentQuestion.key, e.target.value)}
                    placeholder="Type your response here..."
                    rows={4}
                    style={textareaStyle}
                  />
                  <button 
                    type="button" 
                    onClick={handleNext}
                    disabled={!isStepValid}
                    style={{
                      ...primaryButtonStyle,
                      opacity: isStepValid ? 1 : 0.6,
                      cursor: isStepValid ? 'pointer' : 'not-allowed'
                    }}
                  >
                    {step === totalSteps - 1 ? 'Submit Review' : 'Continue'}
                  </button>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Loading Spinner */}
        {loading && (
          <div style={spinnerContainerStyle}>
            <div style={spinStyle} />
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, fontWeight: 600 }}>Syncing experience session...</p>
          </div>
        )}

        {/* General Error (Forms unavailable) */}
        {!loading && error && !metadata && (
          <div style={errorContainerStyle}>
            <div style={errorIconStyle}>⚠️</div>
            <h2 style={errorTitleStyle}>Link Expired or Inactive</h2>
            <p style={errorSubStyle}>{error}</p>
          </div>
        )}

        {/* Success Screen */}
        {step === 99 && !loading && (
          <div style={animateSlideStyle('next')} className="success-container">
            <div style={successCheckStyle}>✓</div>
            <h1 style={welcomeTitleStyle}>Thank You</h1>
            <p style={welcomeSubtitleStyle}>
              Your feedback is greatly appreciated. It has been registered securely in our customer intelligence workspace.
            </p>
            <div style={welcomeCardStyle}>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: 'var(--text-tertiary)', textAlign: 'center' }}>
                You may now close this browser window.
              </p>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

// ─── STYLES & ANIMATIONS ───────────────────────────────────────────────────

const keyframesStyle = `
  @keyframes slideInNext {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes slideInPrev {
    from { opacity: 0; transform: translateY(-12px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;

const animateSlideStyle = (dir) => ({
  animation: dir === 'next' ? 'slideInNext 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards' : 'slideInPrev 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center'
});

const pageStyle = {
  minHeight: '100vh',
  width: '100%',
  background: 'var(--bg-app)',
  color: 'var(--text-primary)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  padding: '16px',
  fontFamily: 'var(--font-sans)',
  overflowY: 'auto'
};

const shellStyle = {
  width: 'min(100%, 460px)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 20
};

const logoWrapperStyle = {
  width: 48,
  height: 48,
  borderRadius: 'var(--radius-sm)',
  background: 'var(--accent-primary)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: 8,
  boxShadow: 'var(--shadow-card)'
};

const logoCharStyle = {
  color: '#FFFFFF',
  fontSize: '22px',
  fontWeight: 900,
  fontFamily: 'var(--font-display)'
};

const welcomeTitleStyle = {
  fontSize: '24px',
  fontWeight: 800,
  margin: '0 0 8px 0',
  color: 'var(--text-primary)',
  textAlign: 'center',
  letterSpacing: '-0.03em',
  lineHeight: 1.15
};

const welcomeSubtitleStyle = {
  fontSize: '14px',
  color: 'var(--text-secondary)',
  textAlign: 'center',
  margin: '0 0 24px 0',
  lineHeight: 1.5,
  fontWeight: 500
};

const welcomeCardStyle = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-sm)',
  padding: '18px 20px',
  marginBottom: 24,
  boxShadow: 'var(--shadow-card)',
  width: '100%',
  textAlign: 'center'
};

const primaryButtonStyle = {
  width: '100%',
  height: 48,
  background: 'var(--text-primary)',
  color: 'var(--bg-surface)',
  border: 'none',
  borderRadius: 'var(--radius-sm)',
  fontSize: '14px',
  fontWeight: 700,
  cursor: 'pointer',
  transition: 'transform 0.15s ease, opacity 0.15s ease',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  letterSpacing: '-0.01em',
  boxShadow: 'var(--shadow-ambient)'
};

const progressHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  width: '100%',
  marginBottom: 8
};

const backButtonStyle = {
  background: 'transparent',
  border: 'none',
  color: 'var(--text-secondary)',
  fontSize: '13px',
  fontWeight: 700,
  cursor: 'pointer',
  padding: '6px 0',
  transition: 'color 0.15s ease'
};

const stepIndicatorStyle = {
  fontSize: '11px',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--text-tertiary)'
};

const progressBarBgStyle = {
  width: '100%',
  height: 4,
  background: 'var(--border-subtle)',
  borderRadius: 'var(--radius-full)',
  overflow: 'hidden',
  marginBottom: 24
};

const progressBarFillStyle = {
  height: '100%',
  background: 'var(--accent-primary)',
  borderRadius: 'var(--radius-full)',
  transition: 'width 0.3s ease-out'
};

const cardStyle = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-sm)',
  padding: '24px',
  boxShadow: 'var(--shadow-card)',
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  gap: 20
};

const questionTitleStyle = {
  fontSize: '18px',
  fontWeight: 800,
  color: 'var(--text-primary)',
  margin: 0,
  lineHeight: 1.35,
  letterSpacing: '-0.02em'
};

const optionsGridStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  width: '100%'
};

const optionCardStyle = {
  width: '100%',
  padding: '16px 20px',
  borderRadius: 'var(--radius-xs)',
  border: '1px solid var(--border-strong)',
  cursor: 'pointer',
  textAlign: 'left',
  transition: 'all 0.15s ease',
  outline: 'none',
  fontFamily: 'inherit',
  display: 'flex',
  alignItems: 'center'
};

const optionTextStyle = {
  fontSize: '14px',
  fontWeight: 700,
  color: 'var(--text-primary)'
};

const checkboxStyle = {
  width: 20,
  height: 20,
  borderRadius: 6,
  border: '2px solid var(--border-strong)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#FFFFFF',
  fontSize: '12px',
  fontWeight: 900,
  transition: 'all 0.15s ease'
};

const textareaStyle = {
  width: '100%',
  background: 'var(--bg-surface-elevated)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-xs)',
  color: 'var(--text-primary)',
  padding: '14px 16px',
  fontSize: '14px',
  outline: 'none',
  fontFamily: 'inherit',
  resize: 'none',
  lineHeight: 1.5,
  transition: 'border-color 0.15s ease'
};

const spinnerContainerStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 16,
  padding: '40px 0'
};

const spinStyle = {
  width: 40,
  height: 40,
  border: '3px solid var(--border-subtle)',
  borderTopColor: 'var(--accent-primary)',
  borderRadius: '50%',
  animation: 'spin 0.8s linear infinite'
};

const errorContainerStyle = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-sm)',
  padding: '32px 24px',
  boxShadow: 'var(--shadow-card)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
  width: '100%'
};

const errorIconStyle = {
  fontSize: '32px',
  marginBottom: 16
};

const errorTitleStyle = {
  fontSize: '18px',
  fontWeight: 800,
  margin: '0 0 8px 0',
  letterSpacing: '-0.02em'
};

const errorSubStyle = {
  fontSize: '13px',
  color: 'var(--text-secondary)',
  margin: 0,
  lineHeight: 1.5
};

const successCheckStyle = {
  width: 56,
  height: 56,
  borderRadius: '50%',
  background: 'var(--status-success)',
  color: '#FFFFFF',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '28px',
  fontWeight: 900,
  marginBottom: 20,
  boxShadow: '0 8px 24px rgba(16, 185, 129, 0.25)'
};
