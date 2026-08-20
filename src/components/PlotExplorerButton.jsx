import React from 'react';

const PROPERTY_EXPLORER_URL = 'https://nova-property-explorer.onrender.com/';

export function PlotMapIcon({ size = 13, className = "" }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2.2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
      className={className}
      style={{ flexShrink: 0 }}
    >
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </svg>
  );
}

export function ExternalArrowIcon({ size = 11 }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2.4" 
      strokeLinecap="round" 
      strokeLinejoin="round"
      style={{ opacity: 0.65, flexShrink: 0 }}
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

/**
 * PlotExplorerButton
 * ──────────────────
 * Compact, native-feeling quick access button for Nova Property Explorer.
 * Matches standard dashboard button metrics (height, typography, spacing).
 */
export default function PlotExplorerButton({ 
  label = 'Plot Explorer',
  className = '',
  style = {} 
}) {
  return (
    <a
      href={PROPERTY_EXPLORER_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`plot-explorer-btn ${className}`}
      title="Open Nova Property Explorer in a new tab"
      style={style}
    >
      <span className="plot-explorer-btn__icon">
        <PlotMapIcon size={13} />
      </span>
      <span className="plot-explorer-btn__text">{label}</span>
      <ExternalArrowIcon size={11} />
    </a>
  );
}
