import source from '../data/tnf-vest-supplier-mapping.json'
import { planTnfVestMappings, auditTnfVestMappings, TNF_VEST_SIZE } from '../tnf-vest-supplier-mapping'
const products = () => source.products.map((p,i)=>({id:`p${i}`,handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku],j)=>({id:`v${i}-${j}`,title,sku}))}))
test('maps approved colours using jacket sizing and excludes unsupported sizes',()=>{
 const plan=planTnfVestMappings(products())
 expect(plan.rows).toHaveLength(702);expect(plan.skipped).toHaveLength(117)
 expect(TNF_VEST_SIZE).toEqual({XXS:'XS',XS:'S',S:'M',M:'L',L:'XL',XL:'XXL'})
 for(const p of products()) for(const v of p.variants){
  const [colour,size]=v.title.split(' / ');const row=plan.rows.find(r=>r.variant_id===v.id)
  if(['Purple','Light Blue','Yellow'].includes(colour)||size==='XXL') expect(row).toBeUndefined()
  else {expect(row?.platform).toBe('ALIBABA');expect(row?.supplier_attribute).toContain(`/ ${TNF_VEST_SIZE[size]} (MUSE ${size})`)}
 }
 expect(auditTnfVestMappings(plan,plan.rows).verified).toBe(true)
 expect(auditTnfVestMappings(plan,plan.rows.slice(1)).verified).toBe(false)
 expect(auditTnfVestMappings(plan,[...plan.rows,{variant_id:plan.skipped[0].variant_id,active:true}]).verified).toBe(false)
})
test('refuses identity changes',()=>{const p=products();p[0].variants[0].sku='wrong';expect(()=>planTnfVestMappings(p)).toThrow('variant changed')})
