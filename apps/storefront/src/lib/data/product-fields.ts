export const PRODUCT_LIST_FIELDS =
  "id,title,handle,status,subtitle,thumbnail,*images,*collection,*type,*options,*variants.options,*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,+metadata,*tags"

// Used when a route must inspect more than one page of candidates (sorting,
// faceting, and recommendations). Omitting secondary image galleries keeps
// those larger responses small while retaining price, stock, size, tags and
// the primary card image.
export const PRODUCT_CANDIDATE_FIELDS =
  "id,title,handle,status,subtitle,thumbnail,*collection,*type,*options,*variants.options,*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,+metadata,*tags"

export const PRODUCT_DETAIL_FIELDS =
  "id,title,handle,status,subtitle,description,thumbnail,*images,*collection,*type,*options,*options.values,*variants.options,variants.images.id,*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,+variants.metadata,+metadata,*tags"
