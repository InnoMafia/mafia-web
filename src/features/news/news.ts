import { z } from 'zod'
import { client } from '../games/game-api'

export const categories = {
  update: 'Обновление',
  feature: 'Новая функция',
  announcement: 'Анонс',
  maintenance: 'Технические работы',
}
const post = z.object({
  id: z.string(),
  revision: z.number(),
  title: z.string(),
  body: z.string(),
  category: z.enum(Object.keys(categories) as (keyof typeof categories)[]),
  publishedAt: z.string().default(''),
})
const page = z.object({
  posts: z.array(post).default([]),
  hasMore: z.boolean().default(false),
})
export type Post = z.infer<typeof post>
export type NewsAction = 'draft' | 'publish' | 'schedule' | 'delete'

export async function publishedNews(offset: number, signal: AbortSignal) {
  const res = await client.GET('/api/v1/news', {
    params: { query: { offset } },
    signal,
  })
  if (!res.data) throw Error('Не удалось загрузить новости')
  return page.parse(res.data)
}

export async function manageNews(
  action: NewsAction | 'list',
  offset: number,
  entry?: Post,
) {
  const res = await client.POST('/api/v1/admin/news', {
    body: { action, offset, post: entry },
  })
  if (!res.data)
    throw Error(res.error?.message || 'Не удалось сохранить изменения')
  return page.parse(res.data)
}
export function newsDate(date: string) {
  const value = new Date(date)
  const day = value.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  })
  const year = value.getFullYear()
  const dateLabel = year === new Date().getFullYear() ? day : day + ' ' + year
  const time = value.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return dateLabel + ' ' + time
}
