export type ThanksInput = {
  /** 对方昵称，没有就用 handle */
  recipientName: string
  amount: number
  memo?: string | null
  /** 我的昵称 */
  senderName: string
  /** 我的 handle，用来拼主页链接 */
  senderHandle: string
}

/** 送稻米成功后「复制给 TA」的那段话。填了留言就以留言开头。 */
export function thanksText({ recipientName, amount, memo, senderName, senderHandle }: ThanksInput) {
  const link = `xjdao.xyz/profile/${senderHandle}`
  const note = memo?.trim()
  if (note) return `${note}\n—— ${senderName} 送了 ${amount} 稻米\n${link}`
  return `谢谢${recipientName}，给你送了 ${amount} 稻米 —— ${senderName}\n${link}`
}
