import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  className?: string;
};

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  className,
}: Props) {
  const classes = ['btn', `btn--${variant}`, className]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={classes} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
