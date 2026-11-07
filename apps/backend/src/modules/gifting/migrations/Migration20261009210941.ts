import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261009210941 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "gift_box_size" drop constraint if exists "gift_box_size_code_unique";`);
    this.addSql(`create table if not exists "gift_box_size" ("id" text not null, "code" text not null, "name" text not null, "description" text null, "max_items" integer not null, "max_extras" integer not null default 3, "max_message_length" integer not null default 300, "sort_order" integer not null default 0, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gift_box_size_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gift_box_size_code_unique" ON "gift_box_size" ("code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_gift_box_size_deleted_at" ON "gift_box_size" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "recipient" ("id" text not null, "name" text not null, "relationship" text null, "age_range" text null, "interests" text[] not null default '{}', "usual_budget" numeric null, "notes" text null, "raw_usual_budget" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "recipient_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_recipient_deleted_at" ON "recipient" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "important_date" ("id" text not null, "kind" text check ("kind" in ('birthday', 'anniversary', 'other')) not null default 'other', "label" text not null, "month" integer not null, "day" integer not null, "year" integer null, "remind_days_before" integer not null default 7, "last_reminded_year" integer null, "recipient_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "important_date_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_important_date_recipient_id" ON "important_date" ("recipient_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_important_date_deleted_at" ON "important_date" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_important_date_month_day" ON "important_date" ("month", "day") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "important_date" add constraint "important_date_recipient_id_foreign" foreign key ("recipient_id") references "recipient" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "important_date" drop constraint if exists "important_date_recipient_id_foreign";`);

    this.addSql(`drop table if exists "gift_box_size" cascade;`);

    this.addSql(`drop table if exists "recipient" cascade;`);

    this.addSql(`drop table if exists "important_date" cascade;`);
  }

}
