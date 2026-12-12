import { useEffect, useRef, useState } from 'react';
import { Button } from '../Button';
import { Icon } from '../../icons';
import { useCamera, type CameraFacing } from './useCamera';

interface CameraCaptureProps {
  maxPhotos?: number;
  onDone: (files: File[]) => void;
  onCancel: () => void;
  hint?: string;
}

interface CapturedPhoto {
  file: File;
  url: string;
}

export function CameraCapture({
  maxPhotos = 2,
  onDone,
  onCancel,
  hint = 'Fota framsidan och näringsvärdena',
}: CameraCaptureProps) {
  const [facing, setFacing] = useState<CameraFacing>('environment');
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<CapturedPhoto[]>([]);
  const mounted = useRef(true);
  const { videoRef, ready, error, canSwitch } = useCamera(facing, true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url));
    };
  }, []);

  function updatePhotos(nextPhotos: CapturedPhoto[]) {
    photosRef.current = nextPhotos;
    setPhotos(nextPhotos);
  }

  async function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight || capturing || photos.length >= maxPhotos) return;

    setCapturing(true);
    setCaptureError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Bilden kunde inte tas.');
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!mounted.current) return;
      if (!blob) throw new Error('Bilden kunde inte tas.');

      const file = new File([blob], `foto-${photos.length + 1}.jpg`, { type: 'image/jpeg' });
      const nextPhotos = [...photosRef.current, { file, url: URL.createObjectURL(file) }];
      updatePhotos(nextPhotos);
    } catch (reason) {
      setCaptureError(reason instanceof Error ? reason.message : 'Bilden kunde inte tas.');
    } finally {
      if (mounted.current) setCapturing(false);
    }
  }

  function removePhoto(index: number) {
    const removed = photosRef.current[index];
    if (!removed) return;
    URL.revokeObjectURL(removed.url);
    updatePhotos(photosRef.current.filter((_, photoIndex) => photoIndex !== index));
  }

  function chooseFiles(files: FileList | null) {
    if (!files?.length) return;
    onDone(Array.from(files).slice(0, maxPhotos));
  }

  const cameraErrorText = error === 'denied'
    ? 'Kameran är blockerad. Tillåt kameran i webbläsaren eller välj en bild.'
    : 'Ingen kamera hittades.';

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <div className="flex flex-col gap-3">
          <p className="sk-small" role="alert">{cameraErrorText}</p>
          <Button variant="secondary" onClick={() => videoInputRef.current?.click()}>
            Välj bild
          </Button>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            muted
            playsInline
            className={`max-h-[60vh] w-full rounded-3xl object-cover ${facing === 'user' ? 'scale-x-[-1]' : ''}`}
          />
          <p className="sk-small">{hint}</p>
          {photos.length > 0 && (
            <div className="flex flex-wrap gap-3" aria-label="Tagna bilder">
              {photos.map((photo, index) => (
                <div key={photo.url} className="relative">
                  <img src={photo.url} alt={`Bild ${index + 1}`} className="h-20 w-20 rounded-lg object-cover" />
                  <Button
                    variant="icon"
                    className="absolute -right-2 -top-2"
                    aria-label={`Ta bort bild ${index + 1}`}
                    onClick={() => removePhoto(index)}
                  >
                    <Icon name="close" size={18} />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <p className="sk-small" aria-live="polite">
            {photos.length} av {maxPhotos} bilder tagna
          </p>
          {captureError && <p className="sk-small text-status-expired" role="alert">{captureError}</p>}
          <div className="flex flex-wrap gap-2">
            <Button disabled={!ready || capturing || photos.length >= maxPhotos} onClick={() => void takePhoto()}>
              <Icon name="camera" size={20} />
              Ta bild
            </Button>
            {canSwitch && (
              <Button variant="secondary" onClick={() => setFacing((current) => current === 'environment' ? 'user' : 'environment')}>
                Byt kamera
              </Button>
            )}
            <Button disabled={photos.length === 0} onClick={() => onDone(photos.map((photo) => photo.file))}>
              Klar
            </Button>
            <Button variant="secondary" onClick={onCancel}>Avbryt</Button>
          </div>
        </>
      )}
      <input
        ref={videoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          chooseFiles(event.currentTarget.files);
          event.currentTarget.value = '';
        }}
      />
      {error && <Button variant="secondary" onClick={onCancel}>Avbryt</Button>}
    </div>
  );
}
