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
        className="sk-input"
        onSubmit={(event) => {
          event.preventDefault();
          submit(text);
        }}
      >
        <Icon name="plus" />
        <input
          aria-label="Lägg till varor"
          placeholder="Lägg till… t.ex. mjölk, 6 ägg, pasta"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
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
