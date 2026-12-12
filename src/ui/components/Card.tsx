import type { HTMLAttributes, ReactNode } from 'react';

type Props = HTMLAttributes<HTMLElement> & {
  title?: string;
  children: ReactNode;
};

export default function Card({ title, children, className = '', ...rest }: Props) {
  return (
    <section className={className ? `card ${className}` : 'card'} {...rest}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
