import { useQuery } from '@tanstack/react-query'
import { NewsCard } from './news-card'
import { publishedNews } from './news'

export function HomeNews() {
  const { data } = useQuery({
    queryKey: ['published-news', 'latest'],
    queryFn: ({ signal }) => publishedNews(0, signal),
    refetchInterval: 60000,
  })
  const latest = data?.posts[0]
  if (!latest) return null
  return (
    <section className="home-news" aria-label="Что нового">
      <NewsCard post={latest} view="home" />
    </section>
  )
}
