import { Skeleton } from './Skeleton';

export function SkeletonPlaceCard({ visible = true }: { visible?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="sk-place border! border-border!"
      style={{
        minHeight: 180,
        background: 'var(--color-surface)',
        visibility: visible ? 'visible' : 'hidden',
      }}
    >
      <span className="sk-place__top">
        <Skeleton variant="circle" width={36} height={36} />
      </span>
      <span className="sk-place__text">
        <Skeleton variant="line" width={48} height={46} />
        <Skeleton variant="line" width="70%" height={22} />
        <Skeleton variant="line" width="90%" height={18} />
      </span>
    </div>
  );
}
