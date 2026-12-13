import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createProductTagsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createStoresWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import { DELIVERY_MODULE } from "../modules/delivery"
import DeliveryModuleService from "../modules/delivery/service"
import { GIFTING_MODULE } from "../modules/gifting"
import GiftingModuleService from "../modules/gifting/service"
import { createPartnerPointWorkflow } from "../workflows/partner-points/create-partner-point"
import catalog from "./data/catalogo-muestra.json"

/**
 * Datos iniciales para Argentina: region en pesos, los tres
 * puntos aliados del ejemplo del presupuesto con su stock, tarifas de envio,
 * franjas, tamanos de caja y un catalogo de muestra. Precios ilustrativos.
 *
 * Se ejecuta una sola vez, con `medusa db:migrate`.
 */

type PointSeed = {
  key: "centro" | "norte" | "sur"
  name: string
  address: string
  latitude: number
  longitude: number
  // [dia desde, dia hasta, abre, cierra]; 0 = domingo
  hours: [number, number, string, string][]
}

const POINTS: PointSeed[] = [
  {
    key: "centro",
    name: "Punto Centro",
    address: "Av. Corrientes 1200, CABA",
    latitude: -34.6037,
    longitude: -58.3816,
    hours: [[1, 6, "09:00", "20:00"]],
  },
  {
    key: "norte",
    name: "Punto Norte",
    address: "Av. Cabildo 2000, CABA",
    latitude: -34.5627,
    longitude: -58.4563,
    hours: [[0, 6, "10:00", "21:00"]],
  },
  {
    key: "sur",
    name: "Punto Sur",
    address: "Av. Montes de Oca 800, CABA",
    latitude: -34.6448,
    longitude: -58.3796,
    hours: [[1, 5, "09:00", "18:00"]],
  },
]

type ProductSeed = {
  title: string
  handle: string
  sku: string
  price: number
  category: string
  kind: "product" | "extra" | "card" | "box"
  tags: string[]
  description: string
  stock: Record<PointSeed["key"], number>
}

// Catalogo de muestra. Los precios estan en pesos (unidad mayor), como espera
// Medusa: 4500 significa $4.500, no centavos.
const PRODUCTS = catalog as ProductSeed[]

// Las fotos de muestra son ilustraciones que sirve la tienda en /productos/<handle>.svg
// (apps/storefront/public/productos). Se reemplazan desde el admin por las fotos reales.
const sampleImageUrl = (handle: string) =>
  `${(process.env.STOREFRONT_URL ?? "http://localhost:8000").replace(/\/$/, "")}/productos/${handle}.svg`

const BOX_SIZES = [
  { code: "S", sku: "CAJA-S", name: "Chica", max_items: 2, max_extras: 2, sort_order: 1 },
  { code: "M", sku: "CAJA-M", name: "Mediana", max_items: 3, max_extras: 3, sort_order: 2 },
  { code: "L", sku: "CAJA-L", name: "Grande", max_items: 5, max_extras: 4, sort_order: 3 },
]

export default async function initial_data_seed({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const deliveryService: DeliveryModuleService = container.resolve(DELIVERY_MODULE)
  const giftingService: GiftingModuleService = container.resolve(GIFTING_MODULE)

  logger.info("Creando canal de venta, clave publica y tienda...")
  const {
    result: [salesChannel],
  } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [{ name: "Tienda web", description: "Venta online" }],
    },
  })

  const {
    result: [publishableKey],
  } = await createApiKeysWorkflow(container).run({
    input: {
      api_keys: [{ title: "Tienda web", type: "publishable", created_by: "" }],
    },
  })

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: publishableKey.id, add: [salesChannel.id] },
  })

  await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: "Regalos",
          supported_currencies: [{ currency_code: "ars", is_default: true }],
          default_sales_channel_id: salesChannel.id,
        },
      ],
    },
  })

  logger.info("Creando region Argentina...")
  await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "Argentina",
          currency_code: "ars",
          countries: ["ar"],
          // Con credenciales de Mercado Pago se cobra con Mercado Pago; sin ellas, pago de prueba
          payment_providers: [
            process.env.MERCADOPAGO_ACCESS_TOKEN ? "pp_mercadopago_mercadopago" : "pp_system_default",
          ],
        },
      ],
    },
  })

  logger.info("Creando tarifas, franjas y feriados de envio...")
  const rate = await deliveryService.createDeliveryRates({
    name: "Tarifa CABA",
    currency_code: "ars",
    base_amount: 1500,
    per_km_amount: 400,
    split_surcharge_amount: 1000,
    max_distance_km: 25,
  })
  await deliveryService.createRateSurcharges([
    { label: "Domingo", weekday: 0, factor: 1.3, rate_id: rate.id },
    { label: "Noche", starts_at: "20:00", factor: 1.2, rate_id: rate.id },
    { label: "Feriado", holidays_only: true, factor: 1.4, rate_id: rate.id },
  ])
  await deliveryService.createDeliveryWindows([
    { label: "Mañana (10 a 13 h)", starts_at: "10:00", ends_at: "13:00", sort_order: 1 },
    { label: "Tarde (14 a 17 h)", starts_at: "14:00", ends_at: "17:00", sort_order: 2 },
    { label: "Noche (18 a 21 h)", starts_at: "18:00", ends_at: "21:00", sort_order: 3 },
  ])
  // Puede que otro script ya haya cargado alguna (por ejemplo, los feriados 2027)
  const holidays = [
    { date: "2026-12-08", label: "Inmaculada Concepción de María" },
    { date: "2026-12-25", label: "Navidad" },
    { date: "2027-01-01", label: "Año Nuevo" },
  ]
  const loadedHolidays = new Set(
    (await deliveryService.listHolidays({ date: holidays.map((h) => h.date) }, { select: ["date"] })).map((h) => h.date)
  )
  const newHolidays = holidays.filter((h) => !loadedHolidays.has(h.date))
  if (newHolidays.length) {
    await deliveryService.createHolidays(newHolidays)
  }

  // En produccion se arranca sin datos de muestra (SEED_SAMPLE_DATA=false): los
  // puntos, productos y cajas reales se cargan desde el admin.
  if (process.env.SEED_SAMPLE_DATA === "false") {
    logger.info(
      `Datos iniciales listos, sin datos de muestra. Clave publica de la tienda: ${publishableKey.token}`
    )
    return
  }

  logger.info("Creando puntos aliados...")
  // Mismo flujo que el alta desde el admin: stock location, horarios, zona y
  // opcion de envio propias (asi Medusa reserva stock en el punto que despacha)
  // y canal de venta.
  const locationByKey = {} as Record<PointSeed["key"], { id: string }>
  for (const point of POINTS) {
    const { result } = await createPartnerPointWorkflow(container).run({
      input: {
        name: point.name,
        address: { address_1: point.address, city: "Ciudad Autónoma de Buenos Aires" },
        latitude: point.latitude,
        longitude: point.longitude,
        prep_capacity_per_window: 10,
        prep_time_minutes: 30,
        opening_hours: point.hours.flatMap(([from, to, opens_at, closes_at]) =>
          Array.from({ length: to - from + 1 }, (_, i) => ({ weekday: from + i, opens_at, closes_at }))
        ),
      },
    })
    locationByKey[point.key] = result.stock_location
  }

  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const shippingProfile = shippingProfiles[0]

  logger.info("Creando catalogo de muestra...")
  const categoryNames = [...new Set(PRODUCTS.map((p) => p.category))]
  const { result: categories } = await createProductCategoriesWorkflow(container).run({
    input: {
      product_categories: categoryNames.map((name) => ({ name, is_active: true })),
    },
  })
  const tagValues = [...new Set(PRODUCTS.flatMap((p) => p.tags))]
  const { result: tags } = await createProductTagsWorkflow(container).run({
    input: { product_tags: tagValues.map((value) => ({ value })) },
  })

  await createProductsWorkflow(container).run({
    input: {
      products: PRODUCTS.map((p) => ({
        title: p.title,
        handle: p.handle,
        description: p.description,
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: shippingProfile.id,
        category_ids: [categories.find((c) => c.name === p.category)!.id],
        tag_ids: tags.filter((t) => p.tags.includes(t.value)).map((t) => t.id),
        metadata: { gift_kind: p.kind },
        thumbnail: sampleImageUrl(p.handle),
        images: [{ url: sampleImageUrl(p.handle) }],
        options: [{ title: "Presentación", values: ["Única"] }],
        variants: [
          {
            title: p.title,
            sku: p.sku,
            options: { "Presentación": "Única" },
            prices: [{ currency_code: "ars", amount: p.price }],
          },
        ],
        sales_channels: [{ id: salesChannel.id }],
      })),
    },
  })

  logger.info("Cargando stock por punto aliado...")
  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "sku"],
  })
  const inventoryBySku = new Map(inventoryItems.map((i) => [i.sku, i.id]))
  await createInventoryLevelsWorkflow(container).run({
    input: {
      inventory_levels: PRODUCTS.flatMap((p) =>
        POINTS.map((point) => ({
          inventory_item_id: inventoryBySku.get(p.sku)!,
          location_id: locationByKey[point.key].id,
          stocked_quantity: p.stock[point.key],
        }))
      ),
    },
  })

  logger.info("Creando tamanos de caja...")
  const { data: boxVariants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku"],
    filters: { sku: BOX_SIZES.map((b) => b.sku) },
  })
  for (const size of BOX_SIZES) {
    const box = await giftingService.createGiftBoxSizes({
      code: size.code,
      name: size.name,
      max_items: size.max_items,
      max_extras: size.max_extras,
      sort_order: size.sort_order,
    })
    await link.create({
      [GIFTING_MODULE]: { gift_box_size_id: box.id },
      [Modules.PRODUCT]: {
        product_variant_id: boxVariants.find((v) => v.sku === size.sku)!.id,
      },
    })
  }

  logger.info(`Datos iniciales listos. Clave publica de la tienda: ${publishableKey.token}`)
}
