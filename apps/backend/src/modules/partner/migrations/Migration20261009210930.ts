import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261009210930 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "partner_point" ("id" text not null, "name" text not null, "latitude" real not null, "longitude" real not null, "prep_capacity_per_window" integer not null default 10, "prep_time_minutes" integer not null default 30, "contact_name" text null, "contact_phone" text null, "notes" text null, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "partner_point_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_partner_point_deleted_at" ON "partner_point" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "partner_point_opening_hour" ("id" text not null, "weekday" integer not null, "opens_at" text not null, "closes_at" text not null, "partner_point_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "partner_point_opening_hour_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_partner_point_opening_hour_partner_point_id" ON "partner_point_opening_hour" ("partner_point_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_partner_point_opening_hour_deleted_at" ON "partner_point_opening_hour" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "partner_point_opening_hour" add constraint "partner_point_opening_hour_partner_point_id_foreign" foreign key ("partner_point_id") references "partner_point" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "partner_point_opening_hour" drop constraint if exists "partner_point_opening_hour_partner_point_id_foreign";`);

    this.addSql(`drop table if exists "partner_point" cascade;`);

    this.addSql(`drop table if exists "partner_point_opening_hour" cascade;`);
  }

}
