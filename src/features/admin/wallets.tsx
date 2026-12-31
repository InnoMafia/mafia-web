import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { Coins, ChevronRight, Search } from '@/components/icons'
import { matchesSearch, searchPlaceholder } from '@/lib/search'
import { useAccount } from '../access/account'
import { fmt, type Directory } from '../directory/api'
import { Tabs, StoreDialog, productName, useShopChange } from './shop-controls'
import { request } from './request'

const scopes = { player: 'Игроки', club: 'Клубы' }
const operations = { credit: 'Начислить', debit: 'Списать' }
const walletList = z.object({
  wallets: z.array(z.object({ id: z.string(), net: z.int() })),
})
const entries = z.object({
  history: z.array(
    z.object({
      happened: z.string(),
      amount: z.int(),
      reason: z.string(),
      actor: z.string(),
      item: z.string(),
    }),
  ),
})
type Wallet = { target: string; name: string; alias: string; net: number }
const amountLabel = (n: number) => (n > 0 ? '+' : '') + fmt(n)
function Ledger({ target }: { target: string }) {
  const { shop, id } = useAccount()
  const query = useQuery({
    queryKey: ['walletHistory', id, target],
    queryFn: async () =>
      entries.parse(await request({ action: 'walletHistory', target })),
  })
  if (!query.data)
    return <p>{query.isError ? 'Не удалось загрузить историю' : 'Загрузка…'}</p>
  return (
    <section className="store-ledger">
      <h3>Операции и покупки</h3>
      {!query.data.history.length && <small>Операций пока нет</small>}
      {query.data.history.map(
        ({ amount, happened, reason, actor, item }, index) => (
          <div key={index}>
            <span>{item ? 'Покупка ' + productName(item, shop) : reason}</span>
            <b data-negative={amount < 0}>{amountLabel(amount)}</b>
            <small>
              {new Date(happened).toLocaleString('ru-RU', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}{' '}
              @{actor}
            </small>
          </div>
        ),
      )}
    </section>
  )
}

function EditBalance({
  wallet,
  close,
  saved,
}: {
  wallet: Wallet
  close: () => void
  saved: (amount: number) => void
}) {
  const [mode, choose] = useState<keyof typeof operations>('credit')
  const [value, setValue] = useState('')
  const [reason, comment] = useState('')
  const [requestId] = useState(() => crypto.randomUUID())
  const amount = Number(value) * (mode === 'credit' ? 1 : -1)
  const next = wallet.net + amount
  const update = useShopChange(() => saved(amount))
  const insufficient = amount < 0 && next < 0
  return (
    <StoreDialog title={wallet.name} close={close} busy={update.isPending}>
      <form
        className="dir-form"
        onSubmit={(e) => {
          e.preventDefault()
          update.mutate({
            action: 'adjustWallet',
            target: wallet.target,
            reason: reason.trim(),
            value: JSON.stringify({ amount, requestId, expected: wallet.net }),
          })
        }}
      >
        <div className="admin-row">
          <span>@{wallet.alias}</span>
          <b>Баланс {fmt(wallet.net)}</b>
        </div>
        <Tabs<keyof typeof operations>
          options={operations}
          active={mode}
          change={choose}
        />
        <label>
          Сумма в поинтах
          <input
            required
            type="number"
            min={1}
            max={1000000}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <label>
          Причина
          <input
            required
            minLength={3}
            maxLength={300}
            value={reason}
            onChange={(e) => comment(e.target.value)}
          />
        </label>
        {insufficient ? (
          <p role="alert">Недостаточно поинтов</p>
        ) : (
          !!amount && (
            <p>
              После операции <b>{fmt(next)}</b>
            </p>
          )
        )}
        {update.error && <p role="alert">{update.error.message}</p>}
        <button
          type="submit"
          className="app-primary"
          disabled={
            insufficient ||
            !amount ||
            reason.trim().length < 3 ||
            update.isPending
          }
        >
          {operations[mode]} {fmt(Math.abs(amount))}
        </button>
      </form>
      <Ledger target={wallet.target} />
    </StoreDialog>
  )
}

export function Wallets({ directory }: { directory: Directory }) {
  const { id } = useAccount()
  const [kind, select] = useState<keyof typeof scopes>('player')
  const [search, filter] = useState('')
  const [page, go] = useState(0)
  const [editing, edit] = useState<Wallet>()
  const [message, notify] = useState('')
  const people = (
    kind === 'player' ? directory.players : directory.clubs
  ).filter((p) => matchesSearch(search, p.name, '@' + p.alias))
  const count = Math.ceil(people.length / 10)
  const current = Math.min(page, Math.max(0, count - 1))
  const rows = people.slice(current * 10, current * 10 + 10)
  const ids = rows.map((p) => p.id)
  const query = useQuery({
    queryKey: ['wallets', id, kind, ids],
    enabled: !!ids.length,
    queryFn: async () =>
      walletList.parse(
        await request({
          action: 'wallets',
          target: kind,
          value: JSON.stringify({ ids }),
        }),
      ),
  })
  return (
    <>
      <div className="admin-row">
        <Tabs<keyof typeof scopes>
          options={scopes}
          active={kind}
          change={(k) => {
            select(k)
            filter('')
            go(0)
            notify('')
          }}
        />
        <label className="games-search">
          <Search size={18} />
          <input
            aria-label={searchPlaceholder}
            type="search"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => {
              filter(e.target.value)
              go(0)
            }}
          />
        </label>
      </div>
      {message && <p role="status">{message}</p>}
      {!ids.length ? (
        <p>Ничего не найдено</p>
      ) : query.isError ? (
        <p role="alert">
          Не удалось загрузить балансы.{' '}
          <button onClick={() => query.refetch()}>Повторить</button>
        </p>
      ) : !query.data ? (
        <p>Загрузка…</p>
      ) : (
        <div className="store-accounts">
          {rows.map(({ id, name, alias }) => {
            const wallet = query.data.wallets.find((w) => w.id === id)
            if (!wallet) return null
            return (
              <button
                key={id}
                onClick={() => {
                  notify('')
                  edit({
                    target: kind + ':' + id,
                    name,
                    alias,
                    net: wallet.net,
                  })
                }}
              >
                <span>
                  <b>{name}</b>
                  <small>@{alias}</small>
                </span>
                <b data-negative={wallet.net < 0}>
                  <Coins size={18} />
                  {fmt(wallet.net)}
                </b>
                <ChevronRight size={17} />
              </button>
            )
          })}
        </div>
      )}
      {count > 1 && (
        <div className="admin-row">
          <button
            className="dir-edit"
            disabled={!current}
            onClick={() => go(current - 1)}
          >
            Назад
          </button>
          {current + 1} / {count}
          <button
            className="dir-edit"
            disabled={current + 1 >= count}
            onClick={() => go(current + 1)}
          >
            Далее
          </button>
        </div>
      )}
      {editing && (
        <EditBalance
          wallet={editing}
          close={() => edit(undefined)}
          saved={(amount) => {
            notify('@' + editing.alias + '  ' + amountLabel(amount))
            edit(undefined)
          }}
        />
      )}
    </>
  )
}
