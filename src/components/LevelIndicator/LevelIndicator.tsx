import { useId } from 'react';
import { displayLevel, getLevelLabel, levelChoices, type Level, type LevelChoice } from '../../lib/levels';

export interface LevelIndicatorProps {
  level: Level;
  onLevelChange: (level: LevelChoice) => void;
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

  const current = displayLevel(level);

  return (
    <div className={`sk-level ${className}`.trim()}>
      <div
        className={`sk-seg${large ? ' sk-seg--large' : ''}`}
        role="group"
        aria-label="Ändra nivå"
        aria-describedby={labelId}
      >
        {[...levelChoices].reverse().map((segment) => (
          <button
            key={segment}
            type="button"
            aria-label={`Sätt nivå ${getLevelLabel(segment)}`}
            aria-pressed={current === segment}
            onClick={() => onLevelChange(segment)}
          >
            <span className={current >= segment ? 'on' : ''} />
          </button>
        ))}
      </div>
      <span className="sk-small sk-level__label" id={labelId}>
        {getLevelLabel(level)}
      </span>
    </div>
  );
}
