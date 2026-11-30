import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261130030654 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "buckydrop_variant_map" drop constraint if exists "buckydrop_variant_map_variant_id_unique";`);
    this.addSql(`alter table if exists "buckydrop_shop_order" drop constraint if exists "buckydrop_shop_order_partner_order_no_unique";`);
    this.addSql(`alter table if exists "buckydrop_shop_order" drop constraint if exists "buckydrop_shop_order_order_id_unique";`);
    this.addSql(`create table if not exists "buckydrop_shop_order" ("id" text not null, "order_id" text not null, "partner_order_no" text not null, "shop_order_no" text null, "platform_order_codes" jsonb null, "status" text not null default 'submitted', "platform_order_status" integer null, "fulfillment_status" integer null, "package_codes" jsonb null, "tracking" jsonb null, "last_event" text null, "fail_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "buckydrop_shop_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buckydrop_shop_order_order_id_unique" ON "buckydrop_shop_order" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buckydrop_shop_order_partner_order_no_unique" ON "buckydrop_shop_order" ("partner_order_no") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_buckydrop_shop_order_deleted_at" ON "buckydrop_shop_order" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "buckydrop_variant_map" ("id" text not null, "variant_id" text not null, "platform" text not null, "spu_code" text not null, "sku_code" text not null, "product_link" text null, "supplier_attribute" text null, "cost_cny" numeric not null, "active" boolean not null default true, "raw_cost_cny" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "buckydrop_variant_map_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buckydrop_variant_map_variant_id_unique" ON "buckydrop_variant_map" ("variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_buckydrop_variant_map_deleted_at" ON "buckydrop_variant_map" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "buckydrop_shop_order" cascade;`);

    this.addSql(`drop table if exists "buckydrop_variant_map" cascade;`);
  }

}
