import { ADRIAN_SUPPLIER_PRODUCTS, planAdrianMappings, auditAdrianMappings } from '../adrian-supplier-mapping'
function products() { return ADRIAN_SUPPLIER_PRODUCTS.map(p=>({id:'adrian',handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:`size-${title}`,title,sku}))})) }
it('maps EU 36-46 to exact supplier SKUs and leaves unsupported EU35 unmapped',()=>{
 const plan=planAdrianMappings(products())
 expect(plan.rows).toHaveLength(11);expect(plan.skipped).toEqual([{variant_id:'size-35',code:'22209001',eu:'35'}])
 expect(plan.rows.find(r=>r.variant_id==='size-36')).toMatchObject({platform:'WD',spu_code:'4443047648',sku_code:'48968828079',cost_cny:138,active:true})
 expect(plan.rows.find(r=>r.variant_id==='size-46')?.sku_code).toBe('124951420392')
 expect(auditAdrianMappings(plan,plan.rows).verified).toBe(true)
 expect(auditAdrianMappings(plan,plan.rows.slice(1)).verified).toBe(false)
 expect(auditAdrianMappings(plan,[...plan.rows,{variant_id:'size-35',active:true}]).verified).toBe(false)
 const p=products();expect(planAdrianMappings([...p,{...p[0],handle:'dr-martens-adrian-black-undersized-damaged-box-nz-stock-clearance'}]).rows).toHaveLength(11)
})
it('rejects changed product identity and incorrect or duplicate sizes',()=>{
 const p=products();p[0].external_id='wrong';expect(()=>planAdrianMappings(p)).toThrow('code mismatch')
 const q=products();q[0].variants[0].title='36.5';expect(()=>planAdrianMappings(q)).toThrow('EU size')
 const z=products();z[0].variants.push(z[0].variants[0]);expect(()=>planAdrianMappings(z)).toThrow('duplicate')
})
