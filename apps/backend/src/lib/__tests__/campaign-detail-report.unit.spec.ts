import { buildCampaignDetailReport } from "../campaign-detail-report"
const campaign={id:"c1",name:"Test",status:"sent"}
const recipients=[{id:"r1",subscriber_id:"s1",email:"one@example.com",status:"sent"},{id:"r2",subscriber_id:"s2",email:"two@example.com",status:"sent"}]
const messages=[{id:"m1",campaign_id:"c1",email:"one@example.com",sent_at:"2026-11-29T22:00:00Z",status:"sent",is_test:false},{id:"m2",campaign_id:"c1",email:"two@example.com",sent_at:"2026-11-29T22:00:00Z",status:"sent",is_test:false},{id:"test",email:"internal@example.com",is_test:true,sent_at:"2026-11-29T22:00:00Z"}]
const event=(message_id:string,kind:string,destination?:string)=>({message_id,kind,destination,occurred_at:"2026-11-29T22:10:00Z",device:"proxy"})
describe("detailed campaign reporting",()=>{
 test("distinguishes total events from unique messages and excludes tests",()=>{
  const report=buildCampaignDetailReport({campaign,messages,recipients,events:[],attributions:[],interactions:[event("m1","open"),event("m1","open"),event("m1","click","https://musenz.com/store"),event("m1","click","https://musenz.com/store"),event("test","open")]})
  expect(report.summary.sent).toBe(2);expect(report.summary.opened).toBe(1);expect(report.summary.total_opens).toBe(2);expect(report.summary.clicked).toBe(1);expect(report.summary.total_clicks).toBe(2);expect(report.summary.delivered).toBe(0);expect(report.summary.click_rate).toBe(0.5)
  expect(report.links[0]).toMatchObject({unique_clicks:1,total_clicks:2,recipients:["one@example.com"]})
  expect(report.recipients[0]).toMatchObject({opens:2,clicks:2});expect(report.coverage.country).toBe(false)
 })
 test("does not fabricate historical total counts or unrelated revenue",()=>{
  const report=buildCampaignDetailReport({campaign,messages:[],interactions:[],recipients,events:[{id:"e1",subscriber_id:"s1",status:"sent",first_clicked_at:"2026-11-29T22:10:00Z"}],attributions:[{order_id:"o1",campaign_id:"another",amount:999}],legacy:true})
  expect(report.summary.total_clicks).toBeNull();expect(report.summary.clicked).toBe(1);expect(report.summary.orders).toBe(0);expect(report.links).toEqual([])
 })
 test("uses sent denominator while delivery evidence is partial",()=>{
  const report=buildCampaignDetailReport({campaign,messages:[{...messages[0],delivered_at:"2026-11-29T22:01:00Z"},messages[1]],recipients,events:[],attributions:[],interactions:[event("m1","open"),event("m2","open")]})
  expect(report.summary.open_rate).toBe(1);expect(report.summary.delivery_complete).toBe(false)
 })
 test("keeps currencies separate and exposes recipient event history",()=>{
  const attributions=[{order_id:"nz",campaign_id:"c1",subscriber_id:"s1",amount:120,currency_code:"nzd",event_type:"last_click",occurred_at:"2026-11-29T23:00:00Z"},{order_id:"au",campaign_id:"c1",subscriber_id:"s1",amount:150,currency_code:"aud",event_type:"last_click",occurred_at:"2026-11-29T23:00:00Z"}]
  const report=buildCampaignDetailReport({campaign,messages,recipients,events:[],attributions,interactions:[event("m1","click","https://musenz.com/store")]})
  expect(report.summary.revenue).toBe(120);expect(report.recipients[0].revenue).toBe(120);expect(report.summary.revenue_per_recipient).toBe(60);expect(report.revenue_by_currency).toHaveLength(2);expect(report.recipients[0].activity[0].kind).toBe("click")
 })
 test("does not infer legacy delivery from engagement",()=>{
  const report=buildCampaignDetailReport({campaign,messages:[],recipients,events:[{id:"e",status:"clicked",first_clicked_at:"2026-11-29T22:10:00Z"}],attributions:[],interactions:[],legacy:true})
  expect(report.summary.delivered).toBe(0);expect(report.summary.click_rate).toBe(1)
 })

})
