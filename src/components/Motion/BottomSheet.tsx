import type { PointerEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { motion, useDragControls } from 'motion/react';
import { duration, ease, useReducedMotion } from '../../motion';
import { useFocusTrap } from '../../lib/useFocusTrap';

export function BottomSheet({
  children,
  onClose,
  label,
  scanThrough = false,
  locked = false,
}: {
  children: ReactNode | ((requestClose: () => void) => ReactNode);
  onClose: () => void;
  label: string;
  // Släpper igenom streckkodsskanning medan arket är översta modalen.
  scanThrough?: boolean;
  // Låst ark ignorerar Escape, scrim-klick och svep (t.ex. medan ett anrop pågår).
  locked?: boolean;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const dragControls = useDragControls();
  const reduced = useReducedMotion();
  const [closing, setClosing] = useState(false);

  function closeSheet() {
    if (locked) return;
    if (!closing) setClosing(true);
  }

  useFocusTrap(sheetRef, { onEscape: closeSheet });

  // Scroll-lås på body medan arket är öppet.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!reduced && !locked) dragControls.start(event);
  }

  return (
    <div className="fixed inset-0 z-30">
      <motion.button
        type="button"
        tabIndex={-1}
        className="absolute inset-0 h-full w-full bg-ink/35"
        aria-label="Stäng"
        initial={{ opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: closing ? duration.back : duration.slow, ease: closing ? ease.in : ease.out }}
        onClick={closeSheet}
      />
      <motion.section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        data-scan-through={scanThrough || undefined}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 max-h-[100dvh] overflow-y-auto rounded-t-md border border-border bg-surface px-5 pb-8 pt-0 outline-none"
        drag={reduced || locked ? false : 'y'}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        dragMomentum={false}
        dragSnapToOrigin
        initial={{ opacity: 0, y: reduced ? 0 : '100%' }}
        animate={{ opacity: closing ? 0 : 1, y: closing && !reduced ? '100%' : 0 }}
        transition={{ duration: closing ? duration.back : duration.slow, ease: closing ? ease.in : ease.out }}
        onAnimationComplete={() => {
          if (closing) onClose();
        }}
        onDragEnd={(_, info) => {
          // Stäng vid snabbt svep nedåt eller när arket dragits ett kvarts steg; annars fjädrar det tillbaka.
          const height = sheetRef.current?.offsetHeight ?? 0;
          if (info.velocity.y > 500 || info.offset.y > height * 0.25) closeSheet();
        }}
      >
        {/* Hela arkets topp är dragyta, inte bara handtaget. */}
        <div
          className="flex h-11 cursor-grab items-center justify-center active:cursor-grabbing"
          style={{ touchAction: 'none' }}
          role="presentation"
          onPointerDown={startDrag}
        >
          <div className="h-1 w-10 rounded-sm bg-ink-muted" />
        </div>
        <div className="pt-1">{typeof children === 'function' ? children(closeSheet) : children}</div>
      </motion.section>
    </div>
  );
}
