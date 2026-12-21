import { it, expect } from 'vitest'
import { createHmac } from 'node:crypto'
import { verifyPacket } from './packet'
it('binds the immutable packet terms to an expiring server signature',async()=>{
  const secret='test-only'
  const sign=(total:number,exp:number)=>{
    const raw=Buffer.from(JSON.stringify({id:'a'.repeat(32),digest:'b'.repeat(64),each:5,total,start:1,end:4102444800,exp})).toString('base64url')
    return raw+'.'+createHmac('sha256',secret).update('point-demo-packet:'+raw).digest('base64url')
  }
  const t=sign(10,Date.now()+10000)
  expect((await verifyPacket(t,secret)).total).toBe(10)
  for(const bad of ['x'+t,sign(12,Date.now()+10000),sign(10,1)]) await expect(verifyPacket(bad,secret)).rejects.toThrow()
})
