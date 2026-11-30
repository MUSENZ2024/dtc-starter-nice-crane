import { createStep,StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { ABANDONED_CART_MODULE } from "../../../modules/abandoned-cart"
import AbandonedCartModuleService from "../../../modules/abandoned-cart/service"
export type ManageRecoveryInput={id:string;action:"cancel"|"retry_failed";event_id?:string;confirmation:string}
export const manageRecoveryStep=createStep("manage-recovery",async(input:ManageRecoveryInput,{container})=>{
 const expected=input.action==="cancel"?"CANCEL RECOVERY":"RETRY RECOVERY"
 if(input.confirmation!==expected)throw new MedusaError(MedusaError.Types.NOT_ALLOWED,"Explicit recovery confirmation required")
 const service:AbandonedCartModuleService=container.resolve(ABANDONED_CART_MODULE)
 const campaign=await service.retrieveAbandonedCartCampaign(input.id)
 if(campaign.status!=="active")throw new MedusaError(MedusaError.Types.NOT_ALLOWED,"Only active recoveries can be changed")
 if(input.action==="cancel"){
  const events=await service.listAbandonedCartEmailEvents({campaign_id:input.id,status:["scheduled","failed"]})
  if(events.length)await service.updateAbandonedCartEmailEvents(events.map(e=>({id:e.id,status:"cancelled" as const,cancelled_at:new Date()})))
  await service.updateAbandonedCartCampaigns({id:input.id,status:"cancelled",last_email_status:"cancelled"})
 }else{
  const event=await service.retrieveAbandonedCartEmailEvent(input.event_id||"")
  if(event.campaign_id!==campaign.id||event.status!=="failed")throw new MedusaError(MedusaError.Types.NOT_ALLOWED,"Only a failed step from this recovery can be retried")
  const {data:carts}=await container.resolve("query").graph({entity:"cart",fields:["id","completed_at"],filters:{id:campaign.cart_id}})
  if(!carts[0]||carts[0].completed_at)throw new MedusaError(MedusaError.Types.NOT_ALLOWED,"Cart is missing or already completed")
  await service.updateAbandonedCartEmailEvents({id:event.id,status:"scheduled",scheduled_at:new Date(Date.now()+60000),failed_at:null,error_message:null})
  await service.updateAbandonedCartCampaigns({id:input.id,last_email_status:"scheduled"})
 }
 return new StepResponse({success:true,action:input.action})
})
