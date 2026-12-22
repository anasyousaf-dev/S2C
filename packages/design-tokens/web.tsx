import React, { useState, useEffect } from 'react';
import { light, dark, tone } from './index';
import { Moon, Sun, AlertCircle, Inbox } from 'lucide-react';

export function Appearance() {
  const [night, set] = useState(() =>
    localStorage.theme
      ? localStorage.theme === 'Dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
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
              fill="var(--onPrimary)"
              d="M50 2L74 15L28 36C19 40 20 53 31 54L66 57L18 80L6 73V27Z"
            />
            <path
              fill="var(--primarySoft)"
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
          style={{ width: 85 - (i % 3) * 15 + '%' }}
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  imageSrc,
  imageAlt,
  action,
}: {
  title: string;
  description?: string;
  imageSrc?: string;
  imageAlt?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      {imageSrc ? (
        <img
          src={imageSrc}
          alt={imageAlt || title}
          style={{
            width: 140,
            height: 110,
            objectFit: 'cover',
            borderRadius: 16,
            border: '1px solid var(--border)',
          }}
        />
      ) : (
        <div className="icon-chip">
          <Inbox size={20} />
        </div>
      )}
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
    { name: 'Gulberg', x: 118, y: 58, labelX: 130, labelY: 63 },
    { name: 'DHA', x: 356, y: 68, labelX: 368, labelY: 73 },
    { name: 'Johar Town', x: 64, y: 214, labelX: 76, labelY: 219 },
    { name: 'Model Town', x: 352, y: 236, labelX: 364, labelY: 241 },
  ];
  const hub = { x: 246, y: 146 };
  return (
    <div className="map">
      <svg
        role="img"
        aria-label="Lahore zone map with active routes for Gulberg, DHA, Johar Town, and Model Town"
        viewBox="0 0 460 280"
        width="100%"
        style={{ display: 'block' }}
      >
        {/* Warm sand map background */}
        <rect width="460" height="280" fill="var(--mapBg)" />
        {/* Warm urban blocks */}
        <g fill="var(--mapBlock)">
          <rect x="18" y="16" width="84" height="58" rx="6" />
          <rect x="142" y="18" width="90" height="54" rx="6" />
          <rect x="278" y="18" width="96" height="56" rx="6" />
          <rect x="20" y="106" width="82" height="62" rx="6" />
          <rect x="342" y="112" width="96" height="68" rx="6" />
          <rect x="136" y="198" width="88" height="60" rx="6" />
          <rect x="266" y="198" width="76" height="62" rx="6" />
        </g>
        {/* Sage parks */}
        <g fill="var(--mapPark)">
          <path d="M126 108 L184 102 L192 152 L134 162 Z" />
          <path d="M388 18 L448 18 L448 84 L402 88 Z" />
          <path d="M16 202 L82 192 L92 262 L18 264 Z" />
        </g>
        {/* Soft blue Lahore canal / river ribbon */}
        <path
          d="M-10 250 Q140 185 256 146 T472 34"
          fill="none"
          stroke="var(--mapRiver)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {/* Crisp white road network & ring roads */}
        <g stroke="var(--mapRoad)" fill="none" strokeWidth="3.5">
          <path d="M0 44H460 M0 94H460 M0 146H460 M0 198H460 M0 244H460" />
          <path d="M52 0V280 M122 0V280 M194 0V280 M256 0V280 M326 0V280 M398 0V280" />
        </g>
        <g stroke="var(--mapRoad)" fill="none" strokeWidth="6">
          <circle cx={hub.x} cy={hub.y} r="44" />
          <circle cx={hub.x} cy={hub.y} r="90" />
          <path d="M18 16L432 268 M40 264L420 20" />
        </g>
        {/* Orange active routes */}
        <g
          stroke="var(--primary)"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M118 58 L206 118 L246 146" />
          <path d="M118 58 L192 154 L246 146" />
          <path d="M356 68 L280 124 L246 146" />
          <path d="M356 68 L314 156" />
          <path d="M64 214 L180 172 L246 146" />
          <path d="M352 236 L308 194 L246 146" />
        </g>
        {/* Hub + intermediate stop dots */}
        {[
          [206, 118],
          [192, 154],
          [246, 146],
          [180, 172],
          [314, 156],
          [308, 194],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === 2 ? 6 : 4}
            fill={i === 2 ? 'var(--blackCard)' : 'var(--primary)'}
            stroke="var(--white)"
            strokeWidth="1.5"
          />
        ))}
        {/* Zone markers and labels */}
        {zones.map((z) => (
          <g key={z.name}>
            <circle
              cx={z.x}
              cy={z.y}
              r="7"
              fill="var(--primary)"
              stroke="var(--white)"
              strokeWidth="2.5"
            />
            <text
              x={z.labelX}
              y={z.labelY}
              fill="var(--text)"
              fontSize="13"
              fontWeight="700"
              stroke="var(--mapBg)"
              strokeWidth="3.5"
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
              height: 3,
              background: 'var(--primary)',
              display: 'inline-block',
              borderRadius: 2,
            }}
          />
          Active route
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              background: 'var(--primary)',
              display: 'inline-block',
              borderRadius: 999,
            }}
          />
          Zone
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              background: 'var(--blackCard)',
              display: 'inline-block',
              borderRadius: 999,
            }}
          />
          Dispatch hub
        </span>
      </div>
    </div>
  );
}

export function DemoMap({
  operations = false,
  progress = 0.58,
}: {
  operations?: boolean;
  progress?: number;
}) {
  if (operations) return <LahoreZonesMap />;
  const riderX = 115 + (478 - 115) * progress;
  const riderY = 210 - 120 * progress;
  const stops = [
    { n: '1', x: 115, y: 210, done: true },
    { n: '2', x: 280, y: 152, next: true },
    { n: '3', x: 478, y: 90, upcoming: true },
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
        <rect width="600" height="280" fill="var(--mapBg)" />
        <g fill="var(--mapBlock)">
          <rect x="24" y="20" width="110" height="72" rx="8" />
          <rect x="190" y="22" width="124" height="68" rx="8" />
          <rect x="448" y="156" width="124" height="86" rx="8" />
          <rect x="26" y="160" width="96" height="88" rx="8" />
        </g>
        <g fill="var(--mapPark)">
          <path d="M352 24 L434 18 L442 78 L360 88 Z" />
          <path d="M188 188 L292 178 L302 256 L196 262 Z" />
        </g>
        <path
          d="M-10 264 Q240 205 610 116"
          fill="none"
          stroke="var(--mapRiver)"
          strokeWidth="12"
        />
        <g stroke="var(--mapRoad)" fill="none" strokeWidth="6">
          <path d="M-10 60L610 60 M-10 140L610 140 M-10 220L610 220" />
          <path d="M90 0L140 280 M240 0L290 280 M410 0L370 280 M520 0L560 280" />
          <path d="M30 270L570 30" strokeWidth="9" />
        </g>
        <path
          d="M115 210 L280 152 L478 90"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {stops.map((s) => (
          <g key={s.n}>
            {s.next && (
              <circle
                cx={s.x}
                cy={s.y}
                r="24"
                fill="var(--primary)"
                opacity="0.2"
              />
            )}
            <circle
              cx={s.x}
              cy={s.y}
              r="14"
              fill={
                s.done
                  ? 'var(--success)'
                  : s.upcoming
                    ? 'var(--card)'
                    : 'var(--primary)'
              }
              stroke={s.upcoming ? 'var(--primary)' : 'var(--white)'}
              strokeWidth="2.5"
            />
            <text
              x={s.x}
              y={s.y + 4.5}
              textAnchor="middle"
              fill={s.upcoming ? 'var(--primary)' : 'var(--white)'}
              fontSize="12"
              fontWeight="700"
            >
              {s.done ? '✓' : s.n}
            </text>
          </g>
        ))}
        <g transform={'translate(' + riderX + ' ' + riderY + ')'}>
          <circle r="18" fill="var(--primary)" opacity="0.2" />
          <circle
            r="9"
            fill="var(--blackCard)"
            stroke="var(--white)"
            strokeWidth="2.5"
          />
        </g>
        <g
          fill="var(--text)"
          fontSize="14"
          fontWeight="700"
          stroke="var(--mapBg)"
          strokeWidth="4"
          paintOrder="stroke"
        >
          <text x="86" y="244">
            Gulberg
          </text>
          <text x="442" y="66">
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
