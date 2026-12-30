import {
  ArrowsClockwise,
  ArrowRight,
  Megaphone,
  Sparkle,
  Wrench,
} from '@/components/icons'
import { categories, newsDate, type Post } from './news'
import './news.css'

const icons = {
  update: ArrowsClockwise,
  feature: Sparkle,
  announcement: Megaphone,
  maintenance: Wrench,
}

export function NewsIcon({ category }: { category: Post['category'] }) {
  const Icon = icons[category]
  return (
    <span className="news-icon" data-category={category} aria-hidden="true">
      <Icon size={21} />
    </span>
  )
}

type CardProps = {
  post: Post
  view: 'home' | 'preview' | 'feed'
}
export function NewsCard({ post, view }: CardProps) {
  const more = (
    <>
      Подробнее <ArrowRight size={16} />
    </>
  )
  return (
    <article className="app-panel news-post" data-category={post.category}>
      <header>
        <NewsIcon category={post.category} />
        <span className="news-label">{categories[post.category]}</span>
        <time dateTime={post.publishedAt}>{newsDate(post.publishedAt)}</time>
      </header>
      <h2>{post.title}</h2>
      <p className="news-text">{post.body}</p>
      {view === 'home' && (
        <a className="news-link" href="/news">
          {more}
        </a>
      )}
      {view === 'preview' && <span className="news-link">{more}</span>}
    </article>
  )
}
