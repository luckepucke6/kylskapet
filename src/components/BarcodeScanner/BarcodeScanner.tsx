import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Button } from '../Button';
import { useFocusTrap } from '../../lib/useFocusTrap';

interface BarcodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

const CAMERA_ERROR =
  'Kameran kunde inte startas. Kontrollera behörigheten, eller skriv in streckkoden manuellt.';

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeSessionRef = useRef(0);
  const [cameraError, setCameraError] = useState(false);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [canSwitch, setCanSwitch] = useState(false);
  const [status, setStatus] = useState<'searching' | 'success' | 'failed'>('searching');
  // Håll senaste callback i en ref så att kameran inte startas om vid varje rendering.
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useFocusTrap(dialogRef, {
    focusFirst: true,
    onEscape: () => onCloseRef.current(),
  });

  useEffect(() => {
    const session = ++activeSessionRef.current;
    setStatus('searching');
    setCameraError(false);
    setCanSwitch(false);
    const hints = new Map([
      [
        DecodeHintType.POSSIBLE_FORMATS,
        [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
        ],
      ],
    ]);
    const reader = new BrowserMultiFormatReader(hints);
    let controls: Awaited<ReturnType<typeof reader.decodeFromConstraints>> | undefined;
    let disposed = false;
    let detected = false;
    // Efter 10 s utan träff: rött och tydlig text
    const failTimer = window.setTimeout(() => { if (!detected && !disposed) setStatus('failed'); }, 10_000);

    const stopCamera = () => {
      try {
        controls?.stop();
        if (activeSessionRef.current === session) {
          const stream = videoRef.current?.srcObject;
          if (stream instanceof MediaStream) {
            stream.getTracks().forEach((track) => track.stop());
          }
        }
      } catch {
        // Kameran kan redan vara stoppad.
      }
    };

    reader
      .decodeFromConstraints(
        {
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        videoRef.current!,
        (result) => {
          if (!result || detected || disposed) return;
          detected = true;
          window.clearTimeout(failTimer);
          stopCamera();
          setStatus('success');
          const code = result.getText();
          // Visa grön bekräftelse en kort stund innan skärmen stängs
          window.setTimeout(() => { if (!disposed) onDetectedRef.current(code); }, 700);
        },
      )
      .then((startedControls) => {
        controls = startedControls;
        // Stop a stream that finished starting after this effect was cleaned up.
        if (disposed || detected) stopCamera();
        if (!disposed && navigator.mediaDevices?.enumerateDevices) {
          void navigator.mediaDevices.enumerateDevices().then((devices) => {
            if (!disposed) setCanSwitch(devices.filter((device) => device.kind === 'videoinput').length > 1);
          }).catch(() => {
            if (!disposed) setCanSwitch(false);
          });
        }
      })
      .catch(() => {
        if (!disposed) { setCameraError(true); setStatus('failed'); }
      });

    return () => {
      disposed = true;
      window.clearTimeout(failTimer);
      stopCamera();
    };
  }, [facing]);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Streckkodsskanner"
      tabIndex={-1}
      data-modal-open="true"
      className={`sk-fade fixed inset-0 z-30 flex flex-col items-center justify-center p-5 ${
        status === 'success' ? 'bg-green-700/90' : status === 'failed' ? 'bg-red-700/90' : 'bg-ink/80'
      }`}
    >
      <video
        ref={videoRef}
        muted
        playsInline
        className="w-full max-w-md rounded-lg"
      />
      <p className="mt-4 text-center font-bold text-surface" role="status">
        {status === 'success'
          ? 'Klart! Koden lästes av.'
          : status === 'failed'
            ? 'Det gick inte att läsa koden. Håll kameran stadigt och nära, eller skriv in den manuellt.'
            : 'Rikta kameran mot streckkoden'}
      </p>
      {cameraError && <p role="alert" className="text-surface">{CAMERA_ERROR}</p>}
      {canSwitch && (
        <Button
          variant="secondary"
          className="mt-5"
          disabled={status === 'success'}
          onClick={() => setFacing((current) => current === 'environment' ? 'user' : 'environment')}
        >
          Byt kamera
        </Button>
      )}
      <Button variant="secondary" className="mt-5" onClick={onClose}>
        Avbryt
      </Button>
    </div>
  );
}
