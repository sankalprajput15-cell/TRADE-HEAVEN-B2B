import React from 'react';
import {
  Instagram,
  Youtube,
  Send,
  MessageCircle,
  Twitter,
} from 'lucide-react';

export interface TradeHeavenSocialBarProps {
  className?: string;
}

const SOCIAL_LINKS = [
  {
    name: 'WhatsApp',
    href: 'https://wa.me/your-number',
    icon: MessageCircle,
    hoverColor: 'hover:text-emerald-400 hover:border-emerald-400/50',
  },
  {
    name: 'Telegram',
    href: 'https://t.me/your-channel',
    icon: Send,
    hoverColor: 'hover:text-sky-400 hover:border-sky-400/50',
  },
  {
    name: 'Instagram',
    href: 'https://instagram.com/your-handle',
    icon: Instagram,
    hoverColor: 'hover:text-pink-400 hover:border-pink-400/50',
  },
  {
    name: 'YouTube',
    href: 'https://youtube.com/@your-channel',
    icon: Youtube,
    hoverColor: 'hover:text-red-500 hover:border-red-500/50',
  },
  {
    name: 'X (Twitter)',
    href: 'https://x.com/your-handle',
    icon: Twitter,
    hoverColor: 'hover:text-blue-400 hover:border-blue-400/50',
  },
];

export const TradeHeavenSocialBar: React.FC<TradeHeavenSocialBarProps> = ({
  className = '',
}) => {
  return (
    <nav
      aria-label="TradeHeaven Social Links"
      className={`flex flex-wrap items-center justify-center gap-3 py-3 ${className}`}
    >
      {SOCIAL_LINKS.map(({ name, href, icon: Icon, hoverColor }) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={name}
          title={name}
          className={`flex items-center gap-2 rounded-full border border-neutral-700/60 bg-neutral-900/80 px-3.5 py-2 text-sm font-medium text-neutral-300 transition-all duration-200 hover:-translate-y-0.5 ${hoverColor}`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{name}</span>
        </a>
      ))}
    </nav>
  );
};

export default TradeHeavenSocialBar;
