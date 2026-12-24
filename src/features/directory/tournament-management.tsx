import { useState, type ReactNode } from 'react'
import { Team } from '../access/team'
import { Avatar, useManagement } from '../access/account'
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
import { matchPlayer } from './api'

export function SettingsForm({ e, c, d, save }: Props) {
  const u = useManagement()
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
    <div className="cup-stack">
      <form
        className="cup-stack"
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
        <section className="app-panel">
          <h2>Название и логотип</h2>
          <div className="cup-brand">
            <span className="dir-icon">
              <Avatar
                scope="tournament"
                id={e.id}
                fallback={e.name.slice(0, 1).toUpperCase()}
              />
            </span>
            <label>
              Название турнира
              <input
                name="name"
                required
                maxLength={100}
                defaultValue={e.name}
              />
            </label>
            <ImagePicker
              key={c.Version}
              scope="tournament"
              id={e.id}
              inline
              onLoading={setLoading}
            />
          </div>
        </section>
        {c.Closed ? (
          <section className="app-panel">
            <h2>Турнир завершён</h2>
            <p>
              Чтобы изменить состав или стадии, возобновите турнир в разделе
              «Итоги».
            </p>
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
          </section>
        ) : (
          <>
            <section className="app-panel">
              <h2>Проведение</h2>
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
                {field('Date', 'Дата начала', 'date')}
                {field('Days', 'Дней', 'number', 1)}
                {field('Region', 'Регион')}
                {field('Country', 'Страна')}
                {field('City', 'Город')}
                {field('Address', 'Адрес')}
                {field('Cost', 'Взнос', 'number')}
                {field('Currency', 'Валюта')}
                {field('Series', 'Серия или лига')}
                {field('SeriesStage', 'Этап серии')}
              </div>
              <div className="cup-tools">
                {check('Private', 'Внутриклубный')}
                {check('Teams', 'Командный')}
                {check('Test', 'Тестовый')}
                {check('Hidden', 'Скрыть результаты')}
              </div>
            </section>
            <section className="app-panel">
              <h2>Ссылки и трансляции</h2>
              <div className="cup-fields">
                {field('Social', 'Социальная сеть', 'url')}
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
          </>
        )}
        <div>
          <button type="submit" className="app-primary" disabled={loading}>
            Сохранить настройки
          </button>
        </div>
      </form>
      <div className="cup-tools">
        <DeleteEntry entry={e} />
      </div>
    </div>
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
              placeholder="Ник или @alias"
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
                  className="dir-edit"
                  key={p.id}
                  onClick={() => {
                    add([p.id])
                    set('')
                  }}
                >
                  + {p.name} · @{p.alias}
                </button>
              ))}
              {!options.length && 'Нет доступных игроков'}
            </div>
          ) : (
            <p>
              Для импорта укажите по одному нику или @alias на строку. Сохраните
              состав перед переходом к рассадке.
            </p>
          )}
        </section>
      )}
      <div className="dir-table">
        <table>
          <thead>
            <tr>
              <th>№</th>
              <th>Игрок</th>
              {c.Settings.Teams && <th>Команда</th>}
              {edit ? (
                <>
                  <th>Подтверждён</th>
                  <th>Оплачено</th>
                  <th>Дисквалификация</th>
                  <th />
                </>
              ) : (
                <th>Статус</th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => {
              const p = d.players.find((a) => a.id === m.ID)
              return (
                <tr key={m.ID}>
                  <td>{i + 1}</td>
                  <td>
                    <a href={'/players/' + p?.alias}>
                      {p?.name} · @{p?.alias}
                    </a>
                  </td>
                  {c.Settings.Teams && (
                    <td>
                      {edit ? (
                        <input
                          aria-label="Команда"
                          value={m.Team}
                          onChange={(ev) =>
                            change(i, { Team: ev.target.value })
                          }
                        />
                      ) : (
                        m.Team
                      )}
                    </td>
                  )}
                  {edit ? (
                    <>
                      {(['Confirmed', 'Paid', 'DQ'] as const).map((k, j) => (
                        <td key={k}>
                          <input
                            type="checkbox"
                            aria-label={
                              ['Подтверждён', 'Оплачено', 'Дисквалификация'][
                                j
                              ] +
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
                    </>
                  ) : (
                    <td>
                      {m.DQ
                        ? 'Дисквалифицирован'
                        : m.Confirmed
                          ? 'Подтверждён'
                          : 'В списке'}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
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
      <p>
        На следующую стадию проходят лучшие по сумме баллов с учётом
        коэффициентов. При равенстве учитываются победы. Число игроков кратно
        десяти.
      </p>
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
      </div>
    </div>
  )
}
function Officials({ c, d, name, save }: Props) {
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
            ? u.registered.includes(p.id)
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
      <p>
        Судья получает доступ к пульту своего стола во всех турах. Изменения
        учитываются при следующей генерации.
      </p>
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
      </div>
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
            save('pairs', { Pairs: [...c.Pairs, { A: a, B: b, Soft: soft }] })
          }
        >
          Добавить пару
        </button>
      </div>
    </>
  )
}
export function Manage(props: Props) {
  const { e, d, c, save, org } = props
  const [page, set] = useState(c.Closed ? 5 : 0)
  const sections = [
    'Стадии',
    'Команда',
    'Судьи и пары',
    'Создание игр',
    'Рассадка',
    'Итоги',
  ]
  const pages: ReactNode[] = [
    <Stages {...props} />,
    <Team scope="tournament" target={e.id} d={d} />,
    <Officials {...props} />,
    <Placement {...props} create />,
    <Placement {...props} />,
    <>
      <p>
        Завершено {c.Fixtures.filter((f) => f.Finished).length} из{' '}
        {c.Fixtures.length}. После фиксации мест изменения будут заблокированы.
      </p>
      <div className="cup-tools">
        <a href={'/tournaments/' + e.id + '/results'}>Посмотреть таблицу</a>
        {!c.Closed ? (
          <>
            <button className="dir-edit" onClick={() => save('read')}>
              Пересчитать результаты
            </button>
            <button
              className="app-primary"
              onClick={() =>
                confirm('Зафиксировать места и завершить турнир?') &&
                save('finish')
              }
            >
              Установить итоговые места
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
        ) : (
          org && (
            <button className="dir-edit" onClick={() => save('reopen')}>
              Возобновить турнир
            </button>
          )
        )}
      </div>
    </>,
  ]
  return (
    <div className="cup-manage">
      <aside>
        {sections.map((s, i) => (
          <button key={i} aria-pressed={page === i} onClick={() => set(i)}>
            {i + 1}. {s}
          </button>
        ))}
      </aside>
      <section className="app-panel min-w-0">
        <h2>{sections[page]}</h2>
        {c.Closed && page !== 5 ? <p>Турнир завершён</p> : pages[page]}
      </section>
    </div>
  )
}
