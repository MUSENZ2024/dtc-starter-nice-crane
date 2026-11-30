import { model } from "@medusajs/framework/utils"
const EmailFlowControl=model.define("email_flow_control",{id:model.id().primaryKey(),key:model.text(),enabled:model.boolean().default(true),configuration:model.json(),updated_by:model.text().nullable()}).indexes([{on:["key"],unique:true}])
export default EmailFlowControl
