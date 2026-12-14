import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import { useBarcodeInput } from '../../lib/useBarcodeInput';

export type BarcodeReceiver = (barcode: string) => void;

interface BarcodeInputValue {
  register: (receiver: BarcodeReceiver) => () => void;
}

interface BarcodeInputProviderProps {
  children: ReactNode;
  enabled?: boolean;
  onFallbackScan?: BarcodeReceiver;
}

const BarcodeInputContext = createContext<BarcodeInputValue | null>(null);

export function BarcodeInputProvider({ children, enabled = true, onFallbackScan }: BarcodeInputProviderProps) {
  const receivers = useRef<{ receiver: BarcodeReceiver }[]>([]);

  const register = useCallback((receiver: BarcodeReceiver) => {
    const entry = { receiver };
    receivers.current.push(entry);

    return () => {
      const index = receivers.current.indexOf(entry);
      if (index >= 0) receivers.current.splice(index, 1);
    };
  }, []);

  useBarcodeInput({
    enabled,
    onScan(barcode) {
      // Snabbkollen kan anslutas här via onFallbackScan när ingen vy tar emot koden.
      const receiver = receivers.current.at(-1)?.receiver ?? onFallbackScan;
      receiver?.(barcode);
    },
  });

  return <BarcodeInputContext.Provider value={{ register }}>{children}</BarcodeInputContext.Provider>;
}

export function useBarcodeReceiver(): BarcodeInputValue {
  const context = useContext(BarcodeInputContext);
  if (!context) throw new Error('useBarcodeReceiver måste användas inom BarcodeInputProvider');
  return context;
}

export function useOptionalBarcodeReceiver(): BarcodeInputValue | null {
  return useContext(BarcodeInputContext);
}
