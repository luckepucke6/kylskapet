import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Button } from '../Button';

interface BarcodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

const CAMERA_ERROR =
  'Kameran kunde inte startas. Kontrollera behörigheten, eller skriv in streckkoden manuellt.';

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeSessionRef = useRef(0);
  const [cameraError, setCameraError] = useState(false);
  // Håll senaste callback i en ref så att kameran inte startas om vid varje rendering.
  const onDetectedRef = useRef(onDetected);
  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    const session = ++activeSessionRef.current;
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
        { video: { facingMode: { ideal: 'environment' } } },
        videoRef.current!,
        (result) => {
          if (!result || detected || disposed) return;
          detected = true;
          stopCamera();
          onDetectedRef.current(result.getText());
        },
      )
      .then((startedControls) => {
        controls = startedControls;
        // Stop a stream that finished starting after this effect was cleaned up.
        if (disposed || detected) stopCamera();
      })
      .catch(() => {
        if (!disposed) setCameraError(true);
      });

    return () => {
      disposed = true;
      stopCamera();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-30 bg-ink/80 flex flex-col items-center justify-center p-5">
      <video
        ref={videoRef}
        muted
        playsInline
        className="w-full max-w-md rounded-lg"
      />
      <p className="mt-4 text-center text-surface">Rikta kameran mot streckkoden</p>
      {cameraError && <p role="alert">{CAMERA_ERROR}</p>}
      <Button variant="secondary" className="mt-5" onClick={onClose}>
        Avbryt
      </Button>
    </div>
  );
}
