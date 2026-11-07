import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261010171740 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "delivery" add column if not exists "order_id" text not null, add column if not exists "order_display_id" integer null, add column if not exists "items" jsonb not null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_order_id" ON "delivery" ("order_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_delivery_order_id";`);
    this.addSql(`alter table if exists "delivery" drop column if exists "order_id", drop column if exists "order_display_id", drop column if exists "items";`);
  }

}
