import { Migration } from "@medusajs/framework/mikro-orm/migrations"
export class Migration20261217040000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "buckydrop_exchange_email_flow" ("id" text primary key, "exchange_id" text not null, "order_id" text not null, "confirmed_at" timestamptz not null, "preparing_due_at" timestamptz not null, "status" text not null default 'active', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null);`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buckydrop_exchange_email_flow_exchange_id_unique" ON "buckydrop_exchange_email_flow" ("exchange_id") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_buckydrop_exchange_email_flow_deleted_at" ON "buckydrop_exchange_email_flow" ("deleted_at") WHERE deleted_at IS NULL;`)
    this.addSql(`create table if not exists "buckydrop_exchange_email_delivery" ("id" text primary key, "dedupe_key" text not null, "exchange_id" text not null, "order_id" text not null, "stage" text not null, "package_code" text null, "status" text not null default 'sending', "sent_at" timestamptz null, "error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null);`)
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buckydrop_exchange_email_delivery_dedupe_key_unique" ON "buckydrop_exchange_email_delivery" ("dedupe_key") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_buckydrop_exchange_email_delivery_deleted_at" ON "buckydrop_exchange_email_delivery" ("deleted_at") WHERE deleted_at IS NULL;`)
  }
  override async down(): Promise<void> {
    this.addSql(`drop table if exists "buckydrop_exchange_email_delivery";`)
    this.addSql(`drop table if exists "buckydrop_exchange_email_flow";`)
  }
}
