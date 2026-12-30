import { PlayerAvatar, PlayerCard } from './player-card'
import { searchPlaceholder } from '@/lib/search'
import { InfoHint } from '@/components/info-hint'
import { eventRight } from '../access/management'
import { TournamentStatus } from './finish'
import { useState, type ReactNode } from 'react'
import { SettingsPage, SaveBar } from './controls'
import { CiOption } from './ci-option'
import { EventLogo } from './event-logo'
import { useManagement } from '../access/account'
import { ImagePicker } from '../access/image-picker'
import { DeleteEntry } from './delete-entry'
import {
  identify,
  member,
  type Props,
  type Settings,
  type Stage,
  type Member,
} from './tournament-api'
import { Placement } from './seating'
import { matchPlayer, tieBreakRules } from './api'

export function SettingsForm(props: Props) {
  const { e, c, d, save, org } = props
  const [selected, select] = useState('')
  const to = '/tournaments/' + e.id
  const u = useManagement()
  const sections: Record<string, string> = {
    ...(org ? { main: 'О турнире' } : {}),
    ...(org && !c.Closed ? { streams: 'Трансляции' } : {}),
    ...(eventRight(u, e.id, 'delete') ? { delete: 'Удаление турнира' } : {}),
  }
  const current = Object.hasOwn(sections, selected)
    ? selected
    : Object.keys(sections)[0]
  const [x, set] = useState(c.Settings)
  const [loading, setLoading] = useState(false)
  function field(k: keyof Settings, label: string, type = 'text', min = 0) {
    return (
      <label>
        {label}
        <input
          type={type}
          min={min}
          step={k === 'Cost' ? 0.01 : 1}
          value={String(x[k])}
          onChange={(ev) =>
            set({
              ...x,
              [k]: type === 'number' ? +ev.target.value : ev.target.value,
            })
          }
        />
      </label>
    )
  }
  function check(k: keyof Settings, label: string) {
    return (
      <label>
        <input
          type="checkbox"
          checked={!!x[k]}
          onChange={(ev) => set({ ...x, [k]: ev.target.checked })}
        />
        {label}
      </label>
    )
  }
  return (
    <SettingsPage
      title="Настройки турнира"
      to={to}
      back="К турниру"
      current={current}
      sections={sections}
      select={select}
    >
      {org && (
        <form
          className="cup-stack"
          hidden={current === 'delete'}
          onInvalidCapture={(ev) => {
            const section = (ev.target as HTMLElement).closest<HTMLElement>(
              '[data-part]',
            )
            if (section?.hidden && section.dataset.part) {
              ev.preventDefault()
              select(section.dataset.part)
              props.fail('Проверьте заполнение полей.')
            }
          }}
          onSubmit={async (ev) => {
            ev.preventDefault()
            if (loading) return
            const form = ev.currentTarget
            const Name = String(new FormData(form).get('name') || '').trim()
            const Logo = form
              .querySelector('canvas')
              ?.toDataURL('image/jpeg', 0.93)
              .split(',')[1]
            await save(c.Closed ? 'identity' : 'settings', {
              Name,
              Logo,
              ...(c.Closed ? {} : { Settings: x }),
            })
          }}
        >
          <section data-part="main" hidden={current !== 'main'}>
            <div className="identity-image">
              <EventLogo event={e} />
              <ImagePicker
                key={c.Version}
                scope="tournament"
                id={e.id}
                inline
                onLoading={setLoading}
              />
            </div>
            <div className="cup-fields">
              <label>
                Название турнира
                <input
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={e.name}
                />
              </label>
            </div>
            {!c.Closed && (
              <>
                <div className="cup-fields">
                  <label>
                    Описание турнира
                    <textarea
                      rows={5}
                      maxLength={1000}
                      value={x.Description ?? ''}
                      onChange={(ev) =>
                        set({ ...x, Description: ev.target.value })
                      }
                    />
                  </label>
                </div>
                <div className="cup-fields">
                  {field('Date', 'Дата начала', 'date')}
                  {field('Days', 'Дней', 'number', 1)}
                  {field('Country', 'Страна')}
                  {field('City', 'Город')}
                  {field('Address', 'Адрес')}
                  {field('Social', 'Страница турнира', 'url')}
                </div>
                <div className="cup-fields">
                  <label>
                    Главный судья
                    <select
                      value={x.Head}
                      onChange={(ev) => set({ ...x, Head: ev.target.value })}
                    >
                      <option value="">Не назначен</option>
                      {d.players
                        .filter((p) => u.registered.includes(p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · @{p.alias}
                          </option>
                        ))}
                    </select>
                  </label>
                  {field('Capacity', 'Лимит игроков · 0 без лимита', 'number')}
                  {field('Cost', 'Взнос', 'number')}
                  {field('Currency', 'Валюта')}
                  {field('Series', 'Серия или лига')}
                  {field('SeriesStage', 'Этап серии')}
                </div>
                <div className="cup-tools">
                  {check('Private', 'Внутриклубный')}
                  {check('Teams', 'Командный')}
                  {check('Test', 'Тестовый')}
                  {eventRight(u, e.id, 'publish') &&
                    check('Hidden', 'Скрыть результаты')}
                </div>
                <CiOption
                  enabled={x.CiEnabled}
                  onChange={(CiEnabled) => set({ ...x, CiEnabled })}
                />
              </>
            )}
          </section>
          {!c.Closed && (
            <section data-part="streams" hidden={current !== 'streams'}>
              <div className="cup-fields">
                {field('Stream', 'Общий эфир', 'url')}
              </div>
              {x.Streams.map((v, i) => (
                <div className="cup-tools" key={i}>
                  {(['Day', 'Table', 'URL'] as const).map((k, j) => (
                    <label key={k}>
                      {['День', 'Стол', 'Ссылка'][j]}
                      <input
                        required
                        type={j === 2 ? 'url' : 'number'}
                        min={1}
                        max={j === 0 ? x.Days : 50}
                        value={v[k]}
                        onChange={(ev) =>
                          set({
                            ...x,
                            Streams: x.Streams.map((s, l) =>
                              i === l
                                ? {
                                    ...s,
                                    [k]:
                                      j === 2
                                        ? ev.target.value
                                        : +ev.target.value,
                                  }
                                : s,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    className="dir-edit"
                    onClick={() =>
                      set({
                        ...x,
                        Streams: x.Streams.filter((_, l) => l !== i),
                      })
                    }
                  >
                    Убрать
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="dir-edit"
                onClick={() =>
                  set({
                    ...x,
                    Streams: [
                      ...x.Streams,
                      { Day: 1, Table: x.Streams.length + 1, URL: '' },
                    ],
                  })
                }
              >
                + Эфир стола
              </button>
            </section>
          )}
          <SaveBar to={to} busy={loading} />
        </form>
      )}
      {current === 'delete' && (
        <div className="settings-operation">
          <p>Завершённые партии и личная статистика игроков сохранятся.</p>
          <DeleteEntry entry={e} />
        </div>
      )}
    </SettingsPage>
  )
}
export function Participants({ c, d, manager, save, fail }: Props) {
  const [query, set] = useState('')
  const edit = manager && !c.Closed
  const [rows, update] = useState(c.Members)
  const change = (i: number, patch: Partial<Member>) =>
    update(rows.map((m, j) => (j === i ? { ...m, ...patch } : m)))
  const add = (ids: string[]) =>
    update([
      ...rows,
      ...[...new Set(ids)]
        .filter((id) => !rows.some((m) => m.ID === id))
        .map(member),
    ])
  const players = new Map(d.players.map((p) => [p.id, p]))
  const clubs = new Map(d.clubs.map((c) => [c.id, c]))
  const options = query
    ? d.players
        .filter(
          (p) => !rows.some((m) => m.ID === p.id) && matchPlayer(p, query),
        )
        .slice(0, 12)
    : []
  return (
    <div className="cup-stack">
      <div className="cup-line">
        <h2>Участники · {rows.length}</h2>
        <span>
          Подтверждено · {rows.filter((m) => m.Confirmed && !m.DQ).length}
        </span>
      </div>
      {edit && (
        <section className="app-panel">
          <div className="cup-tools">
            <input
              type="search"
              value={query}
              aria-label="Поиск игрока"
              placeholder={searchPlaceholder}
              onChange={(ev) => set(ev.target.value)}
            />
            <label className="dir-edit">
              Импорт списка
              <input
                hidden
                type="file"
                accept=".csv,.txt"
                onChange={async (ev) => {
                  const file = ev.target.files?.[0]
                  ev.target.value = ''
                  if (!file) return
                  try {
                    add(
                      (await file.text())
                        .split(/\r?\n/)
                        .filter((s) => s.trim())
                        .map((s) => identify(d, s)),
                    )
                    fail('')
                  } catch (e) {
                    fail(String(e))
                  }
                }}
              />
            </label>
            <button
              className="app-primary"
              onClick={() => save('members', { Members: rows })}
            >
              Сохранить состав
            </button>
          </div>
          {query ? (
            <div className="cup-tools">
              {options.map((p) => (
                <button
                  className="dir-edit player-strip"
                  data-background={p.appearance.background}
                  key={p.id}
                  onClick={() => {
                    add([p.id])
                    set('')
                  }}
                >
                  +{' '}
                  <span className="player-compact">
                    <PlayerAvatar player={p} />
                    <span>
                      <span data-nick={p.appearance.nicknameColor}>
                        {p.name}
                      </span>{' '}
                      · @{p.alias}
                    </span>
                  </span>
                </button>
              ))}
              {!options.length && 'Нет доступных игроков'}
            </div>
          ) : (
            <p>
              Для импорта укажите по одному нику или @алиас на строку. Сохраните
              состав перед переходом к рассадке.
            </p>
          )}
        </section>
      )}
      {!edit ? (
        <div className="dir-grid">
          {rows.map((m, i) => {
            const player = players.get(m.ID)
            const status = m.DQ
              ? 'Дисквалифицирован'
              : m.Confirmed
                ? 'Подтверждён'
                : 'В списке'
            const role = ['№ ' + (i + 1), c.Settings.Teams && m.Team, status]
              .filter(Boolean)
              .join(' · ')
            return player ? (
              <PlayerCard
                key={m.ID}
                player={player}
                club={clubs.get(player.clubId)}
                role={role}
              />
            ) : (
              <div key={m.ID} className="dir-empty">
                {role}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="dir-table cup-roster" data-wide="true">
          <table>
            <thead>
              <tr>
                <th>№</th>
                <th>Игрок</th>
                {c.Settings.Teams && <th>Команда</th>}
                <th>Подтверждён</th>
                <th>Оплачено</th>
                <th>Дисквалификация</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => {
                const p = players.get(m.ID)
                return (
                  <tr key={m.ID}>
                    <td>{i + 1}</td>
                    <td
                      className="player-strip"
                      data-background={p?.appearance.background}
                    >
                      {p ? (
                        <a
                          className="player-compact"
                          href={'/players/' + p.alias}
                        >
                          <PlayerAvatar player={p} />
                          <span>
                            <span data-nick={p.appearance.nicknameColor}>
                              {p.name}
                            </span>{' '}
                            · @{p.alias}
                          </span>
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    {c.Settings.Teams && (
                      <td>
                        <input
                          aria-label="Команда"
                          value={m.Team}
                          onChange={(ev) =>
                            change(i, { Team: ev.target.value })
                          }
                        />
                      </td>
                    )}
                    {(['Confirmed', 'Paid', 'DQ'] as const).map((k, j) => (
                      <td key={k}>
                        <input
                          type="checkbox"
                          aria-label={
                            ['Подтверждён', 'Оплачено', 'Дисквалификация'][j] +
                            ' ' +
                            p?.name
                          }
                          checked={m[k]}
                          onChange={(ev) =>
                            change(i, { [k]: ev.target.checked })
                          }
                        />
                      </td>
                    ))}
                    <td>
                      <button
                        className="dir-edit danger"
                        onClick={() => update(rows.filter((_, j) => i !== j))}
                      >
                        Убрать
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
function Stages({ c, save }: Props) {
  const [rows, set] = useState(c.Stages)
  function change(i: number, v: Partial<Stage>) {
    set(rows.map((x, j) => (i === j ? { ...x, ...v } : x)))
  }
  return (
    <div className="cup-stack">
      {rows.map((s, i) => (
        <div key={i}>
          <div className="cup-fields">
            <label>
              Стадия {i + 1}
              <input
                value={s.Name}
                onChange={(ev) => change(i, { Name: ev.target.value })}
              />
            </label>
            {(['Count', 'Rounds', 'Factor'] as const).map((k, j) => (
              <label key={k}>
                {['Игроков', 'Туров', 'Коэффициент'][j]}
                <input
                  type="number"
                  step={[10, 1, 0.1][j]}
                  min={[10, 1, 0.01][j]}
                  value={s[k]}
                  onChange={(ev) => change(i, { [k]: +ev.target.value })}
                />
              </label>
            ))}
          </div>
          <div className="cup-tools">
            <label>
              <input
                type="checkbox"
                checked={s.Swiss}
                onChange={(ev) => change(i, { Swiss: ev.target.checked })}
              />
              Швейцарская система
            </label>
            <label>
              <input
                type="checkbox"
                checked={s.Final}
                onChange={(ev) => change(i, { Final: ev.target.checked })}
              />
              Финал
            </label>
            <button
              className="dir-edit"
              onClick={() => set(rows.filter((_, j) => i !== j))}
            >
              Убрать стадию
            </button>
          </div>
        </div>
      ))}
      <div className="cup-tools">
        <button
          className="dir-edit"
          onClick={() =>
            set([
              ...rows,
              {
                Name: rows.length ? 'Стадия ' + (rows.length + 1) : 'Отборы',
                Rounds: 1,
                Count: Math.max(
                  10,
                  Math.floor(
                    c.Members.filter((m) => m.Confirmed && !m.DQ).length / 10,
                  ) * 10,
                ),
                Factor: 1,
                Swiss: false,
                Final: false,
              },
            ])
          }
        >
          + Стадия
        </button>
        <button
          className="app-primary"
          onClick={() => save('stages', { Stages: rows })}
        >
          Сохранить стадии
        </button>
        <InfoHint label="Как проходят на следующую стадию">
          На следующую стадию проходят лучшие по сумме баллов с учётом
          коэффициентов. Число игроков кратно десяти. {tieBreakRules}
        </InfoHint>
      </div>
    </div>
  )
}
function Officials({ c, d, e, name, save }: Props) {
  const u = useManagement()
  const [id, pick] = useState('')
  const [table, set] = useState(1)
  const [a, first] = useState(''),
    [b, second] = useState('')
  const [soft, toggle] = useState(false)
  const select = (
    value: string,
    onChange: (v: string) => void,
    ref = false,
  ) => (
    <select
      aria-label={ref ? 'Судья' : 'Участник пары'}
      value={value}
      onChange={(ev) => onChange(ev.target.value)}
    >
      <option value="">{ref ? 'Выберите судью' : 'Игрок или судья'}</option>
      {d.players
        .filter((p) =>
          ref
            ? u.registered.includes(p.id) && (p.id !== u.id || !!u.manage[e.id])
            : c.Members.some((m) => m.ID === p.id) || c.Judges[p.id],
        )
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · @{p.alias}
          </option>
        ))}
    </select>
  )
  return (
    <>
      {eventRight(u, e.id, 'officials') && (
        <>
          {Object.entries(c.Judges).map(([k, t]) => (
            <div className="cup-line" key={k}>
              <b>
                {name(k)} · Стол {t}
              </b>
              <button
                className="dir-edit"
                onClick={() =>
                  save('judges', {
                    Judges: Object.fromEntries(
                      Object.entries(c.Judges).filter(([pid]) => pid !== k),
                    ),
                  })
                }
              >
                Снять
              </button>
            </div>
          ))}
          <div className="cup-tools">
            {select(id, pick, true)}
            <label>
              Стол
              <input
                type="number"
                min={1}
                value={table}
                onChange={(ev) => set(+ev.target.value)}
              />
            </label>
            <button
              className="dir-edit"
              disabled={!id}
              onClick={() =>
                save('judges', { Judges: { ...c.Judges, [id]: table } })
              }
            >
              Назначить
            </button>
            <InfoHint label="Как назначаются судьи">
              Судья получает доступ к пульту своего стола во всех турах.
              Изменения учитываются при следующей генерации.
            </InfoHint>
          </div>
        </>
      )}
      {eventRight(u, e.id, 'seat') && (
        <>
          <h2>Ограничения рассадки</h2>
          {c.Pairs.map((p, i) => (
            <div className="cup-line" key={i}>
              <b>
                {name(p.A)} · {name(p.B)}
              </b>
              <span>{p.Soft ? 'Минимизировать' : 'Разные столы'}</span>
              <button
                className="dir-edit"
                onClick={() =>
                  save('pairs', { Pairs: c.Pairs.filter((_, j) => i !== j) })
                }
              >
                Убрать
              </button>
            </div>
          ))}
          <div className="cup-tools">
            {select(a, first)}
            {select(b, second)}
            <label>
              <input
                type="checkbox"
                checked={soft}
                onChange={(ev) => toggle(ev.target.checked)}
              />
              Только минимизировать встречи
            </label>
            <button
              className="dir-edit"
              disabled={!a || !b || a === b}
              onClick={() =>
                save('pairs', {
                  Pairs: [...c.Pairs, { A: a, B: b, Soft: soft }],
                })
              }
            >
              Добавить пару
            </button>
          </div>
        </>
      )}
    </>
  )
}
export function Manage(props: Props) {
  const { e, c, save } = props
  const u = useManagement()
  const can = (key: string) => eventRight(u, e.id, key)
  const allowed = [
    can('stages'),
    can('officials') || can('seat'),
    can('generate'),
    can('seat'),
    can('publish') || can('generate') || can('finish'),
  ].map((ok, i) => ok && (!c.Closed || i === 4))
  const [selected, set] = useState(c.Closed && allowed[4] ? 4 : 0)
  const page = allowed[selected] ? selected : allowed.findIndex(Boolean)
  if (page < 0) return <p className="deck-empty">Управление недоступно</p>
  const sections = [
    'Стадии',
    can('officials') ? (can('seat') ? 'Судьи и пары' : 'Судьи') : 'Пары',
    'Создание игр',
    'Рассадка',
    'Итоги',
  ]
  const pages: ReactNode[] = [
    <Stages {...props} />,
    <Officials {...props} />,
    <Placement {...props} create />,
    <Placement {...props} />,
    <>
      <p>
        Завершено игр · {c.Fixtures.filter((f) => f.Finished).length} из{' '}
        {c.Fixtures.length}
      </p>
      <div className="cup-tools">
        <a href={'/tournaments/' + e.id + '/results'}>Посмотреть таблицу</a>
        {can('publish') && (
          <button
            type="button"
            className="dir-edit"
            onClick={() =>
              save('visibility', { Settings: { Hidden: !c.Settings.Hidden } })
            }
          >
            {c.Settings.Hidden
              ? 'Опубликовать результаты'
              : 'Скрыть результаты'}
          </button>
        )}
        {!c.Closed && can('generate') ? (
          <>
            <button className="dir-edit" onClick={() => save('read')}>
              Пересчитать результаты
            </button>
            <button
              className="dir-edit danger"
              onClick={() =>
                confirm(
                  'Удалить все незавершённые игры турнира, включая начатые протоколы?',
                ) && save('clear')
              }
            >
              Удалить незавершённые игры
            </button>
          </>
        ) : null}
      </div>
      {can('finish') && (
        <div className="settings-operation">
          <TournamentStatus c={c} save={save} />
        </div>
      )}
    </>,
  ]
  return (
    <div className="cup-manage">
      <aside>
        {sections.map(
          (s, i) =>
            allowed[i] && (
              <button key={i} aria-pressed={page === i} onClick={() => set(i)}>
                {s}
              </button>
            ),
        )}
      </aside>
      <section className="app-panel min-w-0">
        <h2>{sections[page]}</h2>
        {pages[page]}
      </section>
    </div>
  )
}
