import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261009210936 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "delivery_holiday" drop constraint if exists "delivery_holiday_date_unique";`);
    this.addSql(`create table if not exists "delivery" ("id" text not null, "status" text check ("status" in ('scheduled', 'received', 'preparing', 'ready_for_pickup', 'shipped', 'delivered', 'problem', 'cancelled')) not null default 'received', "previous_status" text check ("previous_status" in ('scheduled', 'received', 'preparing', 'ready_for_pickup', 'shipped', 'delivered', 'problem', 'cancelled')) null, "stock_location_id" text not null, "pickup_name" text not null, "pickup_address" text null, "scheduled_date" text not null, "window_starts_at" text not null, "window_ends_at" text not null, "recipient_name" text not null, "recipient_phone" text null, "address" jsonb not null, "latitude" real null, "longitude" real null, "special_instructions" text null, "currency_code" text not null, "distance_km" real null, "estimated_cost" numeric not null, "actual_cost" numeric null, "carrier_name" text null, "tracking_url" text null, "problem_reason" text null, "guardian_user_id" text null, "raw_estimated_cost" jsonb not null, "raw_actual_cost" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_deleted_at" ON "delivery" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_status" ON "delivery" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_scheduled_date" ON "delivery" ("scheduled_date") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_stock_location_id" ON "delivery" ("stock_location_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_event" ("id" text not null, "from_status" text check ("from_status" in ('scheduled', 'received', 'preparing', 'ready_for_pickup', 'shipped', 'delivered', 'problem', 'cancelled')) null, "to_status" text check ("to_status" in ('scheduled', 'received', 'preparing', 'ready_for_pickup', 'shipped', 'delivered', 'problem', 'cancelled')) not null, "note" text null, "actor_id" text null, "delivery_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_event_delivery_id" ON "delivery_event" ("delivery_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_event_deleted_at" ON "delivery_event" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_holiday" ("id" text not null, "date" text not null, "label" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_holiday_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_delivery_holiday_date_unique" ON "delivery_holiday" ("date") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_holiday_deleted_at" ON "delivery_holiday" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_rate" ("id" text not null, "name" text not null, "currency_code" text not null, "base_amount" numeric not null, "per_km_amount" numeric not null, "split_surcharge_amount" numeric not null default 0, "max_distance_km" real not null default 25, "road_factor" real not null default 1.3, "average_speed_kmh" real not null default 25, "demand_threshold" real not null default 0.8, "demand_factor" real not null default 1.2, "round_to" integer not null default 10, "is_active" boolean not null default true, "raw_base_amount" jsonb not null, "raw_per_km_amount" jsonb not null, "raw_split_surcharge_amount" jsonb not null default '{"value":"0","precision":20}', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_rate_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_rate_deleted_at" ON "delivery_rate" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_rate_surcharge" ("id" text not null, "label" text not null, "weekday" integer null, "holidays_only" boolean not null default false, "starts_at" text null, "ends_at" text null, "factor" real not null, "rate_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_rate_surcharge_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_rate_surcharge_rate_id" ON "delivery_rate_surcharge" ("rate_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_rate_surcharge_deleted_at" ON "delivery_rate_surcharge" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "delivery_window" ("id" text not null, "label" text not null, "starts_at" text not null, "ends_at" text not null, "sort_order" integer not null default 0, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_window_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_window_deleted_at" ON "delivery_window" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "delivery_event" add constraint "delivery_event_delivery_id_foreign" foreign key ("delivery_id") references "delivery" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table if exists "delivery_rate_surcharge" add constraint "delivery_rate_surcharge_rate_id_foreign" foreign key ("rate_id") references "delivery_rate" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "delivery_event" drop constraint if exists "delivery_event_delivery_id_foreign";`);

    this.addSql(`alter table if exists "delivery_rate_surcharge" drop constraint if exists "delivery_rate_surcharge_rate_id_foreign";`);

    this.addSql(`drop table if exists "delivery" cascade;`);

    this.addSql(`drop table if exists "delivery_event" cascade;`);

    this.addSql(`drop table if exists "delivery_holiday" cascade;`);

    this.addSql(`drop table if exists "delivery_rate" cascade;`);

    this.addSql(`drop table if exists "delivery_rate_surcharge" cascade;`);

    this.addSql(`drop table if exists "delivery_window" cascade;`);
  }

}
