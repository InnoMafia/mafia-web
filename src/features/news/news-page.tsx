import { useInfiniteQuery } from '@tanstack/react-query'
import { AppNav } from '@/components/app-nav'
import { ArrowLeft, ChevronDown } from '@/components/icons'
import { publishedNews } from './news'
import { NewsCard } from './news-card'

export default function NewsPage() {
  const feed = useInfiniteQuery({
    queryKey: ['published-news', 'feed'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => publishedNews(pageParam, signal),
    getNextPageParam: (last, _pages, offset) =>
      last.hasMore ? offset + last.posts.length : undefined,
    refetchInterval: 60000,
  })
  const posts = feed.data?.pages.flatMap((page) => page.posts) ?? []
  return (
    <div className="app-shell news-page">
      <AppNav />
      <main>
        <a href="/" className="news-back">
          <ArrowLeft size={16} /> На главную
        </a>
        <h1>Новости</h1>
        {feed.isPending && <p role="status">Загрузка…</p>}
        {!feed.isPending && !feed.isError && !posts.length && (
          <p className="news-empty app-panel">Публикаций пока нет</p>
        )}
        <div className="news-feed">
          {posts.map((post) => (
            <NewsCard key={post.id} post={post} view="feed" />
          ))}
        </div>
        {feed.isError && (
          <p role="alert">
            Не удалось загрузить новости.{' '}
            <button
              className="news-link"
              onClick={() =>
                feed.isFetchNextPageError
                  ? feed.fetchNextPage()
                  : feed.refetch()
              }
            >
              Повторить
            </button>
          </p>
        )}
        {feed.hasNextPage && !feed.isError && (
          <button
            type="button"
            className="news-link news-more"
            disabled={feed.isFetchingNextPage}
            onClick={() => feed.fetchNextPage()}
          >
            {feed.isFetchingNextPage ? 'Загрузка…' : 'Показать ещё'}
            <ChevronDown size={16} />
          </button>
        )}
      </main>
    </div>
  )
}
