import { AuthenticatedMedusaRequest,MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { MARKETING_MODULE } from "../../../../modules/marketing"
import MarketingModuleService from "../../../../modules/marketing/service"
import { getRecoveryConfiguration } from "../../../../lib/recovery-configuration"
import { saveRecoveryConfigurationWorkflow } from "../../../../workflows/marketing/save-recovery-configuration"
const schema=z.object({enabled:z.boolean(),inactivity_minutes:z.number().int().min(60).max(10080),steps:z.array(z.object({sequence:z.number().int().min(1).max(3),delay_hours:z.number().min(0).max(720),subject:z.string().trim().min(1).max(180)})).length(3),confirmation:z.literal("UPDATE RECOVERY")}).refine(value=>value.steps.every((step,index)=>step.sequence===index+1)&&(value.steps[0].delay_hours<value.steps[1].delay_hours&&value.steps[1].delay_hours<value.steps[2].delay_hours),{message:"Three steps must have increasing delays and sequences 1, 2, 3"})
export async function GET(req:AuthenticatedMedusaRequest,res:MedusaResponse){const service:MarketingModuleService=req.scope.resolve(MARKETING_MODULE);res.json({configuration:await getRecoveryConfiguration(service),scope:"Timing and subjects apply to newly detected carts. Pause applies to all pending recovery sends."})}
export async function POST(req:AuthenticatedMedusaRequest,res:MedusaResponse){const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({message:parsed.error.issues.map(i=>i.message).join("; ")});const {result}=await saveRecoveryConfigurationWorkflow(req.scope).run({input:{...parsed.data,updated_by:req.auth_context?.actor_id||null}});res.json(result)}
