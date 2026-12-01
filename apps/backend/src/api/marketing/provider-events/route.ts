import { createHmac,timingSafeEqual } from "node:crypto"
import { MedusaRequest,MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { recordEmailProviderEventWorkflow } from "../../../workflows/marketing/record-email-provider-event"
const EventSchema=z.strictObject({event_id:z.string().min(1).max(200),message_id:z.string().min(1).max(200).optional(),notification_id:z.string().min(1).max(200).optional(),kind:z.enum(["delivered","bounced","complained"]),occurred_at:z.iso.datetime()}).refine(data=>Boolean(data.message_id)!==Boolean(data.notification_id),{message:"Supply exactly one message_id or notification_id"})
// A provider-specific relay must authenticate and normalize its events to this signed contract.
export async function POST(req:MedusaRequest,res:MedusaResponse){
 const secret=process.env.MUSE_EMAIL_EVENT_SECRET
 if(!secret)return res.status(503).json({message:"Provider event ingestion is not configured"})
 const parsed=EventSchema.safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:"Invalid provider event"})
 if(new Date(parsed.data.occurred_at).getTime()>Date.now()+300000)return res.status(400).json({message:"Provider event time is in the future"})
 const timestamp=String(req.headers["x-muse-timestamp"]||"")
 const signature=String(req.headers["x-muse-signature"]||"")
 if(!/^\d+$/.test(timestamp)||Math.abs(Date.now()/1000-Number(timestamp))>300||!/^[a-f0-9]{64}$/.test(signature))return res.status(401).end()
 const expected=createHmac("sha256",secret).update(timestamp+"."+JSON.stringify(parsed.data)).digest("hex")
 if(!timingSafeEqual(Buffer.from(expected),Buffer.from(signature)))return res.status(401).end()
 const {result}=await recordEmailProviderEventWorkflow(req.scope).run({input:parsed.data})
 return res.json(result)
}
