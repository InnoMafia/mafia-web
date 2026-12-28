import { MapPin, Search } from 'lucide-react'
import { useAccountQuery } from '../access/account'
import {
  isMember,
  personalClub,
  type Club,
  type Directory,
} from '../directory/api'
import { EventCounts } from '../directory/event-counts'
import { ClubMark } from '../directory/cards'
import './dashboard.css'

export function Dashboard({ d }: { d: Directory }) {
  const account = useAccountQuery()
  if (!account.data && account.isPending)
    return (
      <p className="dir-empty" role="status">
        Загрузка…
      </p>
    )
  if (!account.data)
    return (
      <p className="dir-empty" role="alert">
        Не удалось загрузить профиль. <a href="/">Повторить</a>
      </p>
    )
  const club = personalClub(d, account.data)
  return (
    <main>
      <ClubBanner club={club} d={d} />
    </main>
  )
}

export function ClubBanner({ club, d }: { club?: Club; d: Directory }) {
  return (
    <a
      className="home-club section-banner"
      href={club ? '/clubs/' + club.alias : '/clubs'}
    >
      {club ? (
        <div className="home-club-body">
          <ClubMark club={club} />
          <div className="home-club-info">
            <h1>{club.name}</h1>
            <span className="club-alias">@{club.alias}</span>
            <div className="home-club-meta">
              {club.city && (
                <span>
                  <MapPin size={17} aria-hidden />
                  {club.city}
                </span>
              )}
              <EventCounts
                players={d.players.filter((p) => isMember(p, club)).length}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="home-club-info home-club-search">
          <h1>
            Выберите клуб
            <br />в своём городе
          </h1>
          <span className="home-club-cta">
            <Search size={17} aria-hidden />
            Найти клуб
          </span>
        </div>
      )}
    </a>
  )
}
