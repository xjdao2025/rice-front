import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ImageGroup } from './ContentImages'

it('lays out one to nine images without dropping any', () => {
  for (const [count, columns] of [[1, 1], [4, 2], [9, 3]]) {
    const images = Array.from({ length: count }, (_, index) => ({ src: `/image-${index}.jpg`, alt: `图片 ${index + 1}` }))
    const html = renderToStaticMarkup(<ImageGroup images={images} className="post-image-grid" />)
    expect(html).toContain('post-image-grid')
    expect(html).toContain(`repeat(${columns}, 1fr)`)
    expect(html.match(/<img\b/g)).toHaveLength(count)
  }
})

it('offers smaller multi-photo previews while retaining the single image and viewer sources', () => {
  const image = { src: '/img/feed/did:plc:abcd/bafkreiaaaa', fullsize: '/img/full/original', alt: 'photo' }
  const grid = renderToStaticMarkup(<ImageGroup images={[image, image]} />)
  expect(grid).toContain('/img/grid/did:plc:abcd/bafkreiaaaa 400w')
  expect(grid).toContain(image.src + ' 800w')
  expect(grid).not.toContain(image.fullsize)
  const single = renderToStaticMarkup(<ImageGroup images={[image]} />)
  expect(single).toContain(`src="${image.src}"`)
  expect(single).toContain('90vw')
  const rice = renderToStaticMarkup(<ImageGroup images={[{ src: '/api/attachments/3mtlulvokj5r5', alt: '' }]} />)
  expect(rice).toContain('400.webp 400w')
  expect(rice).toContain('800.webp 800w')
  expect(rice).toContain('loading="lazy"')
})
