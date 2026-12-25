import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmToast } from '../components/ConfirmToast';

interface Confirmation {
  text: string;
  undo?: () => Promise<void> | void;
  action?: { label: string; run: () => Promise<void> | void };
}

type Confirm = (confirmation: Confirmation) => void;

const ConfirmContext = createContext<{
  confirm: Confirm;
  setOutlet?: (element: HTMLDivElement | null) => void;
}>({ confirm: () => undefined });

export function useConfirm(): Confirm {
  return useContext(ConfirmContext).confirm;
}

// Ett öppet bottenark kan hålla Ångra inom sin fokusfälla.
export function useConfirmOutlet() {
  return useContext(ConfirmContext).setOutlet;
}

interface Notice extends Confirmation {
  version: number;
  failed?: boolean;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [outlet, setOutlet] = useState<HTMLDivElement | null>(null);
  const version = useRef(0);

  const confirm = useCallback<Confirm>((confirmation) => {
    setNotice({ ...confirmation, version: ++version.current });
  }, []);

  useEffect(() => {
    if (!notice) return;
    // Med knapp (Ångra eller annan) hinner man trycka i 8 s, annars räcker 2,5 s
    const override = (window as unknown as { __confirmMs?: number }).__confirmMs;
    const delay = notice.action ? 8000 : override ?? (notice.undo ? 8000 : 2500);
    const timer = window.setTimeout(() => setNotice((current) => current === notice ? null : current), delay);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function undo() {
    if (!notice?.undo || notice.version !== version.current) return;
    const undoVersion = ++version.current;
    setNotice(null);
    try {
      await notice.undo();
    } catch {
      // Ett sent fel får inte ersätta en nyare kvittens.
      if (undoVersion === version.current) {
        setNotice({ version: undoVersion, text: 'Det gick inte att ångra.', failed: true });
      }
    }
  }

  async function runAction() {
    const action = notice?.action;
    if (!action) return;
    setNotice(null);
    try {
      await action.run();
    } catch {
      setNotice({ version: ++version.current, text: 'Det gick inte.', failed: true });
    }
  }

  const toast = createElement(ConfirmToast, {
    action: notice?.action ? { label: notice.action.label, onRun: () => void runAction() } : undefined,
    text: notice?.text,
    failed: notice?.failed,
    onUndo: notice?.undo ? () => void undo() : undefined,
  });
  return createElement(
    ConfirmContext.Provider,
    { value: { confirm, setOutlet } },
    children,
    outlet ? createPortal(toast, outlet) : toast,
  );
}
