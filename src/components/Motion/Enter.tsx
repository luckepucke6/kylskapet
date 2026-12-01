import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { enter, useReducedMotion } from '../../motion';

export function useEnter(index: number, delay = 0, enabled = true) {
  const reduced = useReducedMotion();
  if (!enabled) {
    return {
      initial: false,
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0 },
    };
  }
  return enter(index, Boolean(reduced), delay);
}

export function Enter({
  index,
  delay = 0,
  enabled = true,
  children,
  className,
  as = 'div',
}: {
  index: number;
  delay?: number;
  enabled?: boolean;
  children: ReactNode;
  className?: string;
  as?: 'div' | 'article';
}) {
  const entrance = useEnter(index, delay, enabled);
  if (as === 'article') {
    return <motion.article className={className} {...entrance}>{children}</motion.article>;
  }
  return (
    <motion.div className={className} {...entrance}>
      {children}
    </motion.div>
  );
}
