import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { motion, useDragControls } from 'motion/react';
import { duration, ease, useReducedMotion } from '../../motion';

// Alla element som kan få fokus (för fokusfällan).
const focusableSelector =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function BottomSheet({
  children,
  onClose,
  label,
}: {
  children: ReactNode | ((requestClose: () => void) => ReactNode);
  onClose: () => void;
  label: string;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const dragControls = useDragControls();
  const reduced = useReducedMotion();
  const [closing, setClosing] = useState(false);

  function closeSheet() {
    if (!closing) setClosing(true);
  }

  // Scroll-lås på body, flytta fokus in i arket och återställ fokus vid stängning.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  // Escape stänger; Tab hålls inne i arket.
  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeSheet();
      return;
    }
    if (event.key !== 'Tab') return;
    const nodes = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
    if (!nodes.length) {
      event.preventDefault();
      return;
    }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === sheetRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!reduced) dragControls.start(event);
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
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="absolute inset-x-0 bottom-0 max-h-[100dvh] overflow-y-auto rounded-t-xl bg-bg px-5 pb-8 pt-0 shadow-card outline-none"
        drag={reduced ? false : 'y'}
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
          className="flex h-8 cursor-grab items-center justify-center active:cursor-grabbing"
          style={{ touchAction: 'none' }}
          role="presentation"
          onPointerDown={startDrag}
        >
          <div className="h-[5px] w-10 rounded-pill bg-border" />
        </div>
        <div className="pt-1">{typeof children === 'function' ? children(closeSheet) : children}</div>
      </motion.section>
    </div>
  );
}
