import type { ReactNode } from 'react'
import { Avatar } from '../access/account'
import { adminPrefix } from '../access/management'
import type { Club, Profile } from './api'
import './player-card.css'

type Props = {
  player: Profile
  club?: Club
  role?: string
}

const score = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })

export function PlayerAvatar({
  player,
  className = 'deck-icon',
}: Pick<Props, 'player'> & { className?: string }) {
  return (
    <span
      className={className}
      data-frame={player.appearance.frame}
      aria-hidden="true"
    >
      <Avatar
        scope="player"
        id={player.id}
        fallback={Array.from(player.name)[0]?.toUpperCase()}
      />
    </span>
  )
}

function PlayerScore({ player, hint }: { player: Profile; hint?: ReactNode }) {
  return (
    <span className="elo-card">
      <b>{score.format(player.elo)}</b>
      <span>Elo{hint}</span>
    </span>
  )
}

export function PlayerProfileCard({
  player,
  preview = false,
  hint,
  action,
}: {
  player: Profile
  preview?: boolean
  hint?: ReactNode
  action?: ReactNode
}) {
  const Heading = preview ? 'strong' : 'h1'
  return (
    <div
      className={
        preview
          ? 'look-banner dir-player-card'
          : 'app-panel profile-id dir-player-card'
      }
      data-background={player.appearance.background}
    >
      <div className="player-cover">
        {player.appearance.background !== 'base' && (
          <span className="scene-art player-art" aria-hidden="true" />
        )}
        <PlayerAvatar player={player} className="dir-icon" />
        <div className="player-copy">
          <Heading data-nick={player.appearance.nicknameColor}>
            {player.name}
          </Heading>
          <div className="player-aliases">@{player.alias}</div>
          {player.city && <div className="player-role">{player.city}</div>}
          {action}
        </div>
      </div>
      <PlayerScore player={player} hint={hint} />
    </div>
  )
}

export function PlayerCardFace({ player, club, role }: Props) {
  return (
    <>
      <div
        className="player-cover"
        data-background={player.appearance.background}
      >
        {player.appearance.background !== 'base' && (
          <span className="scene-art player-art" aria-hidden="true" />
        )}
        <PlayerAvatar player={player} className="dir-icon" />
        <div className="player-copy">
          <h3>
            <span data-nick={player.appearance.nicknameColor}>
              {player.name}
            </span>
          </h3>
          <div className="player-aliases">
            <span>@{player.alias}</span>
            {club && (
              <>
                {' '}
                <span className="player-membership">
                  состоит в <span>@{club.alias}</span>
                </span>
              </>
            )}
          </div>
          {role && <small className="player-role">{role}</small>}
        </div>
      </div>
      <PlayerScore player={player} />
    </>
  )
}

export function PlayerCard(props: Props) {
  return (
    <a
      className="app-panel dir-card dir-player-card"
      href={adminPrefix + '/players/' + props.player.alias}
    >
      <PlayerCardFace {...props} />
    </a>
  )
}
