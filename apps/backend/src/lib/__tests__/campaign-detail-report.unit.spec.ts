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
})
