import { Skeleton } from './Skeleton';

export function SkeletonRow({
  visible = true,
  storeMode = false,
}: {
  visible?: boolean;
  storeMode?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`sk-shopping-row${storeMode ? ' sk-shopping-row--store' : ''}`}
      style={{ visibility: visible ? 'visible' : 'hidden' }}
    >
      <span className={`grid ${storeMode ? 'h-14 w-14' : 'h-11 w-11'} flex-none place-items-center`}>
        <Skeleton variant="circle" width={storeMode ? 40 : 28} height={storeMode ? 40 : 28} />
      </span>
      <span className="sk-shopping-row__text flex flex-col gap-1">
        <Skeleton variant="line" width="58%" height={20} />
        <Skeleton variant="line" width="76%" height={16} />
      </span>
      <Skeleton variant="circle" width={44} height={44} />
    </div>
  );
}
