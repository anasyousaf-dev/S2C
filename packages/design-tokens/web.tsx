import React, { useState, useEffect } from 'react';
import { light, dark, tone } from './index';
import { Moon, Sun } from 'lucide-react';
export function Appearance() {
  const [night, set] = useState(() =>
    localStorage.theme
      ? localStorage.theme === 'Dark'
      : matchMedia('(prefers-color-scheme:dark)').matches,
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
      {night ? <Sun /> : <Moon />}
    </button>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" width="40" height="40" alt="" />
      S2C
    </div>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className="badge" style={{ color: 'var(--' + tone(value) + ')' }}>
      {value}
    </span>
  );
}
export function DemoMap({
  operations = false,
  progress = 0.55,
}: {
  operations?: boolean;
  progress?: number;
}) {
  const [zoom, set] = useState(false);
  return (
    <div className="map">
      <svg
        role="img"
        aria-label="Simulated Lahore route from Gulberg to Model Town"
        viewBox={zoom ? '120 55 360 190' : '0 0 600 300'}
        width="100%"
      >
        <defs>
          <pattern
            width="65"
            height="46"
            patternUnits="userSpaceOnUse"
            id="blocks"
            patternTransform="rotate(-23)"
          >
            <rect
              width="65"
              height="46"
              fill="var(--secondary)"
              stroke="var(--surface)"
              strokeWidth="6"
            />
            <path
              d="M0 23H65 M22 0V46 M44 0V46"
              stroke="var(--surface)"
              strokeWidth="2"
            />
          </pattern>
        </defs>
        <rect width="600" height="300" fill="url(#blocks)" />
        <path
          d="M0 225L130 167L150 215L45 289Z M391 0L447 27L390 88L348 40Z M510 245L600 208V300H540Z"
          fill="var(--accent)"
          opacity=".14"
        />
        <path
          d="M-10 40L107 111L318 22L503 255L620 200 M80 300L214 180L400 112L600 140 M255 0L310 300"
          fill="none"
          stroke="var(--surface)"
          strokeWidth="12"
        />
        <path
          d="M0 290Q325 175 600 40"
          fill="none"
          stroke="var(--info)"
          opacity=".28"
          strokeWidth="9"
        />
        <path
          d="M115 96L212 57L273 153L330 130L408 226L478 199"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        {[
          [115, 96],
          [478, 199],
          ...(operations
            ? [
                [250, 216],
                [301, 82],
                [402, 136],
                [180, 159],
                [344, 240],
              ]
            : []),
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i < 2 ? 10 : 7}
            fill={i === 1 ? 'var(--warning)' : 'var(--accent)'}
            stroke="var(--surface)"
            strokeWidth="3"
          />
        ))}
        <g
          fill="var(--text)"
          fontSize="22"
          fontWeight="700"
          stroke="var(--surface)"
          strokeWidth="5"
          paintOrder="stroke"
        >
          <text x="58" y="65">
            Gulberg
          </text>
          <text x="416" y="172">
            Model Town
          </text>
        </g>
        <g
          transform={
            'translate(' +
            (273 + 57 * progress) +
            ' ' +
            (153 - 23 * progress) +
            ')'
          }
        >
          <circle r="40" fill="var(--accent)" opacity=".16" />
          <circle r="25" fill="var(--navy)" stroke="white" strokeWidth="3" />
          <path
            d="M-9 7L0 -12L9 7L0 3Z"
            fill="var(--mint)"
            transform="rotate(63)"
          />
        </g>
      </svg>
      <button onClick={() => set(!zoom)}>
        {zoom ? 'Recenter' : 'Zoom in'}
      </button>
      <small>Simulated route</small>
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
      <main>
        <h1>Page unavailable</h1>
        <button onClick={() => location.reload()}>Retry</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
