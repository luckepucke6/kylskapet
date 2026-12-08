import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../icons';
import { useWakeLock } from '../../lib/useWakeLock';

interface CookingModeModalProps {
  title: string;
  meta?: string;
  ingredients: ReactNode;
  steps: string[];
  onClose: () => void;
}

export function CookingModeModal({ title, meta, ingredients, steps, onClose }: CookingModeModalProps) {
  const [doneSteps, setDoneSteps] = useState<Set<number>>(() => new Set());
  const { active: wakeLockActive } = useWakeLock(true);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function toggleStep(index: number) {
    setDoneSteps((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto bg-bg p-5 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cooking-mode-title"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
          <div className="flex flex-col gap-1">
            <h2 id="cooking-mode-title" className="sk-title-1">{title}</h2>
            <div className="flex flex-wrap items-center gap-2">
              {meta && <span className="sk-small">{meta}</span>}
              <span className="sk-pill">
                {wakeLockActive ? 'Skärm vaken' : 'Tips: stäng av autolås i iPad-inställningar'}
              </span>
            </div>
          </div>
          <Button variant="secondary" className="min-h-12 px-5 text-base" onClick={onClose}>
            Stäng matlagningsläge
          </Button>
        </header>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
          <section
            aria-label="Ingredienser"
            className="sk-card flex flex-col gap-3 text-lg leading-relaxed md:col-span-5"
          >
            <h3 className="sk-title-2">Ingredienser</h3>
            {ingredients}
          </section>

          <section aria-label="Tillagningssteg" className="flex flex-col gap-3 md:col-span-7">
            <h3 className="sk-title-2">Gör så här</h3>
            {steps.length ? (
              <ol className="flex list-none flex-col gap-3 p-0">
                {steps.map((step, index) => {
                  const done = doneSteps.has(index);
                  return (
                    <li key={`${index}-${step}`}>
                      <button
                        type="button"
                        aria-pressed={done}
                        onClick={() => toggleStep(index)}
                        className={`flex min-h-14 w-full items-start gap-4 rounded-lg p-4 text-left text-lg leading-relaxed transition-colors ${
                          done
                            ? 'bg-status-ok-bg/60 text-ink-muted line-through'
                            : 'bg-surface text-ink shadow-card'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                            done ? 'bg-status-ok text-surface' : 'bg-surface-muted text-ink'
                          }`}
                          aria-hidden="true"
                        >
                          {done ? <Icon name="check" /> : index + 1}
                        </span>
                        <span className="flex-1">{step}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="sk-small">Inga steg angivna.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
