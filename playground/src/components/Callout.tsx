import { useRef } from 'react';
import type { ReactNode } from 'react';

export interface CalloutProps {
  type?: string;
  children?: ReactNode;
}

export function Callout({ type = 'info', children }: CalloutProps) {
  const rendersRef = useRef(0);
  rendersRef.current += 1;

  return (
    <div className={`callout callout--${type}`}>
      <span className="render-badge">Renders: {rendersRef.current}</span>
      <span className="callout__icon">ℹ️</span>
      <div className="callout__body">{children}</div>
    </div>
  );
}
