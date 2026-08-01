import React from 'react';

// ─── Skill Star Ratings ───────────────────────────────────────────────────────
export function renderSkillStars(rating = 0) {
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    stars.push(
      <svg
        key={i}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill={i <= rating ? 'var(--accent-primary)' : 'none'}
        stroke="var(--accent-primary)"
        strokeWidth="2"
        style={{ marginRight: 2 }}
      >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {stars}
      <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
        ({rating}/5)
      </span>
    </div>
  );
}

// ─── Performance Trend Sparkline SVG ─────────────────────────────────────────
export function renderTrendSparkline(trend = []) {
  if (!trend || trend.length < 2) {
    return (
      <div style={{ padding: '20px', fontSize: '11px', color: 'var(--text-tertiary)' }}>
        Submit daily performances to log trend data.
      </div>
    );
  }

  const W = 300;
  const H = 80;
  const PAD = 12;

  const values = trend.map(d => Number(d.score ?? d.value ?? d ?? 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const xStep = (W - PAD * 2) / (values.length - 1);
  const toX = i => PAD + i * xStep;
  const toY = v => H - PAD - ((v - min) / range) * (H - PAD * 2);

  const path = values
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)},${toY(v).toFixed(1)}`)
    .join(' ');

  const areaPath = `${path} L ${toX(values.length - 1).toFixed(1)},${H} L ${toX(0).toFixed(1)},${H} Z`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', maxWidth: '100%', height: 'auto', display: 'block', minWidth: 0 }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#sparkGrad)" />
      <path d={path} fill="none" stroke="var(--accent-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {values.map((v, i) => (
        <g key={i}>
          <circle cx={toX(i)} cy={toY(v)} r="3.5" fill="var(--accent-primary)" />
          <text
            x={toX(i)}
            y={toY(v) - 7}
            textAnchor="middle"
            fontSize="8"
            fill="var(--text-secondary)"
            fontWeight="700"
          >
            {v}%
          </text>
        </g>
      ))}
    </svg>
  );
}
