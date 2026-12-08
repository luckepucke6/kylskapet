import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { useShortcutBindings } from '../../components/KeyboardShortcuts/useShortcutBindings';
import {
  DEFAULT_SHORTCUT_BINDINGS,
  eventToBinding,
  formatShortcutBinding,
  getShortcutLabel,
  SHORTCUT_DEFINITIONS,
  type ShortcutId,
} from '../../lib/keyboardShortcuts';

export function ShortcutSettings() {
  const { bindings, setBinding, resetBindings } = useShortcutBindings();
  const [recordingId, setRecordingId] = useState<ShortcutId | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const isDefault = SHORTCUT_DEFINITIONS.every((def) => bindings[def.id] === DEFAULT_SHORTCUT_BINDINGS[def.id]);

  useEffect(() => {
    if (!recordingId) return;
    const targetId = recordingId;

    function onKeyDown(event: KeyboardEvent) {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === 'Escape') {
        setRecordingId(null);
        setStatusMessage(null);
        return;
      }

      const result = eventToBinding(event);
      if (result.ignored) return;
      if (result.error || !result.binding) {
        setStatusMessage({ text: result.error ?? 'Kunde inte använda den tangenten.', error: true });
        return;
      }

      const { movedFrom } = setBinding(targetId, result.binding);
      const formatted = formatShortcutBinding(result.binding);
      if (movedFrom) {
        setStatusMessage({
          text: `${formatted} sattes på ${getShortcutLabel(targetId)} (flyttad från ${getShortcutLabel(movedFrom)}).`,
        });
      } else {
        setStatusMessage({ text: `${getShortcutLabel(targetId)} använder nu ${formatted}.` });
      }
      setRecordingId(null);
    }

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingId, setBinding]);

  return (
    <section
      className="sk-card flex flex-col gap-4"
      aria-labelledby="settings-shortcuts"
      data-shortcut-recording={recordingId ? 'true' : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="sk-title-2" id="settings-shortcuts">Kortkommandon</h2>
        <Button
          type="button"
          variant="soft"
          disabled={isDefault}
          onClick={() => {
            setRecordingId(null);
            resetBindings();
            setStatusMessage({ text: 'Återställde alla kortkommandon till standard.' });
          }}
        >
          Återställ standard
        </Button>
      </div>
      <p className="sk-small m-0">
        Sparade på den här enheten. Välj <strong>Ändra</strong> och tryck valfri tangent eller kombination (Esc avbryter).
      </p>

      <ul className="m-0 flex list-none flex-col divide-y divide-border/60 p-0">
        {SHORTCUT_DEFINITIONS.map((def) => {
          const current = bindings[def.id];
          const isRecording = recordingId === def.id;
          return (
            <li key={def.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span className="font-medium text-ink">{def.label}</span>
              <div className="flex items-center gap-2">
                <kbd className="min-w-14 rounded bg-surface px-2.5 py-1 text-center text-sm font-bold text-ink shadow-sm">
                  {isRecording ? 'Tryck tangent…' : formatShortcutBinding(current)}
                </kbd>
                <Button
                  type="button"
                  variant={isRecording ? 'primary' : 'soft'}
                  onClick={() => {
                    setStatusMessage(null);
                    setRecordingId((prev) => (prev === def.id ? null : def.id));
                  }}
                >
                  {isRecording ? 'Avbryt' : 'Ändra'}
                </Button>
                {current !== null && !isRecording && (
                  <Button
                    type="button"
                    variant="soft"
                    aria-label={`Rensa genväg för ${def.label}`}
                    onClick={() => {
                      setBinding(def.id, null);
                      setStatusMessage({ text: `Rensade genväg för ${def.label}.` });
                    }}
                  >
                    Rensa
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {statusMessage && (
        <p
          role={statusMessage.error ? 'alert' : 'status'}
          className={statusMessage.error ? 'sk-small m-0 text-status-expired' : 'sk-pill sk-pill--ok self-start'}
        >
          {statusMessage.text}
        </p>
      )}
    </section>
  );
}
