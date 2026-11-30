import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261129224148 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "email_message" drop constraint if exists "email_message_tracking_token_unique";`);
    this.addSql(`alter table if exists "email_interaction" drop constraint if exists "email_interaction_deduplication_key_unique";`);
    this.addSql(`create table if not exists "email_interaction" ("id" text not null, "message_id" text not null, "campaign_id" text null, "kind" text check ("kind" in ('open', 'click', 'delivered', 'bounced', 'complained', 'unsubscribed')) not null, "destination" text null, "occurred_at" timestamptz not null, "device" text null, "country" text null, "source" text not null default 'tracking', "deduplication_key" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "email_interaction_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_interaction_deleted_at" ON "email_interaction" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_interaction_message_id_occurred_at" ON "email_interaction" ("message_id", "occurred_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_interaction_campaign_id_kind_occurred_at" ON "email_interaction" ("campaign_id", "kind", "occurred_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_email_interaction_deduplication_key_unique" ON "email_interaction" ("deduplication_key") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "email_message" ("id" text not null, "email" text not null, "subject" text not null, "category" text not null, "campaign_id" text null, "email_event_id" text null, "tracking_token" text not null, "provider_id" text null, "status" text check ("status" in ('sending', 'sent', 'failed', 'delivered', 'bounced', 'complained')) not null default 'sending', "sent_at" timestamptz null, "delivered_at" timestamptz null, "bounced_at" timestamptz null, "complained_at" timestamptz null, "error" text null, "is_test" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "email_message_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_message_deleted_at" ON "email_message" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_email_message_tracking_token_unique" ON "email_message" ("tracking_token") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_message_campaign_id_sent_at" ON "email_message" ("campaign_id", "sent_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_message_provider_id" ON "email_message" ("provider_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_message_email_event_id" ON "email_message" ("email_event_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "email_interaction" cascade;`);

    this.addSql(`drop table if exists "email_message" cascade;`);
  }

}
