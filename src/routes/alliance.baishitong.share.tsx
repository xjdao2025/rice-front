import { createFileRoute } from '@tanstack/react-router'

import { SharePage } from '~/features/baishitong/SharePage'

// 分享经验：贴文章整理成经验卡。
export const Route = createFileRoute('/alliance/baishitong/share')({
  component: SharePage,
})
