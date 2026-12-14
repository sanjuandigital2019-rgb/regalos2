"use client"

import FastDelivery from "@modules/common/icons/fast-delivery"
import { HttpTypes } from "@lib/store-types"

import { describeGiftTag, GiftVocabulary } from "@lib/util/gift-tags"
import Accordion from "./accordion"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
  vocabulary: GiftVocabulary
}

const ProductTabs = ({ product, vocabulary }: ProductTabsProps) => {
  const tabs = [
    {
      label: "Ideal para",
      component: <GiftInfoTab product={product} vocabulary={vocabulary} />,
    },
    {
      label: "Envío",
      component: <ShippingInfoTab />,
    },
  ]

  return (
    <div className="w-full">
      <Accordion type="multiple" defaultValue={["Ideal para"]}>
        {tabs.map((tab, i) => (
          <Accordion.Item
            key={i}
            title={tab.label}
            headingSize="medium"
            value={tab.label}
          >
            {tab.component}
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  )
}

/** Ocasiones, personas, gustos y edades para las que se pensó el producto. */
const GiftInfoTab = ({ product, vocabulary }: ProductTabsProps) => {
  const described = (product.tags ?? [])
    .map((tag) => describeGiftTag(vocabulary, tag.value))
    .filter((d): d is NonNullable<typeof d> => d !== null)

  const groups = vocabulary.groups
    .map((group) => ({
      label: group.label,
      options: described.filter((d) => d.group.key === group.key).map((d) => d.option.label),
    }))
    .filter((g) => g.options.length)

  return (
    <div className="text-small-regular py-8">
      {groups.length ? (
        <div className="flex flex-col gap-y-4" data-testid="gift-info">
          {groups.map((group) => (
            <div key={group.label}>
              <span className="font-semibold">{group.label}</span>
              <p>{group.options.join(", ")}</p>
            </div>
          ))}
        </div>
      ) : (
        <p>Un regalo que funciona para cualquier ocasión.</p>
      )}
      {(product.weight || (product.length && product.width && product.height)) && (
        <div className="grid grid-cols-2 gap-x-8 mt-6">
          {product.weight && (
            <div>
              <span className="font-semibold">Peso</span>
              <p>{product.weight} g</p>
            </div>
          )}
          {product.length && product.width && product.height && (
            <div>
              <span className="font-semibold">Medidas</span>
              <p>{`${product.length} × ${product.width} × ${product.height} cm`}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const ShippingInfoTab = () => {
  return (
    <div className="text-small-regular py-8">
      <div className="flex items-start gap-x-2">
        <FastDelivery />
        <div>
          <span className="font-semibold">Entrega en la franja que elijas</span>
          <p className="max-w-sm">
            Lo preparamos en el punto aliado más cercano a la dirección de entrega. El costo del envío
            depende de la distancia, el día y el horario, y lo ves antes de pagar.
          </p>
        </div>
      </div>
    </div>
  )
}

export default ProductTabs
