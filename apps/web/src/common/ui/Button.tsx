import type { ComponentProps } from 'react';
import { LoaderCircle } from 'lucide-react';

type ButtonProps = ComponentProps<'button'> & { variant?: 'gold' | 'plain' | 'danger' | 'round'; busy?: boolean };

export function Button({ variant = 'gold', type = 'button', busy, disabled, children, ...props }: ButtonProps) {
  return (
    <button type={type} className={'button ' + variant} disabled={disabled || busy} aria-busy={busy} {...props}>
      {busy && <LoaderCircle className="spin" size={18} aria-hidden />}
      {children}
    </button>
  );
}
