import vendorsJson from '~/content/vendors.json'

// 市集「摊位」栏：节点在现场摆的摊位清单，打包进 src/content/vendors.json，只读。
// 目前全是示例（sample: true），正式名单由节点自己填，或者由后续的后端接口提供。

export type Vendor = { name: string; handle: string; item: string; price: number; spot: string; note: string; active: boolean; sample: boolean }

const vendors = vendorsJson.vendors as Vendor[]

export function loadVendors(): Vendor[] {
  return vendors
}
