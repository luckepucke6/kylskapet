import type { CSSProperties } from 'react';

export type SkeletonVariant = 'line' | 'circle' | 'block';

export function Skeleton({
  variant = 'block',
  width,
  height,
  className = '',
  style,
  visible = true,
}: {
  variant?: SkeletonVariant;
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  className?: string;
  style?: CSSProperties;
  visible?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`sk-skel${variant === 'block' ? '' : ` sk-skel--${variant}`}${className ? ` ${className}` : ''}`}
      style={{ display: 'block', width, height, visibility: visible ? 'visible' : 'hidden', ...style }}
    />
  );
}
