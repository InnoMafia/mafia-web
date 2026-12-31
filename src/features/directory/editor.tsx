import { CreateButton } from '@/components/create-button'
import { AppearanceEditor } from './appearance-editor'
import type { Appearance } from './appearance-model'
import { AliasInput } from '@/components/alias-input'
import {
  inAdmin,
  adminPrefix,
  clubRight,
  eventRight,
  site,
} from '../access/management'
import { SettingsPage, SaveBar } from './controls'
import { newTournamentSettings, TournamentFields } from './tournament-fields'
import { CiOption } from './ci-option'
import { EventLogo } from './event-logo'
import { RatingStatus } from './finish'
import { DeleteEntry } from './delete-entry'
import { client } from '../games/game-api'
import { ImagePicker } from '../access/image-picker'
import { Avatar, useManagement } from '../access/account'
import { useRef, useState } from 'react'
import { X } from '@/components/icons'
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
  players = [],
  record,
  clubId,
}: {
  kind: Section
  clubs: Club[]
  players?: Profile[]
  record?: Club | Profile | Competition
  clubId?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState(
    location.hash === '#appearance' ? 'appearance' : '',
  )
  const club = record && 'description' in record ? record : undefined
  const profile = record && 'alias' in record ? record : undefined
  const event = record && 'kind' in record ? record : undefined
  const [appearance, setAppearance] = useState<Appearance>()
  const [name, setName] = useState(record?.name ?? '')
  const [alias, setAlias] = useState(profile?.alias ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [cup, setCup] = useState(newTournamentSettings)
  const [selectedClub, setSelectedClub] = useState('')
  const [session, setSession] = useState(0)
  const tournament = kind === 'tournaments' && !record
  const player = kind === 'players'
  const u = useManagement()
  const override = inAdmin && (u.admin || (player && site(u, 'profiles')))
  const ownedClub =
    player && record && 'clubId' in record
      ? clubs.find((c) => c.id === record.clubId && c.ownerId === record.id)
      : undefined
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
  if (kind === 'clubs' && !record && u.clubId) return null
  if (kind === 'clubs' && record && !clubRight(u, record.id, 'settings'))
    return null
  if (event) {
    if (
      !['settings', 'finish', 'delete'].some((k) => eventRight(u, event.id, k))
    )
      return null
  } else if (kind === 'ratings' || kind === 'tournaments') {
    clubs = clubs.filter((c) =>
      clubRight(
        u,
        c.id,
        kind === 'ratings' ? 'rating.create' : 'tournament.create',
      ),
    )
    if (!clubs.length || (clubId && !clubs.some((c) => c.id === clubId)))
      return null
  }

  const fixedClub =
    event?.clubId ||
    (!player && (clubId || (clubs.length === 1 ? clubs[0].id : undefined)))
  const action = actions[kind]
  const canPublish =
    tournament &&
    clubRight(u, fixedClub || selectedClub || clubs[0].id, 'publish')
  const main = {
    players: 'Профиль',
    clubs: 'О клубе',
    ratings: 'О рейтинге',
    tournaments: 'О турнире',
  }[kind]
  const title = {
    players: 'Настройки профиля',
    clubs: 'Настройки клуба',
    ratings: 'Настройки рейтинга',
    tournaments: 'Настройки турнира',
  }[kind]
  const to = '/' + kind + '/' + (profile?.alias ?? event?.id ?? '')
  const canEdit =
    !event || (eventRight(u, event.id, 'settings') && !event.closed)
  const canFinish = event && eventRight(u, event.id, 'finish')
  const removable =
    club && u.clubs[club.id]
      ? club
      : event && eventRight(u, event.id, 'delete')
        ? event
        : undefined
  const ownProfile =
    player && !inAdmin && record && 'appearance' in record ? record : undefined
  const sections: Record<string, string> = {
    ...(canEdit || canFinish ? { main } : {}),
    ...(ownProfile ? { appearance: 'Оформление', account: 'Аккаунт' } : {}),
    ...(removable
      ? { delete: club ? 'Удаление клуба' : 'Удаление рейтинга' }
      : {}),
  }
  if (event && !Object.keys(sections).length)
    return <p className="dir-empty">Рейтинг завершён</p>
  const current = Object.hasOwn(sections, selected)
    ? selected
    : Object.keys(sections)[0]
  const fields = canEdit ? (
    <form
      className="dir-form"
      key={session}
      hidden={current !== 'main' && current !== 'appearance'}
      onInvalidCapture={(ev) => {
        const details = (ev.target as HTMLElement).closest('details')
        if (details) details.open = true
        const el = (ev.target as HTMLElement).closest<HTMLElement>(
          '[data-part]',
        )
        if (record && el?.dataset.part && el.hidden) {
          ev.preventDefault()
          select(el.dataset.part)
          setError('Проверьте заполнение полей.')
        }
      }}
      onSubmit={async (ev) => {
        ev.preventDefault()
        if (busy || loading) return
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
                appearance,
                !record && !player
                  ? ev.currentTarget
                      .querySelector('canvas')
                      ?.toDataURL('image/jpeg', 0.93)
                      .split(',')[1]
                  : undefined,
                tournament
                  ? { ...cup, Hidden: canPublish && cup.Hidden }
                  : undefined,
              )),
          )
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Ошибка сохранения')
          setBusy(false)
        }
      }}
    >
      <div
        className="edit-group"
        data-part="main"
        hidden={!!record && current !== 'main'}
      >
        {!record && !player && (
          <div className="identity-image">
            <ImagePicker inline scope={scope} id="" onLoading={setLoading} />
          </div>
        )}
        {record && (
          <div className="identity-image">
            {event ? (
              <EventLogo event={event} />
            ) : (
              <span
                className="dir-icon"
                data-frame={appearance?.frame ?? ownProfile?.appearance.frame}
              >
                <Avatar
                  scope={scope}
                  id={record.id}
                  fallback={record.name.slice(0, 1).toUpperCase()}
                />
              </span>
            )}
            <ImagePicker scope={scope} id={record.id} />
          </div>
        )}
        <label>
          {player ? 'Ник' : 'Название'}
          <input
            name="name"
            placeholder={player ? 'Ваш ник' : undefined}
            required
            maxLength={player ? 40 : kind === 'clubs' ? 80 : 100}
            defaultValue={record?.name}
            onChange={ownProfile ? (e) => setName(e.target.value) : undefined}
          />
        </label>
        {(player || kind === 'clubs') && (
          <>
            <label>
              Алиас
              <AliasInput
                club={!player}
                aria-label="Alias"
                value={alias}
                aria-describedby={
                  record ? 'alias-limit-' + record.id : undefined
                }
                readOnly={!!available}
                onValueChange={setAlias}
              />
              {record && (
                <small
                  className={
                    available || alias !== profile?.alias
                      ? undefined
                      : 'alias-limit'
                  }
                  id={'alias-limit-' + record.id}
                >
                  {override
                    ? 'Администратор может менять алиас без ожидания.'
                    : available
                      ? 'Следующая смена доступна ' +
                        new Date(available).toLocaleString('ru-RU', {
                          dateStyle: 'long',
                          timeStyle: 'short',
                        })
                      : 'Алиас можно менять раз в месяц.'}
                </small>
              )}
            </label>
            <label>
              Город
              <input name="city" maxLength={80} defaultValue={profile?.city} />
            </label>
          </>
        )}
        {kind === 'clubs' && (
          <>
            <label>
              Адрес
              <input
                name="address"
                maxLength={300}
                placeholder="Улица, дом, этаж или аудитория"
                defaultValue={club?.address}
              />
            </label>
            <label>
              Описание
              <textarea
                name="description"
                rows={3}
                maxLength={1000}
                defaultValue={club?.description}
              />
            </label>
            <label>
              Telegram
              <input
                name="telegram"
                inputMode="url"
                maxLength={512}
                placeholder="https://t.me/…"
                defaultValue={club?.telegram}
              />
            </label>
            <label>
              ВКонтакте
              <input
                name="vk"
                inputMode="url"
                maxLength={512}
                placeholder="https://vk.com/…"
                defaultValue={club?.vk}
              />
            </label>
          </>
        )}
        {kind !== 'clubs' &&
          (fixedClub ? (
            <input type="hidden" name="clubId" value={fixedClub} />
          ) : override && ownedClub ? (
            <>
              <input type="hidden" name="clubId" value={ownedClub.id} />
              <p>
                Руководитель клуба «{ownedClub.name}». Чтобы сменить клуб,{' '}
                <a className="club-alias" href="/admin/transfer">
                  передайте управление
                </a>{' '}
                другому игроку.
              </p>
            </>
          ) : player &&
            (!override || !u.admin) &&
            record &&
            'clubId' in record ? (
            <input type="hidden" name="clubId" value={record.clubId} />
          ) : (
            <label>
              Клуб
              <select
                name="clubId"
                required={!player}
                onChange={
                  tournament
                    ? (ev) => setSelectedClub(ev.target.value)
                    : undefined
                }
                defaultValue={
                  record && 'clubId' in record
                    ? record.clubId
                    : (clubId ?? (player ? '' : clubs[0]?.id))
                }
              >
                {player && <option value="">Без клуба</option>}
                {(!player || u.admin) &&
                  clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} @{c.alias}
                    </option>
                  ))}
              </select>
            </label>
          ))}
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
            <CiOption enabled={event?.ciEnabled ?? false} />
          </>
        )}
      </div>
      {ownProfile && current === 'appearance' && (
        <AppearanceEditor
          player={ownProfile}
          club={clubs.find((c) => c.id === ownProfile.clubId)}
          name={name}
          alias={alias}
          value={appearance ?? ownProfile.appearance}
          change={setAppearance}
        />
      )}
      {tournament && (
        <>
          <TournamentFields
            x={cup}
            set={setCup}
            players={players}
            canPublish={canPublish}
          />
          <details className="create-streams">
            <summary>Трансляции</summary>
            <TournamentFields x={cup} set={setCup} streams />
          </details>
        </>
      )}
      {record && error && <p role="alert">{error}</p>}
      {record ? (
        <SaveBar to={to} busy={busy} />
      ) : (
        <div className="create-save">
          {error && <p role="alert">{error}</p>}
          <Button
            type="submit"
            className="app-primary"
            disabled={busy || loading}
          >
            {action}
          </Button>
        </div>
      )}
    </form>
  ) : null
  if (record)
    return (
      <SettingsPage
        title={title}
        to={to}
        back={player ? 'К профилю' : club ? 'К клубу' : 'К рейтингу'}
        current={current}
        sections={sections}
        select={select}
      >
        {fields}
        {current === 'account' && (
          <AccountSettings email={u.email ?? ''} to={to} />
        )}
        {current === 'main' && canFinish && (
          <div className="settings-operation">
            <RatingStatus event={event} />
          </div>
        )}
        {current === 'delete' && removable && (
          <div className="settings-operation">
            <p>Завершённые партии и личная статистика игроков сохранятся.</p>
            <DeleteEntry entry={removable} />
          </div>
        )}
      </SettingsPage>
    )
  return (
    <>
      <CreateButton
        aria-label={action}
        onClick={() => {
          if (dialog.current) dialog.current.scrollTop = 0
          dialog.current?.showModal()
        }}
      >
        {action}
      </CreateButton>
      <dialog
        ref={dialog}
        className="dir-dialog"
        data-create={kind}
        onCancel={(ev) => {
          if (busy || loading) ev.preventDefault()
        }}
        aria-label={action}
        onClose={() => {
          setAlias('')
          setSelectedClub('')
          setSession((v) => v + 1)
          setCup(newTournamentSettings())
          setError('')
        }}
      >
        <div className="dir-line px-6 pt-5">
          <h2>{action}</h2>
          <button
            type="button"
            aria-label="Закрыть"
            disabled={busy || loading}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} weight="bold" />
          </button>
        </div>
        {fields}
      </dialog>
    </>
  )
}
function AccountSettings({ email, to }: { email: string; to: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form
      className="dir-form"
      onSubmit={async (ev) => {
        ev.preventDefault()
        if (busy) return
        const data = new FormData(ev.currentTarget)
        const next = String(data.get('email')).trim().toLowerCase()
        if (next === email) {
          setError('Укажите новую почту.')
          return
        }
        setBusy(true)
        setError('')
        try {
          const res = await client.POST('/api/v1/auth', {
            body: {
              action: 'email',
              email: next,
              password: String(data.get('password')),
            },
          })
          if (!res.response.ok)
            throw Error(
              res.response.status === 409
                ? 'Эта почта уже занята.'
                : res.error?.message || 'Проверьте почту и текущий пароль.',
            )
          location.assign(to)
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Ошибка сохранения')
          setBusy(false)
        }
      }}
    >
      <label>
        Почта для входа
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          defaultValue={email}
          maxLength={254}
        />
      </label>
      <label>
        Текущий пароль
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          maxLength={128}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <SaveBar to={to} busy={busy} />
    </form>
  )
}
