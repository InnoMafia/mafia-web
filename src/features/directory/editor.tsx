import { inAdmin, adminPrefix } from '../access/management'
import { ImagePicker } from '../access/image-picker'
import { Avatar, useManagement } from '../access/account'
import { useRef, useState } from 'react'
import { Plus, Settings, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  methods,
  save,
  type Competition,
  type Club,
  type Profile,
  type Section,
} from './api'
const actions = {
  clubs: 'Создать клуб',
  players: 'Добавить игрока',
  ratings: 'Создать рейтинг',
  tournaments: 'Создать турнир',
}
export function Editor({
  kind,
  clubs,
  record,
  clubId,
}: {
  kind: Section
  clubs: Club[]
  record?: Club | Profile | Competition
  clubId?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const profile = record && 'alias' in record ? record : undefined
  const event = record && 'kind' in record ? record : undefined
  const [alias, setAlias] = useState(profile?.alias ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const player = kind === 'players'
  const u = useManagement()
  const override = inAdmin && u.admin
  const available =
    profile && !override ? u.aliasAvailable[profile.id] : undefined
  const scope = (
    {
      players: 'player',
      clubs: 'club',
      ratings: 'rating',
      tournaments: 'tournament',
    } as const
  )[kind]
  if (!u.id) return null
  if (kind === 'players' && !override && (!record || record.id !== u.id))
    return null
  if (kind === 'clubs' && record && !u.clubs[record.id]) return null
  if (event) {
    if (!(u.manage[event.id] || u.organizer[event.id])) return null
  } else if (kind === 'ratings' || kind === 'tournaments') {
    clubs = clubs.filter(
      (c) => u.clubs[c.id] || (kind === 'ratings' && u.clubJudge[c.id]),
    )
    if (!clubs.length || (clubId && !clubs.some((c) => c.id === clubId)))
      return null
  }
  const action = record
    ? kind === 'tournaments'
      ? 'Название и логотип'
      : 'Настройки'
    : actions[kind]
  const title = record
    ? {
        players: 'Настройки профиля',
        clubs: 'Настройки клуба',
        ratings: 'Настройки рейтинга',
        tournaments: 'Настройки турнира',
      }[kind]
    : action
  return (
    <>
      <Button
        className={record ? 'dir-edit' : 'app-primary'}
        onClick={() => {
          dialog.current?.querySelector('form')?.reset()
          dialog.current?.showModal()
        }}
      >
        {record ? <Settings /> : <Plus />}
        {action}
      </Button>
      <dialog
        ref={dialog}
        className="dir-dialog"
        aria-label={title}
        onClose={() => {
          setAlias(profile?.alias ?? '')
          setError('')
        }}
      >
        <div className="dir-line px-6 pt-5">
          <h2>{title}</h2>
          <button
            type="button"
            aria-label="Закрыть"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        {record && (
          <div className="flex items-center gap-4 px-6 pt-5">
            <span className="dir-icon">
              <Avatar
                scope={scope}
                id={record.id}
                fallback={record.name.slice(0, 1).toUpperCase()}
              />
            </span>
            <ImagePicker scope={scope} id={record.id} />
          </div>
        )}
        <form
          className="dir-form"
          onSubmit={async (ev) => {
            ev.preventDefault()
            if (busy) return
            setBusy(true)
            setError('')
            try {
              window.location.assign(
                adminPrefix +
                  (await save(
                    kind,
                    new FormData(ev.currentTarget),
                    record,
                    override,
                  )),
              )
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Ошибка сохранения')
              setBusy(false)
            }
          }}
        >
          <label>
            {player ? 'Ник' : 'Название'}
            <input
              name="name"
              required
              maxLength={player ? 40 : kind === 'clubs' ? 80 : 100}
              defaultValue={record?.name}
            />
          </label>
          {(player || kind === 'clubs') && (
            <>
              <label>
                Alias
                <input
                  name="alias"
                  aria-label="Alias"
                  placeholder={player ? 'impulse' : 'innomafia'}
                  required
                  pattern="[a-zA-Z0-9_]{3,24}"
                  title="От 3 до 24 символов. Латиница, цифры и подчёркивание"
                  value={alias}
                  readOnly={!!available}
                  onChange={(ev) =>
                    setAlias(ev.target.value.replace(/^@/, '').toLowerCase())
                  }
                />
                {record && (
                  <small>
                    {override
                      ? 'Администратор может менять alias без ожидания.'
                      : available
                        ? 'Следующая смена доступна ' +
                          new Date(available).toLocaleString('ru-RU', {
                            dateStyle: 'long',
                            timeStyle: 'short',
                          })
                        : 'Alias можно менять раз в месяц.'}
                  </small>
                )}
              </label>
              <label>
                Город
                <input
                  name="city"
                  maxLength={80}
                  defaultValue={profile?.city}
                />
              </label>
            </>
          )}
          {kind === 'clubs' ? (
            <label>
              Описание
              <textarea
                name="description"
                rows={3}
                maxLength={1000}
                defaultValue={
                  record && 'description' in record ? record.description : ''
                }
              />
            </label>
          ) : event ? (
            <input type="hidden" name="clubId" value={event.clubId} />
          ) : player && !override && record && 'clubId' in record ? (
            <input type="hidden" name="clubId" value={record.clubId} />
          ) : (
            <label>
              Клуб
              <select
                name="clubId"
                required={!player}
                defaultValue={
                  record && 'clubId' in record
                    ? record.clubId
                    : (clubId ?? (player ? '' : clubs[0]?.id))
                }
              >
                {player && <option value="">Без клуба</option>}
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · @{c.alias}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === 'ratings' && (
            <>
              <label>
                Способ подсчёта
                <select name="method" defaultValue={event?.method}>
                  {Object.entries(methods).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Минимум игр
                <input
                  type="number"
                  name="minimum"
                  required
                  min={0}
                  defaultValue={event?.minimum ?? 0}
                />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" className="app-primary" disabled={busy}>
            {record ? 'Сохранить' : action}
          </Button>
        </form>
      </dialog>
    </>
  )
}
