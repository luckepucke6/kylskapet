import { Icon } from '../../icons';
import { useState } from 'react';
import { Button } from '../Button';

export interface QuickAddProps {
  onAdd: (text: string) => void;
  onScan?: () => void;
  frequentItems?: string[];
}

export function QuickAdd({ onAdd, onScan, frequentItems = [] }: QuickAddProps) {
  const [text, setText] = useState('');

  function submit(value: string) {
    const cleaned = value.trim();
    if (!cleaned) return;
    onAdd(cleaned);
    setText('');
  }

  return (
    <div className="sk-quick-add">
      <form
        className="sk-add-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit(text);
        }}
      >
        <input
          className="sk-add-form__input"
          aria-label="Lägg till varor"
          placeholder="Lägg till… t.ex. mjölk, 6 ägg, pasta"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <AddButton />
        {onScan && (
          <Button variant="icon" className="sk-btn--soft" aria-label="Scanna streckkod" onClick={onScan}>
            <Icon name="barcode" size={24} />
          </Button>
        )}
      </form>
      {frequentItems.length > 0 && (
        <div className="sk-quick-add__frequent" aria-label="Vanliga varor">
          {frequentItems.map((item) => (
            <button type="button" className="sk-quick-chip" key={item} onClick={() => submit(item)}>
              + {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AddButton() {
  return (
    <Button type="submit" variant="icon" className="sk-add-form__submit" aria-label="Lägg till på listan">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 4v16m-8-8h16"
          fill="none"
          stroke="var(--color-on-ink)"
          strokeWidth="2.6"
          strokeLinecap="butt"
          strokeLinejoin="miter"
        />
      </svg>
    </Button>
  );
}
