import type { ReactNode } from 'react';

export type TabId = 'home' | 'week' | 'import' | 'settings';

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
    id: 'week',
    label: 'Settimana',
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
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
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
