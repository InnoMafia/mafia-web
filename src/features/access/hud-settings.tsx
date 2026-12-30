import { useQueryClient } from '@tanstack/react-query'
import { Trash2 } from '@/components/icons'
import { useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { client } from '../games/game-api'
import { useAccount } from './account'
import { ImagePicker } from './image-picker'

export const hudSchema = z.object({
  mode: z.enum(['hall', 'audience']),
  height: z.number(),
  side: z.number(),
  bottom: z.number(),
  gap: z.number(),
  timer: z.number(),
  red: z.string(),
  black: z.string(),
  page: z.number(),
  logo: z.boolean(),
  sponsors: z.boolean(),
  photos: z.boolean(),
  fouls: z.boolean(),
  nominations: z.boolean(),
  points: z.boolean(),
  roles: z.boolean(),
  nights: z.boolean(),
  auto: z.boolean(),
})
export type HUD = z.infer<typeof hudSchema>
const sliders = [
  ['height', 'Высота', 145, 320],
  ['side', 'По бокам', 0, 300],
  ['bottom', 'Снизу', 0, 250],
  ['gap', 'Интервал', 0, 28],
  ['timer', 'Таймер', 50, 150],
] as const
const toggles = [
  ['roles', 'Роли'],
  ['nights', 'Ночные действия'],
  ['fouls', 'Фолы'],
  ['nominations', 'Выставления'],
  ['points', 'Баллы'],
  ['photos', 'Фото игроков'],
  ['logo', 'Логотип события'],
  ['sponsors', 'Логотипы спонсоров'],
] as const

function Sponsors({ id }: { id: string }) {
  const account = useAccount()
  const cache = useQueryClient()
  const [error, setError] = useState(false)
  async function remove(scope: string) {
    setError(false)
    try {
      const r = await client.POST('/api/v1/images', {
        body: { scope, target: id, image: '' },
      })
      if (!r.response.ok) throw Error()
      await cache.invalidateQueries({ queryKey: ['account'] })
    } catch {
      setError(true)
    }
  }
  return (
    <>
      {(['sponsor1', 'sponsor2'] as const).map((scope, i) => {
        const version = account.images[scope + ':' + id]
        return (
          <div key={scope} className="hud-sponsor">
            {version ? (
              <img
                alt={'Спонсор ' + (i + 1)}
                src={'/api/v1/images/' + version}
              />
            ) : (
              <span>№ {i + 1}</span>
            )}
            <ImagePicker id={id} scope={scope} />
            {version && (
              <button
                type="button"
                className="dir-edit"
                aria-label={'Убрать логотип ' + (i + 1)}
                onClick={() => remove(scope)}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )
      })}
      {error && <p role="alert">Не удалось удалить логотип</p>}
    </>
  )
}

export function HudSettings({
  id,
  draft,
  update,
  save,
  cancel,
  busy,
  changedMode,
  slot,
}: {
  id: string
  draft: HUD
  update: (value: HUD) => void
  save: () => void
  cancel: () => void
  busy: boolean
  changedMode: boolean
  slot: number
}) {
  return (
    <section className="hud-settings app-panel">
      <fieldset disabled={busy}>
        <legend>Плашки игроков</legend>
        {sliders.map(([key, label, min, max]) => (
          <label key={key}>
            {label}
            <input
              type="range"
              min={min}
              max={max}
              value={draft[key]}
              onChange={(ev) =>
                update({ ...draft, [key]: ev.target.valueAsNumber })
              }
            />
            <output>
              {draft[key]}
              {key === 'timer' ? '%' : ' px'}
            </output>
          </label>
        ))}
        {(['red', 'black'] as const).map((key) => (
          <label key={key}>
            {key === 'red' ? 'Мирные' : 'Мафия'}
            <input
              type="color"
              value={draft[key]}
              onChange={(ev) => update({ ...draft, [key]: ev.target.value })}
            />
          </label>
        ))}
      </fieldset>
      <fieldset disabled={busy}>
        <legend>В эфире</legend>
        <select
          aria-label="Режим HUD"
          value={draft.mode}
          onChange={(ev) => {
            const audience = ev.target.value === 'audience'
            update({
              ...draft,
              mode: audience ? 'audience' : 'hall',
              roles: audience,
              nights: audience,
            })
          }}
        >
          <option value="hall">Зал</option>
          <option value="audience">Зрительский эфир</option>
        </select>
        {toggles.map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={draft[key]}
              disabled={
                draft.mode === 'hall' && (key === 'roles' || key === 'nights')
              }
              onChange={(ev) => update({ ...draft, [key]: ev.target.checked })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Трансляция</legend>
        <label>
          <input
            type="checkbox"
            checked={draft.auto}
            onChange={(ev) => update({ ...draft, auto: ev.target.checked })}
          />
          Автопереключение
        </label>
        <p>
          После окончания игры в эфир выйдет победа.
          {!!slot &&
            ' Когда начнётся следующий тур, HUD покажет новую игру этого стола.'}
        </p>
        <strong>Спонсоры</strong>
        <p>Загруженные логотипы сразу обновятся на всех столах.</p>
        <Sponsors id={id} />
      </fieldset>
      <div className="hud-footer">
        {changedMode && (
          <span className="hud-note">
            При смене режима замените ссылку в OBS.
          </span>
        )}
        <button
          type="button"
          className="dir-edit"
          disabled={busy}
          onClick={cancel}
        >
          Отмена
        </button>
        <Button className="app-primary" disabled={busy} onClick={save}>
          Сохранить настройки
        </Button>
      </div>
    </section>
  )
}
