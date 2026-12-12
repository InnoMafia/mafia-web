import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { useDb } from '../db/context';
import { compareRows, computeNominations, computeTable, filterGames, type TableRow } from '../db/stats';
import { GlassCard } from '../components/ui/GlassCard';
import { NumberInput } from '../components/ui/NumberInput';
import { TournamentPicker } from '../components/TournamentPicker';
import s from './pages.module.css';

type SortKey = 'rating' | 'nick' | 'sum' | 'sumPlus' | 'firstKilled' | 'lh' | 'extras' | 'ci' | 'minus' | 'games' | 'wins' | 'mu';

const COLUMNS: { key: SortKey; label: string; title: string; digits?: number; left?: boolean }[] = [
  { key: 'nick', label: 'Игрок', title: 'Ник игрока', left: true },
  { key: 'sum', label: 'Σ', title: 'Сумма: победы + Σ+ + Ci', digits: 3 },
  { key: 'rating', label: 'Р.', title: 'Рейтинг: Σ × доля побед', digits: 2 },
  { key: 'sumPlus', label: 'Σ+', title: 'Допы + ЛХ − минусы', digits: 1 },
  { key: 'wins', label: 'Побед', title: 'Количество побед' },
  { key: 'firstKilled', label: 'ПУ', title: 'Сколько раз был первым убитым' },
  { key: 'lh', label: 'ЛХ', title: 'Баллы за лучший ход', digits: 1 },
  { key: 'extras', label: 'Допы', title: 'Дополнительные баллы судьи', digits: 1 },
  { key: 'ci', label: 'Ci', title: 'Компенсация первому убитому (п. 8.6)', digits: 3 },
  { key: 'minus', label: '−', title: 'Минусы: технические фолы, удаления, ППК, штрафы', digits: 1 },
  { key: 'games', label: 'Игр', title: 'Сыграно игр' },
  { key: 'mu', label: 'μ', title: 'Среднее: Σ / игры', digits: 4 },
];

const fmt = (v: number, digits = 0) =>
  digits ? String(Math.round(v * 10 ** digits) / 10 ** digits).replace('.', ',') : String(v);

/** Турнирная таблица (личный зачёт) и номинации. */
export function TablePage() {
  const { db } = useDb();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [minGames, setMinGames] = useState(0);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'rating', dir: -1 });

  const games = useMemo(
    () => filterGames(db.games, db.activeTournamentId, { from, to }),
    [db.games, db.activeTournamentId, from, to],
  );
  const { rows } = useMemo(() => computeTable(games), [games]);

  // Место — по официальному порядку (Р., затем правила равенства п. 8.7), независимо от сортировки на экране.
  const ranked = useMemo(() => {
    const eligible = rows.filter((r) => r.games >= minGames).sort(compareRows);
    return new Map(eligible.map((r, i) => [r.key, i + 1]));
  }, [rows, minGames]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => ranked.has(r.key) && (!q || r.nick.toLowerCase().includes(q)));
    return list.sort((a, b) => {
      if (sort.key === 'rating' && sort.dir === -1) return compareRows(a, b);
      const va = a[sort.key as keyof TableRow];
      const vb = b[sort.key as keyof TableRow];
      const cmp = typeof va === 'string' ? va.localeCompare(vb as string, 'ru') : (va as number) - (vb as number);
      return cmp * sort.dir;
    });
  }, [rows, ranked, query, sort]);

  const nominations = useMemo(() => computeNominations(rows.filter((r) => ranked.has(r.key))), [rows, ranked]);

  const toggleSort = (key: SortKey) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: key === 'nick' ? 1 : -1 }));

  return (
    <div className={s.page}>
      <GlassCard className={s.toolbar}>
        <TournamentPicker />
        <label className={s.field}>
          <span>С</span>
          <input type="date" className={`${s.input} ${s.date}`} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="С даты" />
        </label>
        <label className={s.field}>
          <span>По</span>
          <input type="date" className={`${s.input} ${s.date}`} value={to} onChange={(e) => setTo(e.target.value)} aria-label="По дату" />
        </label>
        <label className={s.field}>
          <span>Мин. игр</span>
          <NumberInput value={minGames} min={0} max={999} steppers onChange={setMinGames} aria-label="Минимальное количество игр" className={s.small} />
        </label>
        <label className={s.search} style={{ alignSelf: 'end' }}>
          <Search size={16} aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск…" aria-label="Поиск игрока" list="player-names" />
        </label>
      </GlassCard>

      <GlassCard title="Личный зачёт" shimmer actions={<span className={s.hint}>игр в выборке: {games.length}</span>}>
        {visible.length === 0 ? (
          <p className={s.empty}>Нет игр за выбранный период.</p>
        ) : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th className={s.rank} scope="col">
                    #
                  </th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} className={c.left ? s.left : undefined} scope="col" aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                      <button type="button" className={`${s.sortBtn} ${sort.key === c.key ? s.sortActive : ''}`} title={c.title} onClick={() => toggleSort(c.key)}>
                        {c.label}
                        {sort.key === c.key && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const place = ranked.get(r.key) ?? 0;
                  return (
                    <tr key={r.key} className={place === 1 ? s.top1 : place === 2 ? s.top2 : place === 3 ? s.top3 : undefined}>
                      <td className={s.rank}>{place}</td>
                      {COLUMNS.map((c) => {
                        const v = r[c.key as keyof TableRow];
                        if (c.key === 'nick') return <td key={c.key} className={`${s.left} ${s.strong}`}>{r.nick}</td>;
                        const n = v as number;
                        return (
                          <td key={c.key} className={[s.num, n < 0 && s.neg, (c.key === 'rating' || c.key === 'sum') && s.strong].filter(Boolean).join(' ')}>
                            {fmt(n, c.digits)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className={s.hint}>
          Σ = победы + Σ+ + Ci · Σ+ = Допы + ЛХ − минусы · Р. = Σ × доля побед · μ = Σ / игры. Места при равенстве — по п. 8.7:
          допы, победы, победы Доном или Шерифом, число раз ПУ. Ci = i × 0,4 / B (B — 40% игр, не меньше 4), ПУ за красного с
          хотя бы одним чёрным в ЛХ: при поражении красных — полностью, при победе — 50%.
        </p>
      </GlassCard>

      <GlassCard title="Номинации" delay={80}>
        <div className={s.noms}>
          {nominations.map((n) => (
            <div key={n.title} className={s.nom}>
              <span>{n.title}</span>
              <b>{n.nick ?? '—'}</b>
              {n.nick && <small>+{fmt(n.value, 1)} допов</small>}
            </div>
          ))}
        </div>
        <p className={s.hint}>По сумме допов и ЛХ на соответствующей карте; MVP — по всем картам.</p>
      </GlassCard>
    </div>
  );
}
