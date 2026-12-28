import { useRef, useState } from 'react';

export interface MetricsCardProps {
  revenue: number;
  growth: number;
  currency: string;
}

const MONTHS = [42, 55, 48, 66, 72, 64, 78, 85];

export function MetricsCard({ revenue, growth, currency }: MetricsCardProps) {
  const rendersRef = useRef(0);
  rendersRef.current += 1;

  const [showBreakdown, setShowBreakdown] = useState(false);

  return (
    <div className="widget widget--metrics">
      <span className="render-badge">Renders: {rendersRef.current}</span>
      <div className="widget__head">
        <span className="widget__label">Revenue · Q4</span>
        <span className={`delta ${growth >= 0 ? 'delta--up' : 'delta--down'}`}>
          {growth >= 0 ? '▲' : '▼'} {Math.abs(growth).toFixed(1)}%
        </span>
      </div>
      <div className="widget__value">
        {currency === 'USD' ? '$' : `${currency} `}
        {revenue.toLocaleString('en-US')}
      </div>
      <button
        type="button"
        className="widget__button"
        onClick={() => setShowBreakdown((value) => !value)}
      >
        {showBreakdown ? 'Скрыть разбивку по месяцам' : 'Показать разбивку по месяцам'}
      </button>
      {showBreakdown && (
        <div className="bars">
          {MONTHS.map((height, index) => (
            <div
              key={index}
              className="bars__bar"
              style={{ height: `${height}px` }}
              title={`M${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
