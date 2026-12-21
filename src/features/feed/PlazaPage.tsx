import { Button } from '@astryxdesign/core/Button'
import { Carousel, type CarouselHandle } from '@astryxdesign/core/Carousel'
import { Await, Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { RepostChange } from '~/components/PostActions'
import { PostList } from '~/components/PostList'
import { AutoLoadMore } from '~/components/AutoLoadMore'
import type { PostFeed } from '~/lib/models'

import { useStoredSession } from '../session/session'
import { getPosts, readCachedFeed, writeCachedFeed } from './api'
import { bannerHref, type Banner } from './banners'
import { PLAZA_TAGS, postCategory, type PlazaTag } from './tags'
import { errorMessage, mergeBy } from '~/lib/util'

const BANNER_ROTATION_MS = 6_000

function BannerImage({ banner, index }: { banner: Banner; index: number }) {
  const [useOriginal, setUseOriginal] = useState(false)
  const sources = useOriginal ? undefined : banner.thumbnails?.map(({ url, width }) => `${url} ${width}w`).join(', ')
  return <img src={banner.image!.url} srcSet={sources || undefined}
    sizes={sources ? '(max-width: 699px) calc(100vw - 32px), (max-width: 816px) calc(100vw - 56px), 760px' : undefined}
    alt={`轮播图 ${index + 1}`} width={720} height={405} fetchPriority={index === 0 ? 'high' : 'auto'}
    onError={sources ? () => setUseOriginal(true) : undefined} />
}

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
        const image = index === activeSlide && <BannerImage key={banner.image!.url} banner={banner} index={index} />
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

export function PlazaPage({ initialFeed, banners, tag }: { initialFeed: PostFeed; banners: Promise<Banner[]>; tag?: PlazaTag }) {
  const { session, isReady } = useStoredSession()
  const did = session?.pds.did
  const scopedFeed = useMemo(() => (!isReady || tag ? null : readCachedFeed(did)) ?? { ...initialFeed, posts: initialFeed.posts.map(({ viewer: _viewer, ...post }) => post) }, [did, initialFeed, isReady, tag])
  return <PlazaFeed key={`${did ?? 'guest'}:${tag ?? ''}`} initialFeed={scopedFeed} banners={banners} tag={tag} />
}

function PlazaFeed({ initialFeed, banners, tag }: { initialFeed: PostFeed; banners: Promise<Banner[]>; tag?: PlazaTag }) {
  // 选了标签就看这个标签下的全部帖子（活动、商品分类的也算），不读写首页缓存
  const filter = tag ? { tag } : { category: 'post' as const }
  const [feed, setFeed] = useState(initialFeed)
  const [isLoading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const { session, isReady } = useStoredSession()
  const accessJwt = session?.pds.access_jwt
  const did = session?.pds.did
  const request = useRef(0)
  useEffect(() => {
    const refresh = () => {
      request.current++
      setLoading(false)
      const cached = tag ? null : readCachedFeed(did)
      if (cached) setFeed(cached)
      else setReloadKey((value) => value + 1)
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
      setFeed(cachedFeed ?? initialFeed)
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

  return (
    <div className="page plaza-page">
      <Await promise={banners} fallback={<div className="plaza-banner plaza-banner-slide" aria-hidden="true" />}>
        {(items) => <PlazaBanner banners={items} />}
      </Await>
      <PlazaTags />
      {error ? (
        <div className="inline-error" role="alert">
          <span>{error}</span>
          {!feed.cursor && <Button label="重试" variant="ghost" size="sm" onClick={() => setReloadKey((value) => value + 1)} />}
        </div>
      ) : null}

      <section className="feed-section">
        <PostList posts={tag ? feed.posts : feed.posts.filter((post) => postCategory(post.record) === 'post')} onRepostChange={handleRepostChange} onPostDeleted={handlePostDeleted} />
        {feed.cursor && <AutoLoadMore key={did ?? 'guest'} cursor={feed.cursor} loading={isLoading || !isReady} failed={!!error} onLoadMore={more} />}
      </section>

    </div>
  )
}
