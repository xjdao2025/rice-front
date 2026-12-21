import { expect, it } from 'vitest'
import { grainCodeRecipient, grainNodeRecipient, visibleScanRegion } from './GrainScannerPage'

it('reads current and original receive codes without accepting unrelated links or recipient injection', () => {
  const origin = 'https://demo.wamo.social'
  expect(grainCodeRecipient(`${origin}/profile/did%3Aplc%3Aalice?send=1`, origin)).toBe('did:plc:alice')
  expect(grainCodeRecipient(`${origin}/profile/alice.web5.xjdao.xyz?send=1`, origin)).toBe('alice.web5.xjdao.xyz')
  expect(grainCodeRecipient('https://xjdao.xyz/middle-page?receiveUser=13800138000', origin)).toBe('13800138000')
  expect(grainCodeRecipient('https://xjdao.xyz/middle-page?receiveUser=alice_tag@example.com', origin)).toBe('alice_tag@example.com')
  expect(grainCodeRecipient('https://xjdao.xyz/middle-page?receiveUser=alice+tag@example.com', origin)).toBe('alice+tag@example.com')
  for (const value of ['hello', 'https://other.example/profile/alice?send=1', `${origin}/profile/alice`, `${origin}/profile/alice%2Fbob?send=1`, `${origin}/middle-page?receiveUser=`, `${origin}/middle-page?receiveUser=alice%0Abob`, 'https://alice:secret@demo.wamo.social/profile/alice?send=1']) {
    expect(() => grainCodeRecipient(value, origin)).toThrow()
  }
})

it('recognizes the photographed node link separately from personal recipients', () => {
  const origin = 'https://xjdao.xyz'
  const link = origin + '/nodes/3mxwcsq3fwdhg/fund'
  expect(grainNodeRecipient(link, origin)).toBe('3mxwcsq3fwdhg')
  expect(() => grainCodeRecipient(link, origin)).toThrow()
  expect(() => grainNodeRecipient('https://other.example/nodes/abc/fund', origin)).toThrow()
  for (const path of ['/nodes/a%2Fb/fund', '/nodes/a/fund?amount=1', '/nodes/a/fund/other', '/profile/alice?send=1']) {
    expect(grainNodeRecipient(origin + path, origin)).toBeNull()
  }
})

it('scans the entire visible square on portrait and landscape cameras', () => {
  expect(visibleScanRegion({ videoWidth: 1080, videoHeight: 1920 })).toEqual({
    x: 0, y: 420, width: 1080, height: 1080, downScaledWidth: 640, downScaledHeight: 640,
  })
  expect(visibleScanRegion({ videoWidth: 640, videoHeight: 480 })).toEqual({
    x: 80, y: 0, width: 480, height: 480, downScaledWidth: 480, downScaledHeight: 480,
  })
})
