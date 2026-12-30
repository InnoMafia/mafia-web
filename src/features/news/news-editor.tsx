import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Plus, Trash2 } from '@/components/icons'
import {
  categories,
  manageNews,
  newsDate,
  type NewsAction,
  type Post,
} from './news'
import { NewsCard, NewsIcon } from './news-card'
import './news.css'

const empty: Post = {
  id: '',
  revision: 0,
  body: '',
  title: '',
  category: 'update',
  publishedAt: '',
}

function status(p: Post) {
  if (!p.publishedAt) return 'Черновик'
  return Date.parse(p.publishedAt) > Date.now()
    ? 'Запланировано'
    : 'Опубликовано'
}
function localDate(iso: string) {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
const messages = {
  draft: 'Черновик сохранён',
  publish: 'Новость опубликована',
  schedule: 'Публикация запланирована',
  delete: 'Новость удалена',
}

export function NewsEditor({ accountId }: { accountId: string }) {
  const cache = useQueryClient()
  const [offset, setOffset] = useState(0)
  const [entry, setEntry] = useState<Post | null>(null)
  const [when, setWhen] = useState('')
  const [notice, setNotice] = useState('')
  const queryKey = ['admin', 'news', accountId]
  const { data, error, isPending } = useQuery({
    queryKey: [...queryKey, offset],
    queryFn: () => manageNews('list', offset),
    refetchInterval: 60000,
  })
  const save = useMutation({
    mutationFn: ({ action, post }: { action: NewsAction; post: Post }) =>
      manageNews(action, 0, post),
    onSuccess: (first, { action }) => {
      cache.setQueryData([...queryKey, 0], first)
      setOffset(0)
      setEntry(null)
      setNotice(messages[action])
      void cache.invalidateQueries({ queryKey: ['published-news'] })
      void cache.invalidateQueries({ queryKey: ['admin'] })
    },
  })
  function edit(post: Post | null) {
    save.reset()
    setNotice('')
    setEntry(post)
    setWhen(
      post && status(post) === 'Запланировано'
        ? localDate(post.publishedAt)
        : '',
    )
  }
  if (entry) {
    const live = status(entry) === 'Опубликовано'
    return (
      <div className="news-compose">
        <form
          className="app-panel dir-form news-editor"
          onSubmit={(ev) => {
            ev.preventDefault()
            if (save.isPending) return
            if (
              when &&
              live &&
              !window.confirm('Скрыть новость до выбранного времени?')
            )
              return
            save.mutate({
              action: when ? 'schedule' : 'publish',
              post: {
                ...entry,
                publishedAt: when ? new Date(when).toISOString() : '',
              },
            })
          }}
        >
          <div className="news-editor-title">
            <h2>{entry.id ? 'Редактирование' : 'Новый пост'}</h2>
          </div>
          <fieldset disabled={save.isPending}>
            <label>
              Заголовок
              <input
                autoFocus
                required
                maxLength={120}
                value={entry.title}
                onChange={(ev) =>
                  setEntry({ ...entry, title: ev.target.value })
                }
              />
            </label>
            <label>
              Текст публикации
              <textarea
                required
                rows={7}
                maxLength={5000}
                value={entry.body}
                onChange={(ev) => setEntry({ ...entry, body: ev.target.value })}
              />
            </label>
            <div className="news-options">
              <label>
                Тип публикации
                <select
                  value={entry.category}
                  onChange={(ev) =>
                    setEntry({
                      ...entry,
                      category: ev.target.value as Post['category'],
                    })
                  }
                >
                  {Object.entries(categories).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Дата и время (местные)
                <input
                  type="datetime-local"
                  value={when}
                  onChange={(ev) => setWhen(ev.target.value)}
                />
              </label>
            </div>
            {save.error && <p role="alert">{save.error.message}</p>}
            <div className="news-actions">
              <Button type="submit" className="app-primary">
                {when
                  ? 'Запланировать'
                  : live
                    ? 'Сохранить изменения'
                    : 'Опубликовать'}
              </Button>
              <button
                type="button"
                className="dir-edit"
                disabled={!entry.body.trim() || !entry.title.trim()}
                onClick={() => {
                  if (
                    !entry.publishedAt ||
                    window.confirm('Снять публикацию и сохранить как черновик?')
                  )
                    save.mutate({ action: 'draft', post: entry })
                }}
              >
                {entry.publishedAt ? 'В черновики' : 'Сохранить черновик'}
              </button>
              <button
                type="button"
                className="dir-edit"
                onClick={() => edit(null)}
              >
                Отмена
              </button>
            </div>
          </fieldset>
        </form>
        <section className="news-preview" aria-label="Предпросмотр">
          <h2>На главной</h2>
          <NewsCard
            view="preview"
            post={{
              ...entry,
              title: entry.title.trim() || 'Заголовок поста',
              body: entry.body.trim() || 'Здесь появится текст публикации.',
              publishedAt:
                when || (live ? entry.publishedAt : new Date().toISOString()),
            }}
          />
        </section>
      </div>
    )
  }
  return (
    <>
      <div className="news-actions">
        <Button
          type="button"
          className="app-primary"
          disabled={save.isPending}
          onClick={() => edit(empty)}
        >
          <Plus size={18} />
          Создать пост
        </Button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {(error || save.error) && (
        <p role="alert">{(error || save.error)?.message}</p>
      )}
      {isPending && <p>Загрузка…</p>}
      {data && (
        <div className="admin-list">
          {!data.posts.length && <p>Публикаций пока нет</p>}
          {data.posts.map((p) => (
            <article className="admin-row" key={p.id}>
              <div className="news-admin-title">
                <NewsIcon category={p.category} />
                <div>
                  <strong>{p.title}</strong>
                  <small>
                    {status(p)}
                    {p.publishedAt && ' · ' + newsDate(p.publishedAt)} ·{' '}
                    {categories[p.category]}
                  </small>
                </div>
              </div>
              <button
                className="dir-edit"
                type="button"
                disabled={save.isPending}
                onClick={() => edit(p)}
              >
                Редактировать
              </button>
              <button
                className="dir-edit admin-danger"
                type="button"
                aria-label={'Удалить «' + p.title + '»'}
                title="Удалить"
                disabled={save.isPending}
                onClick={() => {
                  if (window.confirm('Удалить «' + p.title + '»?')) {
                    setNotice('')
                    save.mutate({ action: 'delete', post: p })
                  }
                }}
              >
                <Trash2 size={18} />
              </button>
            </article>
          ))}
        </div>
      )}
      {(offset > 0 || data?.hasMore) && (
        <div className="news-actions">
          {offset > 0 && (
            <button
              type="button"
              className="dir-edit"
              onClick={() => setOffset(Math.max(0, offset - 10))}
            >
              Назад
            </button>
          )}
          {data?.hasMore && (
            <button
              type="button"
              className="dir-edit"
              onClick={() => setOffset(offset + data.posts.length)}
            >
              Далее
            </button>
          )}
        </div>
      )}
    </>
  )
}
