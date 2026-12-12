import type { ReactNode } from 'react';

export type TabId = 'home' | 'calendar' | 'import' | 'settings';

type Item = { id: TabId; label: string; icon: ReactNode };

const ICON_PROPS = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
  'aria-hidden': true,
} as const;

const ITEMS: Item[] = [
  {
    id: 'home',
    label: 'Turni',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9v11h14V9" />
      </svg>
    ),
  },
  {
    id: 'calendar',
    label: 'Calendario',
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    id: 'import',
    label: 'Importa',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 3v12M7 10l5 5 5-5" />
        <path d="M4 19h16" />
      </svg>
    ),
  },
  {
    id: 'settings',
    label: 'Impostazioni',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 7h16M4 12h16M4 17h16" />
        <circle cx="9" cy="7" r="1.8" fill="currentColor" stroke="none" />
        <circle cx="15" cy="12" r="1.8" fill="currentColor" stroke="none" />
        <circle cx="7" cy="17" r="1.8" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

type Props = {
  active: TabId;
  onSelect: (id: TabId) => void;
};

export default function TabBar({ active, onSelect }: Props) {
  return (
    <nav className="tabbar" aria-label="Navigazione principale">
      <div className="tabbar-inner">
        {ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="tabbar-item"
            aria-current={active === item.id ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
