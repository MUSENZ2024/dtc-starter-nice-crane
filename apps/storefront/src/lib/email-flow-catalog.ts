export const EMAIL_FLOW_CATALOG = [
 {key:"order_confirmation",name:"Order confirmation",area:"Orders",trigger:"Order placed",description:"Immediate confirmation with items, payment and fulfilment details.",mode:"event",steps:[{name:"Order confirmation",timing:"Immediately after order placed"}]},
 {key:"order_preparing",name:"Order preparing",area:"Orders",trigger:"Unshipped order after 36 hours",description:"Hourly check of eligible orders from the last seven days. Stops once fulfilled or already notified.",mode:"scheduled",steps:[{name:"Preparing update",timing:"36 hours after order; hourly eligibility check"}]},
 {key:"order_shipped",name:"Shipping confirmation",area:"Shipping",trigger:"Fulfilment shipped",description:"Shipment and tracking details, including partial shipments.",mode:"event",steps:[{name:"Shipment update",timing:"After shipment event"}]},
 {key:"order_arrived",name:"Arrived in New Zealand",area:"Shipping",trigger:"Arrival signal in tracking",description:"Checks recent fulfilments for a verified New Zealand arrival signal and avoids duplicate order updates.",mode:"scheduled",steps:[{name:"NZ arrival update",timing:"When arrival is confirmed"}]},
 {key:"order_manual",name:"Manual order updates",area:"Orders",trigger:"Staff sends an order update",description:"Staff-selected order status templates and notes. No automatic activation.",mode:"manual",steps:[{name:"Selected order template",timing:"On explicit staff action"}]},
 {key:"abandoned_cart",name:"Abandoned-cart recovery",area:"Recovery",trigger:"Identified incomplete cart becomes inactive",description:"Four stages with linked merchandise, a genuine plain-text Melissa follow-up, independent 30/60-minute and existing-offer framing tests, and saved-checkout recovery.",mode:"recovery",steps:[{name:"Visual reminder",timing:"30 or 60 minutes inactive; next dispatcher tick"},{name:"Melissa plain-text follow-up",timing:"24 hours after first send"},{name:"Offer framing or no-offer reminder",timing:"48 hours after first send"},{name:"Final reminder",timing:"72 hours after first send"}]},
 {key:"welcome",name:"Welcome and first-order offer",area:"Marketing",trigger:"Eligible marketing signup",description:"Consent-based welcome sequences. Existing-customer classification and offer eligibility are evaluated separately.",mode:"marketing",steps:[]},
 {key:"campaign",name:"Scheduled campaigns",area:"Marketing",trigger:"Confirmed campaign schedule",description:"Approved campaigns dispatched to a materialised audience with consent and allowance checks.",mode:"campaign",steps:[]},
 {key:"owner_alert",name:"Internal order alerts",area:"Internal",trigger:"Order placed",description:"Operational order alerts for the store team. Kept separate from customer marketing.",mode:"internal",steps:[{name:"Owner alert",timing:"After order placed"}]},
] as const
export function classifyEmailArea(subject:string,template="",trigger=""){
 const text=(subject+" "+template+" "+trigger).toLowerCase()
 if(/abandon|cart|ready to ship|order status: incomplete|should we keep this open|won.t stay available|help with your muse order/.test(text))return "abandoned_cart"
 if(/welcome|code come through|first order|four muse|shopping with muse|offer.*expir/.test(text))return "welcome"
 if(/new order #|owner.alert/.test(text))return "owner_alert"
 if(/confirm|order.placed/.test(text))return "order_confirmation"
 if(/arriv|new zealand|landed/.test(text))return "order_arrived"
 if(/shipped|shipment|dispatch/.test(text))return "order_shipped"
 if(/prepar|processed/.test(text))return "order_preparing"
 if(/order/.test(text))return "order_manual"
 return "unclassified"
}
