import type { ReactNode } from 'react';

type Tone = 'warn' | 'error' | 'info';

type Props = {
  tone: Tone;
  children: ReactNode;
};

export default function Banner({ tone, children }: Props) {
  return (
    <div className={`banner banner-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {typeof children === 'string' ? <p>{children}</p> : children}
    </div>
  );
}
