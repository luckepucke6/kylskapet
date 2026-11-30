import { useId } from 'react';
import type { Level } from '../../lib/levels';
import { getLevelLabel } from '../../lib/levels';

export interface LevelIndicatorProps {
  level: Level;
  onLevelChange: (level: Level) => void;
  large?: boolean;
  className?: string;
}

export function LevelIndicator({
  level,
  onLevelChange,
  large = false,
  className = '',
}: LevelIndicatorProps) {
  const labelId = useId();

  function chooseLevel(segment: number) {
    onLevelChange(level === segment ? (segment - 1) as Level : segment as Level);
  }

  return (
    <div className={`sk-level ${className}`.trim()}>
      <div
        className={`sk-seg${large ? ' sk-seg--large' : ''}`}
        role="group"
        aria-label="Ändra nivå"
        aria-describedby={labelId}
      >
        {[1, 2, 3, 4].map((segment) => (
          <button
            key={segment}
            type="button"
            aria-label={`Sätt nivå ${getLevelLabel(segment as Level)}`}
            aria-pressed={level >= segment}
            onClick={() => chooseLevel(segment)}
          >
            <span className={level >= segment ? 'on' : ''} />
          </button>
        ))}
      </div>
      <span className="sk-small sk-level__label" id={labelId}>
        {getLevelLabel(level)}
      </span>
    </div>
  );
}
