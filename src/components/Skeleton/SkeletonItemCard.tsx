import { Skeleton } from './Skeleton';

export function SkeletonItemCard({ visible = true }: { visible?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="sk-item"
      style={{ minHeight: 72, visibility: visible ? 'visible' : 'hidden' }}
    >
      <Skeleton variant="circle" width={44} height={44} />
      <span className="sk-item__text">
        <Skeleton variant="line" width="56%" height={18} />
        <Skeleton variant="line" width="78%" height={14} />
      </span>
      <Skeleton width={88} height={40} />
    </div>
  );
}
