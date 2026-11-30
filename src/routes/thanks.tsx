import { createFileRoute } from '@tanstack/react-router'

import { getThanks } from '~/features/thanks/data'
import { ThanksPage, type ThanksSearch } from '~/features/thanks/ThanksPage'

// tab：pending（默认，不带参数）/ confirmed / all；new：从求助带来的求助 id，打开「我要谢谢某人」并预填；sent：送完稻米回到这里时带上卡 id，把那张卡标成已送。
export const Route = createFileRoute('/thanks')({
  validateSearch: (search: Record<string, unknown>): ThanksSearch => ({
    tab: search.tab === 'confirmed' || search.tab === 'all' ? search.tab : undefined,
    new: typeof search.new === 'string' && search.new ? search.new : undefined,
    sent: typeof search.sent === 'string' && search.sent ? search.sent : undefined,
  }),
  // 谢谢卡 JSON 打包在服务端产物里，loader 里取一次给页面做底；本地状态（确认 / 删 / 新建）在 store 里合并。
  loader: async () => ({ cards: await getThanks() }),
  component: ThanksRoute,
})

function ThanksRoute() {
  const { cards } = Route.useLoaderData()
  const { tab, new: newHelp, sent } = Route.useSearch()
  return <ThanksPage cards={cards} tab={tab} newHelp={newHelp} sent={sent} />
}
