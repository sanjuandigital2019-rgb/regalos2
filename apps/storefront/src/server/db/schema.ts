import { sql } from "drizzle-orm"
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

/**
 * Esquema de la base (Supabase Postgres). Precios en pesos como unidad mayor
 * (4500 = $4.500). Fechas y horas locales de Argentina como texto
 * ("YYYY-MM-DD", "HH:MM"). Todas las tablas tienen RLS activado sin politicas
 * (ver la migracion): solo el servidor, con la contrasena de la base, las lee.
 */

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())

// ---------------------------------------------------------------- personas

export const staffUser = pgTable("staff_user", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  // admin: todo el panel; guardian: solo Entregas
  role: text("role", { enum: ["admin", "guardian"] })
    .notNull()
    .default("guardian"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const customer = pgTable("customer", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  firstName: text("first_name").notNull().default(""),
  lastName: text("last_name").notNull().default(""),
  phone: text("phone"),
  // Sin contrasena si solo entra con Google
  passwordHash: text("password_hash"),
  googleSub: text("google_sub").unique(),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** Sesion abierta. El id es el hash SHA-256 del token de la cookie: la base nunca tiene el token. */
export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    subjectType: text("subject_type", { enum: ["customer", "staff"] }).notNull(),
    subjectId: text("subject_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("session_subject_idx").on(t.subjectType, t.subjectId)]
)

/** Token de un solo uso (recuperar contrasena). Se guarda el hash. */
export const authToken = pgTable("auth_token", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["password_reset"] }).notNull(),
  subjectType: text("subject_type", { enum: ["customer", "staff"] }).notNull(),
  subjectId: text("subject_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
})

export const customerAddress = pgTable(
  "customer_address",
  {
    id: text("id").primaryKey(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customer.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    address1: text("address_1").notNull(),
    address2: text("address_2"),
    city: text("city").notNull(),
    province: text("province"),
    postalCode: text("postal_code"),
    phone: text("phone"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("customer_address_customer_idx").on(t.customerId)]
)

// ---------------------------------------------------------------- catalogo

export const category = pgTable("category", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  handle: text("handle").notNull().unique(),
  description: text("description"),
  parentId: text("parent_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
})

export const collection = pgTable("collection", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  handle: text("handle").notNull().unique(),
  createdAt: createdAt(),
})

export type ProductOption = { title: string; values: string[] }

export const product = pgTable(
  "product",
  {
    id: text("id").primaryKey(),
    handle: text("handle").notNull().unique(),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    description: text("description"),
    thumbnail: text("thumbnail"),
    status: text("status", { enum: ["draft", "published"] })
      .notNull()
      .default("draft"),
    // product (va en caja o suelto), extra, card (tarjeta), box (caja fisica)
    giftKind: text("gift_kind", { enum: ["product", "extra", "card", "box"] })
      .notNull()
      .default("product"),
    // ocasion:*, para:*, gusto:*, edad:*
    tags: text("tags")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    // Datos 3D de la Experiencia (ver experience.ts)
    xp: jsonb("xp"),
    options: jsonb("options").$type<ProductOption[]>().notNull().default([]),
    collectionId: text("collection_id").references(() => collection.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("product_status_idx").on(t.status), index("product_tags_idx").using("gin", t.tags)]
)

export const productCategory = pgTable(
  "product_category",
  {
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.categoryId] })]
)

export const productImage = pgTable(
  "product_image",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("product_image_product_idx").on(t.productId)]
)

export const productVariant = pgTable(
  "product_variant",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    sku: text("sku").unique(),
    price: integer("price").notNull(),
    // Precio anterior, para mostrar la oferta
    compareAtPrice: integer("compare_at_price"),
    options: jsonb("options").$type<Record<string, string>>().notNull().default({}),
    // false: se vende sin controlar stock (por ejemplo, la tarjeta)
    manageInventory: boolean("manage_inventory").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("product_variant_product_idx").on(t.productId)]
)

// ---------------------------------------------------------------- puntos y stock

export const partnerPoint = pgTable("partner_point", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address"),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  // Pedidos que puede preparar por franja de entrega
  prepCapacityPerWindow: integer("prep_capacity_per_window").notNull().default(10),
  // Minutos que tarda en armar un pedido
  prepTimeMinutes: integer("prep_time_minutes").notNull().default(30),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const partnerPointOpeningHour = pgTable(
  "partner_point_opening_hour",
  {
    id: text("id").primaryKey(),
    pointId: text("point_id")
      .notNull()
      .references(() => partnerPoint.id, { onDelete: "cascade" }),
    // 0 = domingo ... 6 = sabado
    weekday: integer("weekday").notNull(),
    opensAt: text("opens_at").notNull(),
    closesAt: text("closes_at").notNull(),
  },
  (t) => [index("opening_hour_point_idx").on(t.pointId)]
)

/** Stock de una variante en un punto. reserved: apartado por pedidos que todavia no salieron. */
export const stockLevel = pgTable(
  "stock_level",
  {
    pointId: text("point_id")
      .notNull()
      .references(() => partnerPoint.id, { onDelete: "cascade" }),
    variantId: text("variant_id")
      .notNull()
      .references(() => productVariant.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(0),
    reserved: integer("reserved").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.pointId, t.variantId] }), index("stock_level_variant_idx").on(t.variantId)]
)

/** Reserva de stock de un pedido. Se descuenta al salir el pedido o se libera si se cancela o vence. */
export const stockReservation = pgTable(
  "stock_reservation",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull(),
    pointId: text("point_id").notNull(),
    variantId: text("variant_id").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("stock_reservation_order_idx").on(t.orderId)]
)

export const stockMovement = pgTable(
  "stock_movement",
  {
    id: text("id").primaryKey(),
    variantId: text("variant_id").notNull(),
    pointId: text("point_id").notNull(),
    kind: text("kind", {
      enum: ["entry", "adjustment", "transfer_out", "transfer_in", "import", "sale"],
    }).notNull(),
    quantityDelta: integer("quantity_delta").notNull(),
    quantityAfter: integer("quantity_after").notNull(),
    reference: text("reference"),
    note: text("note"),
    actorId: text("actor_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("stock_movement_point_idx").on(t.pointId),
    index("stock_movement_variant_idx").on(t.variantId),
    index("stock_movement_reference_idx").on(t.reference),
  ]
)

/** Umbral de reposicion. Sin punto, vale para todos los que no tengan uno propio. */
export const stockThreshold = pgTable(
  "stock_threshold",
  {
    id: text("id").primaryKey(),
    variantId: text("variant_id")
      .notNull()
      .references(() => productVariant.id, { onDelete: "cascade" }),
    pointId: text("point_id").references(() => partnerPoint.id, { onDelete: "cascade" }),
    minQuantity: integer("min_quantity").notNull(),
    targetQuantity: integer("target_quantity").notNull(),
  },
  (t) => [uniqueIndex("stock_threshold_unique").on(t.variantId, sql`coalesce(${t.pointId}, '')`)]
)

// ---------------------------------------------------------------- envios

export const deliveryRate = pgTable("delivery_rate", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  baseAmount: integer("base_amount").notNull(),
  perKmAmount: integer("per_km_amount").notNull(),
  splitSurchargeAmount: integer("split_surcharge_amount").notNull().default(0),
  maxDistanceKm: doublePrecision("max_distance_km").notNull().default(25),
  roadFactor: doublePrecision("road_factor").notNull().default(1.3),
  averageSpeedKmh: doublePrecision("average_speed_kmh").notNull().default(25),
  demandThreshold: doublePrecision("demand_threshold").notNull().default(0.8),
  demandFactor: doublePrecision("demand_factor").notNull().default(1.2),
  roundTo: integer("round_to").notNull().default(10),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: createdAt(),
})

export const deliveryRateSurcharge = pgTable("delivery_rate_surcharge", {
  id: text("id").primaryKey(),
  rateId: text("rate_id")
    .notNull()
    .references(() => deliveryRate.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  weekday: integer("weekday"),
  holidaysOnly: boolean("holidays_only").notNull().default(false),
  startsAt: text("starts_at"),
  endsAt: text("ends_at"),
  factor: doublePrecision("factor").notNull(),
})

export const deliveryWindow = pgTable("delivery_window", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  startsAt: text("starts_at").notNull(),
  endsAt: text("ends_at").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
})

export const deliveryHoliday = pgTable("delivery_holiday", {
  id: text("id").primaryKey(),
  date: text("date").notNull().unique(),
  label: text("label").notNull(),
})

// ---------------------------------------------------------------- regalos

export const giftBoxSize = pgTable("gift_box_size", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  maxItems: integer("max_items").notNull(),
  maxExtras: integer("max_extras").notNull().default(3),
  maxMessageLength: integer("max_message_length").notNull().default(300),
  // La caja fisica: una variante del catalogo con su precio y stock
  variantId: text("variant_id").references(() => productVariant.id, { onDelete: "set null" }),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
})

export const giftCombo = pgTable("gift_combo", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  audience: text("audience").notNull(),
  description: text("description"),
  badge: text("badge"),
  boxSizeCode: text("box_size_code").notNull(),
  finish: text("finish").notNull().default("ciruela"),
  // Handles de los productos, en orden
  items: jsonb("items").$type<string[]>().notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
})

export const recipient = pgTable(
  "recipient",
  {
    id: text("id").primaryKey(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customer.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    relationship: text("relationship"),
    ageRange: text("age_range"),
    interests: text("interests")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    usualBudget: integer("usual_budget"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("recipient_customer_idx").on(t.customerId)]
)

export const importantDate = pgTable(
  "important_date",
  {
    id: text("id").primaryKey(),
    recipientId: text("recipient_id")
      .notNull()
      .references(() => recipient.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["birthday", "anniversary", "other"] })
      .notNull()
      .default("other"),
    label: text("label").notNull(),
    month: integer("month").notNull(),
    day: integer("day").notNull(),
    year: integer("year"),
    remindDaysBefore: integer("remind_days_before").notNull().default(7),
    lastRemindedYear: integer("last_reminded_year"),
  },
  (t) => [index("important_date_month_day_idx").on(t.month, t.day)]
)

// ---------------------------------------------------------------- carrito y pedidos

/** Entrega elegida en el checkout. quote: cotizacion firmada por el servidor. */
export type CartDelivery = {
  address?: ShippingAddress
  date?: string | null
  window?: { starts_at: string; ends_at: string } | null
  instructions?: string | null
  quote?: string | null
}

export type ShippingAddress = {
  first_name: string
  last_name: string
  address_1: string
  address_2?: string | null
  city: string
  province?: string | null
  postal_code?: string | null
  phone?: string | null
  country_code: "ar"
}

export type LineMeta = {
  gift_box_id?: string
  gift_box_role?: "box" | "product" | "extra" | "card"
  gift_message?: string
  gift_box_finish?: string
}

export const cart = pgTable("cart", {
  id: text("id").primaryKey(),
  customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
  email: text("email"),
  delivery: jsonb("delivery").$type<CartDelivery>().notNull().default({}),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const cartItem = pgTable(
  "cart_item",
  {
    id: text("id").primaryKey(),
    cartId: text("cart_id")
      .notNull()
      .references(() => cart.id, { onDelete: "cascade" }),
    variantId: text("variant_id")
      .notNull()
      .references(() => productVariant.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
    metadata: jsonb("metadata").$type<LineMeta>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("cart_item_cart_idx").on(t.cartId)]
)

export const ORDER_STATUSES = ["pending_payment", "paid", "canceled", "expired", "refunded"] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const order = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    displayId: serial("display_id").notNull().unique(),
    cartId: text("cart_id"),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("pending_payment"),
    subtotal: integer("subtotal").notNull(),
    shippingTotal: integer("shipping_total").notNull(),
    total: integer("total").notNull(),
    refundedTotal: integer("refunded_total").notNull().default(0),
    shippingAddress: jsonb("shipping_address").$type<ShippingAddress>().notNull(),
    // Fecha, franja, instrucciones, punto, coordenadas y cotizacion firmada
    delivery: jsonb("delivery").$type<Record<string, unknown>>().notNull(),
    pointId: text("point_id").notNull(),
    mpPreferenceId: text("mp_preference_id"),
    mpPaymentId: text("mp_payment_id"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    // Vence si no se paga a tiempo: se libera el stock
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    thankedAt: timestamp("thanked_at", { withTimezone: true }),
    // Aviso al comprador de que el regalo llego (una sola vez)
    deliveredEmailAt: timestamp("delivered_email_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("order_customer_idx").on(t.customerId),
    index("order_status_idx").on(t.status),
    index("order_created_idx").on(t.createdAt),
    // Un carrito tiene a lo sumo un pedido vivo (esperando el pago o pagado)
    uniqueIndex("order_cart_live_unique")
      .on(t.cartId)
      .where(sql`status in ('pending_payment', 'paid')`),
  ]
)

export const orderItem = pgTable(
  "order_item",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    variantId: text("variant_id"),
    productId: text("product_id"),
    productTitle: text("product_title").notNull(),
    variantTitle: text("variant_title"),
    sku: text("sku"),
    thumbnail: text("thumbnail"),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price").notNull(),
    metadata: jsonb("metadata").$type<LineMeta>().notNull().default({}),
  },
  (t) => [index("order_item_order_idx").on(t.orderId)]
)

/** Cada pago o devolucion informado por Mercado Pago. */
export const payment = pgTable(
  "payment",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("mercadopago"),
    providerPaymentId: text("provider_payment_id").notNull(),
    status: text("status").notNull(),
    amount: integer("amount").notNull(),
    refundedAmount: integer("refunded_amount").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("payment_provider_unique").on(t.provider, t.providerPaymentId)]
)

// ---------------------------------------------------------------- entregas

export const DELIVERY_STATUSES = [
  "scheduled",
  "received",
  "preparing",
  "ready_for_pickup",
  "shipped",
  "delivered",
  "problem",
  "cancelled",
] as const

export const delivery = pgTable(
  "delivery",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    orderDisplayId: integer("order_display_id"),
    items: jsonb("items").notNull(),
    status: text("status", { enum: DELIVERY_STATUSES }).notNull().default("received"),
    previousStatus: text("previous_status", { enum: DELIVERY_STATUSES }),
    pointId: text("point_id").notNull(),
    pickupName: text("pickup_name").notNull(),
    pickupAddress: text("pickup_address"),
    scheduledDate: text("scheduled_date").notNull(),
    windowStartsAt: text("window_starts_at").notNull(),
    windowEndsAt: text("window_ends_at").notNull(),
    recipientName: text("recipient_name").notNull(),
    recipientPhone: text("recipient_phone"),
    address: jsonb("address").notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    specialInstructions: text("special_instructions"),
    distanceKm: doublePrecision("distance_km"),
    estimatedCost: integer("estimated_cost").notNull(),
    actualCost: integer("actual_cost"),
    carrierName: text("carrier_name"),
    trackingUrl: text("tracking_url"),
    problemReason: text("problem_reason"),
    guardianUserId: text("guardian_user_id"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("delivery_order_idx").on(t.orderId),
    index("delivery_status_idx").on(t.status),
    index("delivery_date_idx").on(t.scheduledDate),
    index("delivery_point_idx").on(t.pointId),
  ]
)

export const deliveryEvent = pgTable(
  "delivery_event",
  {
    id: text("id").primaryKey(),
    deliveryId: text("delivery_id")
      .notNull()
      .references(() => delivery.id, { onDelete: "cascade" }),
    fromStatus: text("from_status", { enum: DELIVERY_STATUSES }),
    toStatus: text("to_status", { enum: DELIVERY_STATUSES }).notNull(),
    note: text("note"),
    actorId: text("actor_id"),
    createdAt: createdAt(),
  },
  (t) => [index("delivery_event_delivery_idx").on(t.deliveryId)]
)

// ---------------------------------------------------------------- sistema

/** Avisos de la campana del panel (pedido nuevo, stock bajo, problemas). */
export const notification = pgTable(
  "notification",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    body: text("body"),
    // Quien la ve: todos, o solo administradores
    audience: text("audience", { enum: ["all", "admin"] })
      .notNull()
      .default("admin"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notification_created_idx").on(t.createdAt)]
)

/** Contadores con ventana de tiempo (limites de la IA y de intentos de ingreso). */
export const rateCounter = pgTable(
  "rate_counter",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })]
)

/** Ajustes sueltos del negocio, editables desde el panel. */
export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
})
