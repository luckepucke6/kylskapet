import { useEffect, useRef, useState } from 'react';

export type CameraFacing = 'environment' | 'user';

interface UseCameraResult {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  ready: boolean;
  error: 'denied' | 'unavailable' | null;
  canSwitch: boolean;
}

function isPermissionError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error
    && error.name === 'NotAllowedError';
}

export function useCamera(facing: CameraFacing, enabled: boolean): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<UseCameraResult['error']>(null);
  const [canSwitch, setCanSwitch] = useState(false);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    setReady(false);
    setError(null);
    setCanSwitch(false);

    const stopStream = () => {
      const stoppedStream = stream;
      stream = null;
      stoppedStream?.getTracks().forEach((track) => track.stop());
      if (stoppedStream && videoRef.current?.srcObject === stoppedStream) {
        videoRef.current.srcObject = null;
      }
    };

    if (!enabled) return stopStream;

    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.getUserMedia) {
      setError('unavailable');
      return stopStream;
    }

    void mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 1920 } },
      audio: false,
    }).then(async (requestedStream) => {
      if (!active) {
        requestedStream.getTracks().forEach((track) => track.stop());
        return;
      }

      stream = requestedStream;
      const video = videoRef.current;
      if (!video) {
        stopStream();
        setError('unavailable');
        return;
      }
      video.srcObject = requestedStream;
      video.playsInline = true;
      video.muted = true;
      await video.play();
      if (!active) {
        stopStream();
        return;
      }
      setReady(true);

      if (mediaDevices.enumerateDevices) {
        try {
          const devices = await mediaDevices.enumerateDevices();
          if (active) {
            setCanSwitch(devices.filter((device) => device.kind === 'videoinput').length > 1);
          }
        } catch {
          if (active) setCanSwitch(false);
        }
      }
    }).catch((reason: unknown) => {
      stopStream();
      if (active) setError(isPermissionError(reason) ? 'denied' : 'unavailable');
    });

    return () => {
      active = false;
      stopStream();
    };
  }, [enabled, facing]);

  return { videoRef, ready, error, canSwitch };
}
