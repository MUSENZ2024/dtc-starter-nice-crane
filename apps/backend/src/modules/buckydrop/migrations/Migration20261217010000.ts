import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261217010000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "buckydrop_shop_order" add column if not exists "exchange_id" text null, add column if not exists "submission_payload" jsonb null;`)
    this.addSql(`alter table "buckydrop_shop_order" drop constraint if exists "buckydrop_shop_order_order_id_unique";`)
    this.addSql(`drop index if exists "IDX_buckydrop_shop_order_order_id_unique";`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buckydrop_shop_order_original_unique" ON "buckydrop_shop_order" ("order_id") WHERE exchange_id IS NULL AND deleted_at IS NULL;`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buckydrop_shop_order_exchange_id_unique" ON "buckydrop_shop_order" ("exchange_id") WHERE deleted_at IS NULL;`)
  }
  override async down(): Promise<void> {
    // Refuse a lossy rollback once exchange purchases exist.
    this.addSql(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM buckydrop_shop_order WHERE exchange_id IS NOT NULL) THEN RAISE EXCEPTION 'Exchange purchase records exist; archive and reconcile before rollback'; END IF; END $$;`)
    this.addSql(`drop index if exists "IDX_buckydrop_shop_order_original_unique";`)
    this.addSql(`drop index if exists "IDX_buckydrop_shop_order_exchange_id_unique";`)
    this.addSql(`alter table "buckydrop_shop_order" drop column "exchange_id", drop column "submission_payload";`)
    this.addSql(`CREATE UNIQUE INDEX "IDX_buckydrop_shop_order_order_id_unique" ON "buckydrop_shop_order" ("order_id") WHERE deleted_at IS NULL;`)
  }
}
