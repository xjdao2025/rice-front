import { Button } from '@astryxdesign/core/Button'
import { Carousel, type CarouselHandle } from '@astryxdesign/core/Carousel'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { RepostChange } from '~/components/PostActions'
import { PostList } from '~/components/PostList'
import { AutoLoadMore } from '~/components/AutoLoadMore'
import type { PostFeed, PostView } from '~/lib/models'

import { useStoredSession } from '../session/session'
import { getPosts, readCachedFeed, writeCachedFeed } from './api'
import { bannerHref, type Banner } from './banners'
import { hasPostTag, PLAZA_TAGS, postCategory, type PlazaTag } from './tags'
import TodayRuralCard from './TodayRuralCard'
import { errorMessage, mergeBy } from '~/lib/util'

const BANNER_ROTATION_MS = 6_000

/** 已经收进「今日乡建」折叠卡的话题，首页正常帖流里不再重复出现。 */
const ARCHIVED_HOME_TAGS = ['谢谢', '乡建日报']
/** 今天 #谢谢 帖满 5 条才算「量大了」，首页才开始折叠；之前留在首页撑热度。 */
export const THANKS_FOLD_THRESHOLD = 5
const THANKS_TAG = '谢谢'
const DAILY_TAG = '乡建日报'
const DAILY_ONLY_TAGS = [DAILY_TAG]

/** 浏览器本地今天 0 点。 */
function startOfToday(now: number) {
  const date = new Date(now)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** 首页要过滤的标签：今天 #谢谢 少于 5 条时只过滤日报，够了才连 #谢谢 一起收起。 */
export function homeArchivedTags(posts: PostView[], now = Date.now()): string[] {
  const since = startOfToday(now)
  const thanksToday = posts.filter((post) => {
    const created = Date.parse(post.record.createdAt)
    return hasPostTag(post.record.text, THANKS_TAG) && Number.isFinite(created) && created >= since
  }).length
  return thanksToday >= THANKS_FOLD_THRESHOLD ? [...ARCHIVED_HOME_TAGS] : [...DAILY_ONLY_TAGS]
}
const isHomeFeedPost = (post: PostView, archivedTags: string[]) =>
  postCategory(post.record) === 'post' && !archivedTags.some((tag) => hasPostTag(post.record.text, tag))
/** 这一页过滤后一条都不剩（空页也算）。连续两页为空就不再自动加载。 */
const isHomePageEmpty = (posts: PostView[], archivedTags: string[]) => posts.every((post) => !isHomeFeedPost(post, archivedTags))
/** 分页兜底按这一页自己的帖子算，和已经累计的列表无关。 */
const isHomePageEmptyNow = (posts: PostView[]) => isHomePageEmpty(posts, homeArchivedTags(posts))
const HOME_MIN_PAGES = 2

function PlazaBanner({ banners }: { banners: Banner[] }) {
  const carousel = useRef<CarouselHandle>(null)
  const [activeSlide, setActiveSlide] = useState(0)
  const slides = banners.filter((banner) => banner.image?.url)
  useEffect(() => {
    if (slides.length < 2) return
    const timer = window.setInterval(() => {
      if (!document.hidden) carousel.current?.scrollNext()
    }, BANNER_ROTATION_MS)
    return () => window.clearInterval(timer)
  }, [slides.length])
  if (!slides.length) return null

  return <div className="plaza-banner">
    <Carousel className="plaza-banner-track" aria-label="公告与推荐" gap={0} hasButtons={false} hasEdgeFade={false} hasLoop hasSnap handleRef={carousel}
      onScrollCapture={(event) => {
        const scroller = event.target as HTMLDivElement
        if (scroller.clientWidth) setActiveSlide(Math.min(slides.length - 1, Math.round(Math.abs(scroller.scrollLeft) / scroller.clientWidth)))
      }}>
      {slides.map((banner, index) => {
        const image = <img src={banner.image!.url} alt={`轮播图 ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} />
        const href = bannerHref(banner.url)
        return <div className="plaza-banner-slide" key={banner.id}>
          {href ? <a href={href} target={/^https?:\/\//i.test(href) ? '_blank' : undefined} rel="noopener noreferrer" aria-label={`打开第 ${index + 1} 张轮播图的链接`}>{image}</a> : image}
        </div>
      })}
    </Carousel>
    {slides.length > 1 && <div className="plaza-banner-controls">
      <button type="button" aria-label="上一张" onClick={() => carousel.current?.scrollPrev()}><ChevronLeft aria-hidden="true" /></button>
      <div className="plaza-banner-pages">{slides.map((banner, index) => <button type="button" key={banner.id} aria-label={`查看第 ${index + 1} 张`} aria-current={activeSlide === index ? 'true' : undefined} onClick={() => carousel.current?.scrollTo(index)}><span /></button>)}</div>
      <button type="button" aria-label="下一张" onClick={() => carousel.current?.scrollNext()}><ChevronRight aria-hidden="true" /></button>
    </div>}
  </div>
}

function PlazaTags() {
  // exact：search 也要完全相同，否则「全部」（search 为空）会和每个标签一起亮
  return <nav className="plaza-tags" aria-label="常用标签">
    <Link to="/" search={{}} activeOptions={{ exact: true }} className="plaza-tag">全部</Link>
    {PLAZA_TAGS.map((tag) => <Link key={tag} to="/" search={{ tag }} activeOptions={{ exact: true }} className="plaza-tag">#{tag}</Link>)}
  </nav>
}

export function PlazaPage({ initialFeed, banners, tag }: { initialFeed: PostFeed; banners: Banner[]; tag?: PlazaTag }) {
  const { session } = useStoredSession()
  const did = session?.pds.did
  const scopedFeed = useMemo(() => (tag ? null : readCachedFeed(did)) ?? { ...initialFeed, posts: initialFeed.posts.map(({ viewer: _viewer, ...post }) => post) }, [did, initialFeed, tag])
  return <PlazaFeed key={`${did ?? 'guest'}:${tag ?? ''}`} initialFeed={scopedFeed} banners={banners} tag={tag} />
}

function PlazaFeed({ initialFeed, banners, tag }: { initialFeed: PostFeed; banners: Banner[]; tag?: PlazaTag }) {
  // 选了标签就看这个标签下的全部帖子（活动、商品分类的也算），不读写首页缓存
  const filter = tag ? { tag } : { category: 'post' as const }
  const [feed, setFeed] = useState(initialFeed)
  // 按当前拉到的帖子同步算一次，渲染与过滤用同一份结果，不加状态也不会闪。
  const homeTags = useMemo(() => (tag ? [] : homeArchivedTags(feed.posts)), [feed.posts, tag])
  const [isLoading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  // 首页过滤后可能整页都是谢谢记录或日报；连续两页为空就停止自动加载，改给一个出口。
  const [emptyPages, setEmptyPages] = useState(() => (!tag && isHomePageEmptyNow(initialFeed.posts) ? 1 : 0))
  const { session, isReady } = useStoredSession()
  const accessJwt = session?.pds.access_jwt
  const did = session?.pds.did
  const request = useRef(0)
  useEffect(() => {
    const refresh = () => {
      request.current++
      setLoading(false)
      const cached = tag ? null : readCachedFeed(did)
      if (cached) {
        setFeed(cached)
        if (!tag) setEmptyPages(isHomePageEmptyNow(cached.posts) ? 1 : 0)
      } else setReloadKey((value) => value + 1)
    }
    window.addEventListener('posts-changed', refresh)
    return () => window.removeEventListener('posts-changed', refresh)
  }, [did, tag])

  useEffect(() => {
    request.current++
    if (!isReady) return
    const cachedFeed = reloadKey === 0 && !tag ? readCachedFeed(did) : null
    if (reloadKey === 0 && (cachedFeed || !did)) {
      // Guests start from the server-rendered feed, which becomes their cache.
      setLoading(false)
      setError('')
      if (!cachedFeed && !tag) writeCachedFeed(initialFeed)
      const first = cachedFeed ?? initialFeed
      setFeed(first)
      if (!tag) setEmptyPages(isHomePageEmptyNow(first.posts) ? 1 : 0)
      return () => { request.current++ }
    }

    // The cleanup bumps the request counter, so it alone marks stale responses.
    const current = request.current
    setLoading(true)
    setError('')
    void getPosts({ data: { accessJwt, did, ...filter } })
      .then((nextFeed) => {
        if (current !== request.current) return
        if (!tag) writeCachedFeed(nextFeed, did)
        setFeed(nextFeed)
        if (!tag) setEmptyPages(isHomePageEmptyNow(nextFeed.posts) ? 1 : 0)
      })
      .catch((reason) => { if (current === request.current) setError(errorMessage(reason, '帖子暂时无法加载')) })
      .finally(() => { if (current === request.current) setLoading(false) })
    return () => { request.current++ }
  }, [accessJwt, did, initialFeed, isReady, reloadKey, tag])

  const more = async () => {
    if (!feed.cursor || isLoading) return
    const current = request.current
    setLoading(true)
    setError('')
    try {
      const page = await getPosts({ data: { accessJwt, did, ...filter, cursor: feed.cursor } })
      if (current !== request.current) return
      const next = { ...page, posts: mergeBy([...feed.posts, ...page.posts], (post) => post.reason?.uri ?? post.uri) }
      setFeed(next)
      if (!tag) writeCachedFeed(next, did)
      // 按「这一次返回的这一页」计数，不是按累计列表：连续两页过滤后为空才停。
      if (!tag) setEmptyPages((value) => (isHomePageEmptyNow(page.posts) ? value + 1 : 0))
    } catch (reason) {
      if (current === request.current) setError(errorMessage(reason, '帖子暂时无法加载'))
    } finally { if (current === request.current) setLoading(false) }
  }

  const handleRepostChange = ({ post, reason }: RepostChange) => {
    if (!did) return
    setFeed((current) => {
      const { reason: _previousReason, ...basePost } = post
      const viewer = { ...basePost.viewer, repost: reason?.uri }
      const remaining = current.posts
        .filter((item) => !(item.uri === post.uri && item.reason?.by.did === did))
        .map((item) => item.uri === post.uri ? { ...item, viewer } : item)
      return { ...current, posts: reason ? [{ ...basePost, viewer, reason }, ...remaining] : remaining }
    })
  }

  const handlePostDeleted = (postUri: string) =>
    setFeed((current) => ({ ...current, posts: current.posts.filter((post) => post.uri !== postUri) }))

  const posts = tag ? feed.posts : feed.posts.filter((post) => isHomeFeedPost(post, homeTags))
  // 客户端过滤只影响首屏和已经加载的页；服务端不做过滤，用户继续上滑会自动补页。
  const stopLoading = !tag && emptyPages >= HOME_MIN_PAGES

  return (
    <div className="page plaza-page">
      {tag ? null : <PlazaBanner banners={banners} />}
      {tag ? null : <TodayRuralCard />}
      <PlazaTags />
      {error ? (
        <div className="inline-error" role="alert">
          <span>{error}</span>
          {!feed.cursor && <Button label="重试" variant="ghost" size="sm" onClick={() => setReloadKey((value) => value + 1)} />}
        </div>
      ) : null}

      <section className="feed-section">
        <PostList posts={posts} onRepostChange={handleRepostChange} onPostDeleted={handlePostDeleted} />
        {stopLoading ? (
          <Link className="plaza-more-hint" to="/" search={{ tag: '谢谢' }}>今天广场只有互助记录，点这里看全部 →</Link>
        ) : feed.cursor && <AutoLoadMore key={did ?? 'guest'} cursor={feed.cursor} loading={isLoading || !isReady} failed={!!error} onLoadMore={more} />}
      </section>

    </div>
  )
}
