import { MEXICO_BLACK_WHITE_SUPPLIER_PRODUCTS, planMexicoBlackWhiteMappings, auditMexicoBlackWhiteMappings } from '../mexico-black-white-supplier-mapping'
const fixture = () => MEXICO_BLACK_WHITE_SUPPLIER_PRODUCTS.map(p=>({id:'mexico',handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:`v-${title}`,title,sku}))}))
it('uses the black upper and white stripes option, exact EU sizes, and excludes unlisted half sizes',()=>{
 const plan=planMexicoBlackWhiteMappings(fixture())
 expect(plan.rows).toHaveLength(13)
 expect(plan.skipped.map(r=>r.eu)).toEqual(['36.5','38.5'])
 expect(plan.rows.find(r=>r.variant_id==='v-36')).toMatchObject({sku_code:'128899631063',spu_code:'7711486239',cost_cny:118.09,platform:'WD'})
 expect(plan.rows.find(r=>r.variant_id==='v-41.5')?.sku_code).toBe('128899631079')
 expect(auditMexicoBlackWhiteMappings(plan,plan.rows).verified).toBe(true)
 expect(auditMexicoBlackWhiteMappings(plan,plan.rows.slice(1)).verified).toBe(false)
 const p=fixture();p[0].external_id='D508K-0190';expect(()=>planMexicoBlackWhiteMappings(p)).toThrow('code mismatch')
})
