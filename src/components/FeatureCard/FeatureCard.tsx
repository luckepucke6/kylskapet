import { Link } from 'react-router-dom';

export interface FeatureCardProps {
  to: string;
  title: string;
  text: string;
}

export function FeatureCard({ to, title, text }: FeatureCardProps) {
  return (
    <Link className="sk-feature" to={to}>
      <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 11h16v9l-2 2H6l-2-2zM3 7.5h18V10H3zM9.5 4h5v2.5h-5zM1 12h2v2.5H1zm20 0h2v2.5h-2z"
          fill="var(--color-ink)"
        />
      </svg>
      <div className="min-w-0 flex-1">
        <h3 className="sk-title-3">{title}</h3>
        <p className="sk-small">{text}</p>
      </div>
      <span className="sk-title-2" aria-hidden="true">→</span>
    </Link>
  );
}
