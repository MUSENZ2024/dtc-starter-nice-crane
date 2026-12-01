import { emailReportingMetrics, providerStatus } from "../email-reporting-metrics"
const sent=(id:string,extra={})=>({id,sent_at:"2026-12-01T00:00:00Z",...extra})
const event=(message_id:string,kind:string,device="unknown")=>({message_id,kind,device})
describe("reporting integrity",()=>{
 test("partial delivery evidence cannot inflate rates above 100 percent",()=>{
   const report=emailReportingMetrics([sent("a",{delivered_at:"2026-12-01"}),sent("b")],[event("a","open"),event("b","open")])
   expect(report.open_rate).toBe(1);expect(report.delivery_rate).toBeNull();expect(report.delivery_complete).toBe(false);expect(report.delivery_coverage).toBe(.5)
 })
 test("complete delivery uses delivered denominator and sent denominator for bounces",()=>{
   const report=emailReportingMetrics([sent("a",{delivered_at:"2026-12-01"}),sent("b",{bounced_at:"2026-12-01"})],[event("a","open"),event("a","click")])
   expect(report.delivery_rate).toBe(.5);expect(report.bounce_rate).toBe(.5);expect(report.click_rate).toBe(1);expect(report.click_to_open_rate).toBe(1)
 })
 test("proxy activity stays distinguishable and test messages never enter rates",()=>{
   const report=emailReportingMetrics([sent("a"),sent("test",{is_test:true})],[event("a","open","proxy"),event("a","open","desktop"),event("test","open"),event("a","click"),event("a","click")])
   expect(report.opened).toBe(1);expect(report.total_opens).toBe(2);expect(report.total_clicks).toBe(2);expect(report.observed_proxy_opens).toBe(1)
 })
 test("clicks without an observed open do not inflate click-to-open rate",()=>{
   const report=emailReportingMetrics([sent("a"),sent("b")],[event("a","open"),event("b","click")]);expect(report.click_to_open_rate).toBe(0)
 })
 test("delayed delivery cannot overwrite bounce or complaint",()=>{
   expect(providerStatus({bounced_at:new Date()},"delivered")).toBe("bounced")
   expect(providerStatus({complained_at:new Date()},"bounced")).toBe("complained")
 })
 test("no sends means unavailable rates",()=>{expect(emailReportingMetrics([],[]).open_rate).toBeNull()})
})
