import { MEXICO_KILL_BILL_SUPPLIER_PRODUCTS, planMexicoKillBillMappings, auditMexicoKillBillMappings } from '../mexico-kill-bill-supplier-mapping'
const fixture = () => MEXICO_KILL_BILL_SUPPLIER_PRODUCTS.map(p=>({id:'mexico',handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:`v-${title}`,title,sku}))}))
it('uses the merchant-confirmed Yellow/Black option, exact EU sizes, and excludes unlisted half sizes',()=>{
 const plan=planMexicoKillBillMappings(fixture())
 expect(plan.rows).toHaveLength(13)
 expect(plan.skipped.map(r=>r.eu)).toEqual(['36.5','38.5'])
 expect(plan.rows.find(r=>r.variant_id==='v-36')).toMatchObject({sku_code:'129447600695',spu_code:'7729778341',cost_cny:90,platform:'WD'})
 expect(plan.rows.find(r=>r.variant_id==='v-41.5')?.sku_code).toBe('129447600711')
 expect(auditMexicoKillBillMappings(plan,plan.rows).verified).toBe(true)
 expect(auditMexicoKillBillMappings(plan,plan.rows.slice(1)).verified).toBe(false)
 const p=fixture();p[0].external_id='D508K-0190';expect(()=>planMexicoKillBillMappings(p)).toThrow('code mismatch')
})
