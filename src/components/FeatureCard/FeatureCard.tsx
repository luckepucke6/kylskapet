import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Illustration, type IllustrationName } from '../../illustrations';

export interface FeatureCardProps {
  to: string;
  title: string;
  text: string;
  illustration: IllustrationName;
  /** Bakgrundsfärg (pastell, t.ex. var(--color-place-pantry-soft)). Utan = vitt kort. */
  tint?: string;
}

export function FeatureCard({ to, title, text, illustration, tint }: FeatureCardProps) {
  return (
    <Link
      className={`sk-feature${tint ? ' sk-feature--tint' : ''}`}
      style={tint ? ({ '--feature-bg': tint } as CSSProperties) : undefined}
      to={to}
    >
      <h3 className="sk-title-2">{title}</h3>
      <p className="sk-small">{text}</p>
      <Illustration name={illustration} />
    </Link>
  );
}
