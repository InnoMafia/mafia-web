import { Crosshair, Gamepad2, ListOrdered, Trophy } from 'lucide-react';
import s from './NavBar.module.css';

const LINKS = [
  { href: '#/', label: 'Пульт', icon: <Gamepad2 size={16} />, match: (p: string) => p === '/' },
  { href: '#/games', label: 'Игры', icon: <ListOrdered size={16} />, match: (p: string) => p.startsWith('/games') },
  { href: '#/table', label: 'Турнирная таблица', icon: <Trophy size={16} />, match: (p: string) => p.startsWith('/table') },
];

/** Верхняя навигация между пультом, играми и таблицей. */
export function NavBar({ path }: { path: string }) {
  return (
    <nav className={s.nav} aria-label="Разделы">
      <a href="#/" className={s.logo}>
        <span className={s.logoMark} aria-hidden="true">
          <Crosshair size={15} strokeWidth={2.6} />
        </span>
        <span className={s.logoTitle}>MAFIA</span>
        <span className={s.dot} aria-hidden="true">·</span>
        <span className={s.logoSub}>Пульт ведущего</span>
      </a>
      <div className={s.links}>
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} className={l.match(path) ? s.linkActive : s.link} aria-current={l.match(path) ? 'page' : undefined}>
            {l.icon}
            {l.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
