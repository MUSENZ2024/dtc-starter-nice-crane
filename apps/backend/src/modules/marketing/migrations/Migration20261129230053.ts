import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261129230053 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "email_flow_control" drop constraint if exists "email_flow_control_key_unique";`);
    this.addSql(`create table if not exists "email_flow_control" ("id" text not null, "key" text not null, "enabled" boolean not null default true, "configuration" jsonb not null, "updated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "email_flow_control_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_flow_control_deleted_at" ON "email_flow_control" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_email_flow_control_key_unique" ON "email_flow_control" ("key") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "email_flow_control" cascade;`);
  }

}
