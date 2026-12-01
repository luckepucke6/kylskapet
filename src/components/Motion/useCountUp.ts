import { useEffect, useState } from 'react';
import { animate, useMotionValue } from 'motion/react';
import { duration, ease, useReducedMotion } from '../../motion';

export function useCountUp(value: number) {
  const reduced = useReducedMotion();
  const [count, setCount] = useState(reduced ? value : 0);
  const current = useMotionValue(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      current.set(value);
      setCount(value);
      return;
    }

    const controls = animate(current, [current.get(), value], {
      duration: duration.count,
      ease: ease.out,
      onUpdate: (next) => {
        setCount(Math.round(next));
      },
    });

    return () => controls.stop();
  }, [current, reduced, value]);

  return count;
}
