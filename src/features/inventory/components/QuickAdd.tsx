import { Icon } from '../../../icons';
import { useState } from 'react';
import { Button } from '../../../components/Button';

export function QuickAdd({ onAdd }: { onAdd: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);

  async function submit(value: string) {
    const cleaned = value.trim();
    if (!cleaned || adding) return;
    setAdding(true);
    try {
      await onAdd(cleaned);
      setText('');
    } catch {
      // Inmatningen behålls så att användaren kan försöka igen.
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="sk-quick-add">
      <form
        className="sk-input"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(text);
        }}
      >
        <Icon name="plus" />
        <input
          aria-label="Lägg till varor"
          placeholder="Lägg till… t.ex. mjölk, 6 ägg, pasta"
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={adding}
        />
        <Button type="submit" variant="icon" className="sk-btn--soft" aria-label="Lägg till varor" disabled={adding}>
          <Icon name="plus" />
        </Button>
      </form>
    </div>
  );
}
