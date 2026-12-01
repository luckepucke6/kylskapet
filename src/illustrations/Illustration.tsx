import { illustrationSvgs } from './illustrationSvgs';

export type IllustrationName = keyof typeof illustrationSvgs;

export interface IllustrationProps {
  name: IllustrationName;
  className?: string;
}

/** Platta illustrationer (färger via klasserna il-* i components.css). */
export function Illustration({ name, className = '' }: IllustrationProps) {
  return (
    <span
      className={`sk-ill ${className}`.trim()}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: illustrationSvgs[name] ?? '' }}
    />
  );
}
