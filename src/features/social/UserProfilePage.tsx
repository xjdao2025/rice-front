import { Button } from '@astryxdesign/core/Button'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useEffect, useState } from 'react'

import { authorDisplayName } from '~/lib/format'
import { Avatar } from '~/components/Avatar'
import { LoadingState } from '~/components/LoadingState'
import type { SocialProfile } from '~/lib/models'

import { useStoredSession } from '../session/session'
import { getUserBadges } from '../profile/api'
import { BadgeWall, type Badge } from '../profile/BadgeWall'
import { getSocialProfile, toggleFollow } from './api'
import { PublicProfileContent } from './PublicProfileContent'
import { PersonalGrainActions, grainReceiveLink, PrintSheet } from '../grains/PersonalGrainActions'
import { ProfileQrCard } from '../grains/ProfileQrCard'
import { errorMessage } from '~/lib/util'
import { getWallet } from '../grains/api'
import { thanksFromWallet, type Thanks } from '../profile/thanks'
import { ThanksList } from '../profile/ThanksList'

type UserProfileProps = { actor: string; initialSend?: boolean }

export function UserProfilePage(props: UserProfileProps) {
  const { session } = useStoredSession()
  return <UserProfileContent key={`${props.actor}:${session?.user.id ?? 'guest'}`} {...props} />
}

function UserProfileContent({ actor, initialSend = false }: UserProfileProps) {
  const { session } = useStoredSession()
  const navigate = useNavigate()
  const returnTo = useRouterState({ select: (state) => state.location.href })
  const [profile, setProfile] = useState<SocialProfile | null>(null)
  const [error, setError] = useState('')
  const [followError, setFollowError] = useState('')
  const [thanks, setThanks] = useState<{ received: Thanks[]; sent: Thanks[] } | null>(null)
  const [thanksError, setThanksError] = useState('')
  const [thanksRevision, setThanksRevision] = useState(0)
  const [isFollowing, setFollowing] = useState(false)
  const [badges, setBadges] = useState<Badge[] | null>(null)
  const [badgesError, setBadgesError] = useState('')
  const [badgesRevision, setBadgesRevision] = useState(0)

  useEffect(() => {
    let active = true
    setError('')
    void getSocialProfile({
      data: { actor, accessJwt: session?.pds.access_jwt },
    })
      .then((nextProfile) => { if (active) setProfile(nextProfile) })
      .catch((reason) => {
        if (active) setError(errorMessage(reason, '用户主页暂时无法显示'))
      })
    return () => { active = false }
  }, [actor, session?.pds.access_jwt])

  // 勋章是全公开的，别人的主页也照常拉。
  const badgeOwner = profile?.handle || profile?.did || ''
  useEffect(() => {
    if (!badgeOwner) return
    let active = true
    setBadges(null)
    setBadgesError('')
    void getUserBadges({ data: { identifier: badgeOwner } })
      .then((list) => { if (active) setBadges(list) })
      .catch((reason) => { if (active) setBadgesError(errorMessage(reason, '勋章暂时无法显示')) })
    return () => { active = false }
  }, [badgeOwner, badgesRevision])

  useEffect(() => {
    if (initialSend && profile) void navigate({ to: '/me/grains/send', search: { to: profile.did }, replace: true })
  }, [initialSend, profile, navigate])

  const ownProfile = Boolean(profile && session?.pds.did === profile.did)
  // 自己的主页才有收款码；打印用的四张小卡和屏幕上的卡片共用同一个链接。
  const qrLink = profile && ownProfile
    ? grainReceiveLink(typeof window === 'undefined' ? '' : window.location.origin, profile.did)
    : ''

  const changeFollow = async () => {
    if (!profile) return
    if (!session) {
      await navigate({ to: '/login', search: { returnTo } })
      return
    }

    const previousUri = profile.viewer?.following
    setFollowing(true)
    setFollowError('')
    try {
      const { recordUri } = await toggleFollow({
        data: {
          did: session.pds.did,
          accessJwt: session.pds.access_jwt,
          targetDid: profile.did,
          ...(previousUri ? { recordUri: previousUri } : {}),
        },
      })
      setProfile((current) => current ? {
        ...current,
        followersCount: Math.max(0, current.followersCount + (recordUri ? 1 : -1)),
        viewer: { ...current.viewer, following: recordUri ?? undefined },
      } : current)
    } catch (reason) {
      setFollowError(errorMessage(reason, '关注状态更新失败'))
    } finally {
      setFollowing(false)
    }
  }

  // 没有公开的「收到的感谢」接口，只有本人登录后能从自己的稻米流水里读出来。
  const thanksToken = ownProfile ? session?.token : undefined
  const sessionUserId = session?.user.id
  useEffect(() => {
    if (!thanksToken || !sessionUserId) return
    let active = true
    setThanks(null)
    setThanksError('')
    void getWallet({ data: { token: thanksToken } })
      .then((wallet) => { if (active) setThanks(thanksFromWallet(wallet, sessionUserId)) })
      .catch((reason) => { if (active) setThanksError(errorMessage(reason, '稻米记录暂时无法显示')) })
    return () => { active = false }
  }, [thanksToken, sessionUserId, thanksRevision])

  return (
    <div className="page social-profile-page">
      {error ? <div className="form-error" role="alert">{error}</div> : null}
      {profile ? (
        <>
          <section className="social-profile-card">
            {ownProfile ? (
              <Link to="/me/settings/profile" className="profile-edit-link" aria-label="编辑资料" title="编辑资料">
                <Pencil size={20} aria-hidden="true" />
              </Link>
            ) : null}
            <Avatar name={authorDisplayName(profile)} src={profile.avatar} size="large" />
            <h1>{authorDisplayName(profile)}</h1>
            <p className="social-profile-handle">@{profile.handle}</p>
            <p className="social-profile-did">{profile.did}</p>
            {profile.walletAddress ? (
              <p className="social-profile-wallet">Semi ID {profile.walletAddress}</p>
            ) : null}
            {profile.description ? (
              <p className="social-profile-description">{profile.description}</p>
            ) : null}
            {profile.viewer?.followedBy && !ownProfile ? (
              <span className="follows-you">也关注了你</span>
            ) : null}

            {session && !ownProfile && profile.socialAvailable !== false ? (
              <div className="social-profile-actions">
                <Button
                  label={profile.viewer?.following ? '已关注' : '关注'}
                  variant={profile.viewer?.following ? 'secondary' : 'primary'}
                  clickAction={changeFollow}
                  isLoading={isFollowing}
                  width="100%"
                />
              </div>
            ) : null}
            {followError ? <div className="social-follow-error" role="alert">{followError}</div> : null}
            <PersonalGrainActions key={profile.did} to={profile.did} />
          </section>

          {/* 资料区下方。PrintSheet 与卡片同级，打印时只有它能显示。 */}
          {ownProfile && qrLink ? <>
            <ProfileQrCard profile={profile} />
            <PrintSheet link={qrLink} nickname={authorDisplayName(profile)} handle={profile.handle} avatarSrc={profile.avatar ?? null} />
          </> : null}

          {profile.socialAvailable !== false && <nav className="social-counts" aria-label="关注关系">
            <Link to="/profile/$actor/following" params={{ actor: profile.did }}>
              <strong>{profile.followsCount}</strong>
              <span>关注</span>
            </Link>
            <Link to="/profile/$actor/followers" params={{ actor: profile.did }}>
              <strong>{profile.followersCount}</strong>
              <span>粉丝</span>
            </Link>
          </nav>}
          <BadgeWall
            badges={badges ?? []}
            loading={!badges && !badgesError}
            error={badgesError}
            onRetry={() => setBadgesRevision((value) => value + 1)}
          />

          {ownProfile ? <>
            <ThanksList
              items={thanks?.received ?? []}
              loading={!thanks && !thanksError}
              error={thanksError}
              moreHref="/me/grains"
              onRetry={() => setThanksRevision((value) => value + 1)}
            />
            {thanks && thanks.sent.length > 0 ? <ThanksList
              items={thanks.sent}
              loading={false}
              title="我送出的"
              moreHref="/me/grains"
            /> : null}
          </> : null}

          <PublicProfileContent actor={profile.did} />
        </>
      ) : !error ? (
        <LoadingState label="正在加载用户主页…" className="social-loading" />
      ) : (
        <div className="empty-panel">
          <EmptyState title="无法显示这个用户" description="请稍后重试或返回广场。" />
        </div>
      )}
    </div>
  )
}
