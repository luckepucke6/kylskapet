import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

type FadeImgProps = ImgHTMLAttributes<HTMLImageElement>;

export function FadeImg({ className = '', onLoad, ...props }: FadeImgProps) {
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) setLoadedSrc(props.src);
    else setLoadedSrc(undefined);
  }, [props.src]);

  return (
    <img
      {...props}
      ref={imageRef}
      className={`sk-img${props.src !== undefined && loadedSrc === props.src ? ' loaded' : ''}${className ? ` ${className}` : ''}`}
      onLoad={(event) => {
        setLoadedSrc(props.src);
        onLoad?.(event);
      }}
    />
  );
}
