import { AuthenticatedMedusaRequest,MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { manageRecoveryWorkflow } from "../../../../../../workflows/marketing/manage-recovery"
const schema=z.object({action:z.enum(["cancel","retry_failed"]),event_id:z.string().optional(),confirmation:z.string()})
export async function POST(req:AuthenticatedMedusaRequest,res:MedusaResponse){const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({message:"Invalid recovery action"});const {result}=await manageRecoveryWorkflow(req.scope).run({input:{id:req.params.id,...parsed.data}});res.json(result)}
