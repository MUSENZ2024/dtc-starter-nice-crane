import { MEXICO_BEIGE_GRASS_GREEN_SUPPLIER_PRODUCTS, planMexicoBeigeGrassGreenMappings, auditMexicoBeigeGrassGreenMappings } from '../mexico-beige-grass-green-supplier-mapping'
const fixture = () => MEXICO_BEIGE_GRASS_GREEN_SUPPLIER_PRODUCTS.map(p=>({id:'mexico',handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:`v-${title}`,title,sku}))}))
it('maps only the selected leather colour with exact EU sizes and leaves absent half sizes unmapped',()=>{
 const plan=planMexicoBeigeGrassGreenMappings(fixture())
 expect(plan.rows).toHaveLength(13)
 expect(plan.skipped.map(r=>r.eu).sort()).toEqual(['36.5','38.5'])
 expect(plan.rows.find(r=>r.variant_id==='v-36')).toMatchObject({sku_code:'128899631273',spu_code:'7711486239',cost_cny:118.09,platform:'WD'})
 expect(plan.rows.find(r=>r.variant_id==='v-41.5')?.sku_code).toBe('128899631289')
 expect(plan.rows.every(r=>r.supplier_attribute?.includes('棕绿（真皮）'))).toBe(true)
 expect(auditMexicoBeigeGrassGreenMappings(plan,plan.rows).verified).toBe(true)
 expect(auditMexicoBeigeGrassGreenMappings(plan,plan.rows.slice(1)).verified).toBe(false)
 expect(auditMexicoBeigeGrassGreenMappings(plan,[...plan.rows,{variant_id:'v-36.5',active:true}]).verified).toBe(false)
 const wrong=fixture();wrong[0].external_id='DL408-0490';expect(()=>planMexicoBeigeGrassGreenMappings(wrong)).toThrow('code mismatch')
})
