import { CreateButton } from '@/components/create-button'
import { CiOption } from './ci-option'
import { useManagement } from '../access/account'
import type { Profile } from './api'
import type { Settings } from './tournament-api'
import './tournament.css'

export function newTournamentSettings(): Settings {
  return {
    Description: '',
    Head: '',
    Region: '',
    Country: '',
    City: '',
    Address: '',
    Date: '',
    Currency: 'RUB',
    Series: '',
    SeriesStage: '',
    Social: '',
    Stream: '',
    Days: 1,
    Capacity: 0,
    Cost: 0,
    Private: false,
    Teams: false,
    CiEnabled: false,
    Test: false,
    Hidden: false,
    Streams: [],
  }
}

type Props = { x: Settings; set: (settings: Settings) => void } & (
  | { streams: true }
  | { streams?: false; players: Profile[]; canPublish: boolean }
)
export function TournamentFields(props: Props) {
  const { x, set } = props
  const u = useManagement()
  function field(k: keyof Settings, label: string, type = 'text', min = 0) {
    return (
      <label>
        {label}
        <input
          name={k}
          type={type}
          min={type === 'number' ? min : undefined}
          max={k === 'Days' ? 365 : k === 'Capacity' ? 500 : undefined}
          required={k === 'Days'}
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
          name={k}
          checked={!!x[k]}
          onChange={(ev) => set({ ...x, [k]: ev.target.checked })}
        />
        {label}
      </label>
    )
  }

  if (props.streams)
    return (
      <>
        {' '}
        <div className="cup-fields">{field('Stream', 'Общий эфир', 'url')}</div>
        {x.Streams.map((v, i) => (
          <div className="cup-tools stream-row" key={i}>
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
                              [k]: j === 2 ? ev.target.value : +ev.target.value,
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
        <CreateButton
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
          Эфир стола
        </CreateButton>
      </>
    )
  return (
    <>
      <div className="cup-fields">
        <label>
          Описание турнира
          <textarea
            name="Description"
            rows={3}
            maxLength={1000}
            value={x.Description ?? ''}
            onChange={(ev) => set({ ...x, Description: ev.target.value })}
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
            name="Head"
            value={x.Head}
            onChange={(ev) => set({ ...x, Head: ev.target.value })}
          >
            <option value="">Не назначен</option>
            {props.players
              .filter((p) => u.registered.includes(p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} @{p.alias}
                </option>
              ))}
          </select>
        </label>
        {field('Capacity', 'Лимит игроков (0 без лимита)', 'number')}
        {field('Cost', 'Взнос', 'number')}
        {field('Currency', 'Валюта')}
        {field('Series', 'Серия или лига')}
        {field('SeriesStage', 'Этап серии')}
      </div>
      <div className="cup-tools">
        {check('Private', 'Внутриклубный')}
        {check('Teams', 'Командный')}
        {check('Test', 'Тестовый')}
        {props.canPublish && check('Hidden', 'Заморозить таблицу')}
      </div>
      {x.Hidden && (
        <p>
          Зрители видят таблицу на момент заморозки. Новые результаты видят
          только организаторы.
        </p>
      )}
      <CiOption
        enabled={x.CiEnabled}
        onChange={(CiEnabled) => set({ ...x, CiEnabled })}
      />
    </>
  )
}
