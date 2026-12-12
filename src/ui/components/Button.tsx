import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  block?: boolean;
};

export default function Button({ variant = 'secondary', block, className = '', type = 'button', ...rest }: Props) {
  const classes = ['btn', variant === 'primary' ? 'btn-primary' : '', variant === 'ghost' ? 'btn-ghost' : '', block ? 'btn-block' : '', className]
    .filter(Boolean)
    .join(' ');
  return <button type={type} className={classes} {...rest} />;
}
