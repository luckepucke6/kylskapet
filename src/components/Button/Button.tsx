import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'icon' | 'large' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const iconOnly = variant === 'icon';
  const accessibleLabel =
    props['aria-label'] ?? (iconOnly && typeof children === 'string' ? children : undefined);

  return (
    <button
      {...props}
      aria-label={accessibleLabel ?? (iconOnly ? 'Åtgärd' : undefined)}
      className={`sk-btn sk-btn--${variant} ${className}`.trim()}
      type={props.type ?? 'button'}
    >
      {children}
    </button>
  );
}
