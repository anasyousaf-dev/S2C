import React, { useState, useEffect } from 'react';
import { light, dark, tone } from './index';
import { Moon, Sun, AlertCircle, Inbox } from 'lucide-react';

export function Appearance() {
  const [night, set] = useState(() => localStorage.theme === 'Dark');
  useEffect(() => {
    const root = document.documentElement;
    root.style.colorScheme = night ? 'dark' : 'light';
    for (const [key, v] of Object.entries(night ? dark : light))
      root.style.setProperty('--' + key, v);
  }, [night]);
  return (
    <button
      className="icon"
      type="button"
      aria-label="Switch appearance"
      onClick={() => {
        localStorage.theme = night ? 'Light' : 'Dark';
        set(!night);
      }}
    >
      {night ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function Brand({ subtitle }: { subtitle?: string }) {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 100 100">
          <g transform="translate(4 4) scale(0.92)">
            <path
              fill="#FFFFFF"
              d="M50 2L74 15L28 36C19 40 20 53 31 54L66 57L18 80L6 73V27Z"
            />
            <path
              fill="#EDE9FE"
              transform="rotate(180 50 50)"
              d="M50 2L74 15L28 36C19 40 20 53 31 54L66 57L18 80L6 73V27Z"
            />
          </g>
        </svg>
      </div>
      <div className="brand-copy">
        <strong>S2C</strong>
        {subtitle && <small>{subtitle}</small>}
      </div>
    </div>
  );
}

export function Status({ value }: { value: string }) {
  return <span className={'badge badge-' + tone(value)}>{value}</span>;
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="panel stack" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="skeleton-block"
          style={{ width: (85 - (i % 3) * 15) + '%' }}
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="icon-chip">
        <Inbox size={20} />
      </div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="error-state" role="alert">
      <div
        className="icon-chip"
        style={{ background: 'var(--dangerSoft)', color: 'var(--danger)' }}
      >
        <AlertCircle size={20} />
      </div>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="primary" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function LahoreZonesMap() {
  const zones = [
    { name: 'Gulberg', x: 118, y: 58, labelX: 128, labelY: 62 },
    { name: 'DHA', x: 354, y: 66, labelX: 364, labelY: 70 },
    { name: 'Johar Town', x: 64, y: 214, labelX: 74, labelY: 218 },
    { name: 'Model Town', x: 366, y: 236, labelX: 376, labelY: 240 },
  ];
  const hub = { x: 256, y: 146 };
  return (
    <div className="map" style={{ background: '#F3F4F6' }}>
      <svg
        role="img"
        aria-label="Lahore zone map with active routes for Gulberg, DHA, Johar Town, and Model Town"
        viewBox="0 0 460 280"
        width="100%"
        style={{ display: 'block' }}
      >
        <rect width="460" height="280" fill="#EBECEF" />
        {/* Flat street grid and ring roads */}
        <g stroke="#FFFFFF" fill="none" strokeWidth="3">
          <path d="M0 44H460 M0 94H460 M0 146H460 M0 198H460 M0 244H460" />
          <path d="M52 0V280 M122 0V280 M194 0V280 M256 0V280 M326 0V280 M398 0V280" />
        </g>
        <g stroke="#FFFFFF" fill="none" strokeWidth="5">
          <circle cx={hub.x} cy={hub.y} r="46" />
          <circle cx={hub.x} cy={hub.y} r="94" />
          <path d="M18 16L432 268 M40 264L420 20" />
        </g>
        {/* Violet active routes */}
        <g
          stroke="#7C3AED"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M118 58 L216 122 L256 146" />
          <path d="M118 58 L196 156 L256 146" />
          <path d="M354 66 L282 128 L256 146" />
          <path d="M354 66 L318 156" />
          <path d="M64 214 L188 172 L256 146" />
          <path d="M64 214 L186 164" />
          <path d="M366 236 L316 196 L256 146" />
          <path d="M256 146 Q292 142 292 162" />
        </g>
        {/* Intermediate stop dots */}
        {[
          [216, 122],
          [196, 156],
          [256, 146],
          [188, 172],
          [318, 156],
          [316, 196],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4" fill="#7C3AED" />
        ))}
        {/* Zone markers and labels */}
        {zones.map((z) => (
          <g key={z.name}>
            <circle
              cx={z.x}
              cy={z.y}
              r="5.5"
              fill="#7C3AED"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text
              x={z.labelX}
              y={z.labelY}
              fill="#111111"
              fontSize="13"
              fontWeight="600"
              stroke="#EBECEF"
              strokeWidth="3"
              paintOrder="stroke"
            >
              {z.name}
            </text>
          </g>
        ))}
      </svg>
      <div className="map-legend">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 14,
              height: 2.5,
              background: '#7C3AED',
              display: 'inline-block',
              borderRadius: 2,
            }}
          />
          Route
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 7,
              height: 7,
              background: '#7C3AED',
              display: 'inline-block',
              borderRadius: 999,
            }}
          />
          Zone
        </span>
      </div>
    </div>
  );
}

export function DemoMap({
  operations = false,
  progress = 0.55,
}: {
  operations?: boolean;
  progress?: number;
}) {
  if (operations) return <LahoreZonesMap />;
  const riderX = 115 + (478 - 115) * progress;
  const riderY = 210 - 120 * progress;
  const stops = [
    { n: '1', x: 115, y: 210 },
    { n: '2', x: 280, y: 152 },
    { n: '3', x: 478, y: 90 },
  ];
  return (
    <div className="map">
      <svg
        role="img"
        aria-label="Lahore delivery route from Gulberg to Model Town"
        viewBox="0 0 600 280"
        width="100%"
        style={{ display: 'block' }}
      >
        <rect width="600" height="280" fill="#E5E7EB" />
        <g stroke="#FFFFFF" fill="none" strokeWidth="6">
          <path d="M-10 60L610 60 M-10 140L610 140 M-10 220L610 220" />
          <path d="M90 0L140 280 M240 0L290 280 M410 0L370 280 M520 0L560 280" />
          <path d="M30 270L570 30" strokeWidth="9" />
        </g>
        <path
          d="M115 210 L280 152 L478 90"
          fill="none"
          stroke="#7C3AED"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {stops.map((s) => (
          <g key={s.n}>
            <circle
              cx={s.x}
              cy={s.y}
              r="14"
              fill="#7C3AED"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <text
              x={s.x}
              y={s.y + 4.5}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="12"
              fontWeight="700"
            >
              {s.n}
            </text>
          </g>
        ))}
        <g transform={'translate(' + riderX + ' ' + riderY + ')'}>
          <circle r="22" fill="#7C3AED" opacity="0.2" />
          <circle r="10" fill="#111111" stroke="#FFFFFF" strokeWidth="2.5" />
        </g>
        <g
          fill="#111111"
          fontSize="14"
          fontWeight="600"
          stroke="#E5E7EB"
          strokeWidth="4"
          paintOrder="stroke"
        >
          <text x="86" y="242">
            Gulberg
          </text>
          <text x="440" y="68">
            Model Town
          </text>
        </g>
      </svg>
    </div>
  );
}

export class Boundary extends React.Component<{ children: React.ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main style={{ maxWidth: 480, margin: '48px auto', padding: 20 }}>
        <ErrorState
          message="Page unavailable. Please reload to try again."
          onRetry={() => location.reload()}
        />
      </main>
    ) : (
      this.props.children
    );
  }
}
