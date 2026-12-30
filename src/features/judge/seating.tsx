import { PlayerAvatar } from '../directory/player-card'
import { useDirectory, matchPlayer } from '../directory/api'
import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Shuffle, Copy } from '@/components/icons'
import type { SendAction } from './game'
import type { Game, Player } from './game-state'

export function PlayerNameField({
  player,
  players,
  locked,
  place,
  exitReason,
  send,
}: {
  player: Player
  players: Player[]
  locked: boolean
  place: number
  exitReason?: string
  send: SendAction
}) {
  const directory = useDirectory()
  const [value, setValue] = useState(player.name)
  const [box, setBox] = useState<DOMRect | null>(null)
  const [active, setActive] = useState(-1)
  const [warning, setWarning] = useState('')
  const chosen = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const open = box !== null
  useEffect(() => {
    if (!open) return
    function align() {
      if (inputRef.current) setBox(inputRef.current.getBoundingClientRect())
    }
    window.addEventListener('resize', align)
    window.addEventListener('scroll', align, true)
    return () => {
      window.removeEventListener('resize', align)
      window.removeEventListener('scroll', align, true)
    }
  }, [open])
  const matches = (directory.data?.players ?? [])
    .filter(
      (p) =>
        matchPlayer(p, value) &&
        !players.some((o) => o.seat !== player.seat && o.profileId === p.id),
    )
    .sort(
      (a, b) =>
        Number('@' + b.alias === value.toLowerCase()) -
        Number('@' + a.alias === value.toLowerCase()),
    )
    .slice(0, 6)
  const alias =
    directory.data?.players.find((p) => p.id === player.profileId)?.alias ??
    player.alias
  const duplicate =
    alias &&
    players.some((p) => p.seat !== player.seat && p.name === player.name)
  const listId = 'profiles-' + place
  const above = box && box.bottom + 270 > window.innerHeight && box.top > 280
  function choose(p: (typeof matches)[number]) {
    chosen.current = true
    setWarning('')
    setValue(p.name)
    setBox(null)
    if (p.id !== player.profileId || p.name !== player.name)
      send({ type: 'rename', id: player.seat, name: p.name, playerId: p.id })
  }
  const label = alias ? '@' + alias : ''
  return (
    <>
      <input
        ref={inputRef}
        className="judge-field judge-player-nick"
        aria-label={'Ник игрока ' + place}
        title={[label, exitReason, warning].filter(Boolean).join(' · ')}
        readOnly={locked}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={!!box}
        aria-controls={box ? listId : undefined}
        aria-activedescendant={
          box && active >= 0 ? listId + '-' + active : undefined
        }
        value={
          duplicate && !box && value === player.name
            ? player.name + ' @' + alias
            : value
        }
        maxLength={256}
        autoComplete="off"
        placeholder="Ник игрока"
        onChange={(ev) => {
          setValue(ev.target.value)
          setBox(ev.currentTarget.getBoundingClientRect())
          setActive(-1)
          chosen.current = false
          setWarning('')
        }}
        onFocus={(ev) => {
          if (!locked) {
            chosen.current = false
            setBox(ev.currentTarget.getBoundingClientRect())
            setActive(-1)
          }
        }}
        onBlur={() => {
          setBox(null)
          if (locked || chosen.current) return
          const name = value.trim()
          if (name === player.name) return
          if (name.startsWith('@')) {
            const exact = matches.find(
              (p) => '@' + p.alias === name.toLowerCase(),
            )
            if (exact) choose(exact)
            else {
              setWarning('Профиль не найден или уже за столом')
              setValue(player.name)
            }
            return
          }
          send({ type: 'rename', id: player.seat, name })
        }}
        onKeyDown={(event) => {
          if (locked || event.nativeEvent.isComposing) return
          if (event.key === 'Escape') {
            setBox(null)
            setValue(player.name)
            chosen.current = true
            return
          }
          if (
            box &&
            matches.length &&
            (event.key === 'ArrowDown' || event.key === 'ArrowUp')
          ) {
            event.preventDefault()
            setActive(
              active < 0 && event.key === 'ArrowUp'
                ? matches.length - 1
                : (active +
                    (event.key === 'ArrowDown' ? 1 : matches.length - 1) +
                    matches.length) %
                    matches.length,
            )
            return
          }
          if (
            box &&
            (event.key === 'Enter' || event.key === 'Tab') &&
            matches[active]
          )
            choose(matches[active])
          const isTab = event.key === 'Tab'
          if (
            (!isTab && event.key !== 'Enter') ||
            event.nativeEvent.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
          )
            return
          const input = event.currentTarget
          const fields = Array.from(
            input
              .closest('table')
              ?.querySelectorAll<HTMLInputElement>('input.judge-player-nick') ??
              [],
          )
          const step = isTab && event.shiftKey ? -1 : 1
          const next = fields[fields.indexOf(input) + step]
          if (next) {
            event.preventDefault()
            next.focus()
            next.select()
          } else if (!isTab) {
            event.preventDefault()
            input.blur()
          }
        }}
      />
      {warning && (
        <small className="text-red-300" role="alert">
          {warning}
        </small>
      )}
      {box &&
        createPortal(
          <div
            id={listId}
            role="listbox"
            className="profile-options"
            style={{
              left: Math.max(4, Math.min(window.innerWidth - 304, box.left)),
              top: above ? undefined : box.bottom + 4,
              bottom: above ? window.innerHeight - box.top + 4 : undefined,
            }}
          >
            {matches.map((p, i) => (
              <button
                type="button"
                className="player-strip"
                data-background={p.appearance.background}
                id={listId + '-' + i}
                key={p.id}
                role="option"
                aria-selected={active === i}
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => {
                  choose(p)
                  inputRef.current?.blur()
                }}
              >
                <span className="player-compact">
                  <PlayerAvatar player={p} />
                  <span>
                    <b>
                      <span data-nick={p.appearance.nicknameColor}>
                        {p.name}
                      </span>
                    </b>{' '}
                    @{p.alias}
                    <small>
                      {
                        directory.data?.clubs.find((c) => c.id === p.clubId)
                          ?.name
                      }
                    </small>
                  </span>
                </span>
              </button>
            ))}
            {!matches.length && (
              <small>
                {directory.isError
                  ? 'Каталог недоступен'
                  : 'Нет подходящих профилей'}
              </small>
            )}
            {value.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => {
                  chosen.current = true
                  const name = value.trim()
                  send({ type: 'rename', id: player.seat, name })
                  inputRef.current?.blur()
                }}
              >
                Оставить гостем
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}

export function SeatingControls({
  gameNumber,
  game,
  send,
}: {
  gameNumber: number
  game: Game
  send: SendAction
}) {
  if (game.round) return null
  const occupied = game.players.filter((player) => player.name.trim()).length
  const unavailable =
    game.activityStarted || game.outcome
      ? 'Игра уже началась'
      : gameNumber <= 1
        ? 'Предыдущей игры ещё нет'
        : ''
  return (
    <div className="judge-controls flex-wrap">
      <span
        title={
          unavailable || 'Скопировать рассадку из предыдущей игры рейтинга'
        }
      >
        <Button
          className="judge-compact judge-secondary"
          disabled={!!unavailable}
          onClick={() => send({ type: 'copySeating' })}
        >
          <Copy aria-hidden="true" /> Из прошлой игры
        </Button>
      </span>
      <Button
        className="judge-compact judge-secondary"
        disabled={occupied < 2}
        onClick={() => send({ type: 'shuffleSeating' })}
      >
        <Shuffle aria-hidden="true" /> Перемешать
      </Button>
    </div>
  )
}
