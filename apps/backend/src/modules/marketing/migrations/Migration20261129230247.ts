import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261129230247 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "email_message" add column if not exists "recovery_id" text null, add column if not exists "source_event_id" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "email_message" drop column if exists "recovery_id", drop column if exists "source_event_id";`);
  }

}
