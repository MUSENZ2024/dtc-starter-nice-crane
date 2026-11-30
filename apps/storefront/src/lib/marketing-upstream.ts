import { createHash } from "node:crypto"
export type MarketingRead = { status:number; body:string; type:string; retrievedAt:number; stale?:boolean }
const cache=new Map<string,MarketingRead>()
const inFlight=new Map<string,Promise<MarketingRead>>()
let epoch=0
const TTL=30_000, STALE=300_000, MAX=120
export function clearMarketingReadCache(){cache.clear();inFlight.clear();epoch++}
export async function marketingRead(path:string,force=false):Promise<MarketingRead>{
 const origin=(process.env.MEDUSA_BACKEND_URL||process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL||"http://localhost:9000").replace(/\/$/, "")
 const key=process.env.MUSE_MARKETING_MEDUSA_KEY||""
 const id=createHash("sha256").update(origin+key+path).digest("hex")
 const previous=cache.get(id),age=previous?Date.now()-previous.retrievedAt:Infinity
 if(!force&&previous&&age<TTL)return previous
 const pending=inFlight.get(id);if(pending)return pending
 const requestEpoch=epoch
 const task=(async()=>{
  try{
   const response=await fetch(origin+path,{headers:{Authorization:`Basic ${Buffer.from(key+":").toString("base64")}`},cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(20000)})
   const result={status:response.status,body:await response.text(),type:response.headers.get("content-type")||"application/json",retrievedAt:Date.now()}
   if(requestEpoch===epoch&&(response.ok||response.status===404)){if(cache.size>=MAX)cache.delete(cache.keys().next().value!);cache.set(id,result)}
   if(!response.ok&&response.status>=500&&previous?.status===200&&age<STALE)return {...previous,stale:true}
   return result
  }catch(error){if(previous?.status===200&&age<STALE)return {...previous,stale:true};throw error}
  finally{if(requestEpoch===epoch)inFlight.delete(id)}
 })()
 inFlight.set(id,task)
 return task
}
