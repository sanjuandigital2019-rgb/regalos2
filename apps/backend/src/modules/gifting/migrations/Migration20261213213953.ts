import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261213213953 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "gift_combo" drop constraint if exists "gift_combo_code_unique";`);
    this.addSql(`create table if not exists "gift_combo" ("id" text not null, "code" text not null, "name" text not null, "audience" text not null, "description" text null, "badge" text null, "box_size_code" text not null, "finish" text not null default 'ciruela', "items" jsonb not null, "sort_order" integer not null default 0, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gift_combo_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gift_combo_code_unique" ON "gift_combo" ("code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_gift_combo_deleted_at" ON "gift_combo" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gift_combo" cascade;`);
  }

}
