import type { CSSProperties } from 'react';
import { iconBodies } from './iconBodies';

export type IconName = keyof typeof iconBodies;

export interface IconProps {
  name: IconName;
  /** Storlek i px. Standard 22 (samma som .sk-i i designsystemet). */
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** Egna ikoner (24×24, fyllda, tvåtonade). Okänt namn ger ikonen "other". */
export function Icon({ name, size = 22, className = '', style }: IconProps) {
  const body = iconBodies[name] ?? iconBodies.other;
  return (
    <i
      className={`sk-i ${className}`.trim()}
      style={{ fontSize: size, ...style }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        fill="currentColor"
        dangerouslySetInnerHTML={{ __html: body }}
      />
    </i>
  );
}
