import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CopyButton } from './CopyButton'
import { PriceTag } from './PriceTag'
import { SampleTag } from './SampleTag'
import { Sheet } from './Sheet'
import { useToast } from './Toast'

describe('design system components', () => {
  it('renders the sample tag with fixed copy', () => {
    expect(renderToStaticMarkup(<SampleTag />)).toBe('<span class="xj-sample-tag">示例</span>')
  })

  it('renders a price tag with a grouped number and an accessible label', () => {
    const html = renderToStaticMarkup(<PriceTag amount={1200} />)
    expect(html).toContain('class="xj-price-tag xj-price-tag--md"')
    expect(html).toContain('aria-label="1,200 稻米"')
    expect(html).toContain('<b class="xj-price-tag__num" aria-hidden="true">1,200</b>')
    expect(html).toContain('稻米</span>')
  })

  it('drops the unit word on the small price tag and falls back to 价格面议 without an amount', () => {
    expect(renderToStaticMarkup(<PriceTag amount={8} size="sm" />)).not.toContain('稻米</span>')
    expect(renderToStaticMarkup(<PriceTag amount={null} />)).toBe('<span class="xj-price-tag xj-price-tag--md is-plain">价格面议</span>')
  })

  it('renders the copy button as a text button with a live region and no toast yet', () => {
    const html = renderToStaticMarkup(<CopyButton text="did:example:alice" label="复制 DID" className="extra" />)
    expect(html).toContain('class="xj-btn xj-btn--text xj-copy-text extra"')
    expect(html).toContain('>复制 DID</button>')
    expect(html).toContain('<span class="xj-sr-only" aria-live="polite"></span>')
    expect(html).not.toContain('xj-toast')
  })

  it('renders nothing from useToast until a toast is raised', () => {
    function Host() {
      const { toastNode } = useToast()
      return <div>{toastNode}</div>
    }
    expect(renderToStaticMarkup(<Host />)).toBe('<div></div>')
  })

  it('renders the sheet only in the browser (it portals into document.body)', () => {
    expect(renderToStaticMarkup(<Sheet title="标题" onClose={() => {}}><p>内容</p></Sheet>)).toBe('')
  })
})
