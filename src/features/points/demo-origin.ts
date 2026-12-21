// Only deploy-time constants may select the destination of signed handoff forms.
export const livePackets = import.meta.env.VITE_POINT_DEMO_ENV === 'production'
export const demoOrigin = livePackets ? 'https://point-demo.xjdao.xyz' : 'https://point-demo.xjdao.net'
export const faucetUrl = demoOrigin + (livePackets ? '/packets' : '/faucet')
