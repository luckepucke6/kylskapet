import { Skeleton } from './Skeleton';

export function SkeletonCard({
  visible = true,
  lines = 3,
}: {
  visible?: boolean;
  lines?: number;
}) {
  return (
    <div
      aria-hidden="true"
      className="sk-card flex flex-col gap-4"
      style={{ visibility: visible ? 'visible' : 'hidden' }}
    >
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          variant="line"
          width={index === 0 ? '72%' : `${56 + ((index * 17) % 35)}%`}
          height={index === 0 ? 20 : 16}
        />
      ))}
    </div>
  );
}
