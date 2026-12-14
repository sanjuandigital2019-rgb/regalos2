import { groupCartItems } from "@lib/util/cart-groups"
import repeat from "@lib/util/repeat"
import { Fragment } from "react"
import { HttpTypes } from "@lib/store-types"
import { Heading, Table } from "@modules/common/components/ui"

import GiftBoxHeader from "@modules/cart/components/gift-box-header"
import Item from "@modules/cart/components/item"
import SkeletonLineItem from "@modules/skeletons/components/skeleton-line-item"

type ItemsTemplateProps = {
  cart?: HttpTypes.StoreCart
}

const ItemsTemplate = ({ cart }: ItemsTemplateProps) => {
  const items = cart?.items
  return (
    <div>
      <div className="pb-3 flex items-center">
        <Heading className="text-[2rem] leading-[2.75rem]">Carrito</Heading>
      </div>
      <Table>
        <Table.Header className="border-t-0">
          <Table.Row className="text-ui-fg-subtle txt-medium-plus">
            <Table.HeaderCell className="!pl-0">Producto</Table.HeaderCell>
            <Table.HeaderCell></Table.HeaderCell>
            <Table.HeaderCell>Cantidad</Table.HeaderCell>
            <Table.HeaderCell className="hidden small:table-cell">
              Precio
            </Table.HeaderCell>
            <Table.HeaderCell className="!pr-0 text-right">
              Total
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {items
            ? groupCartItems(items).map((entry) =>
                entry.kind === "box" ? (
                  <Fragment key={entry.id}>
                    <GiftBoxHeader
                      title={entry.title}
                      contents={entry.contents}
                      lineIds={entry.items.map((i) => i.id)}
                    />
                    {entry.items.map((item) => (
                      <Item key={item.id} item={item} currencyCode={cart?.currency_code ?? "ars"} inBox />
                    ))}
                  </Fragment>
                ) : (
                  <Item
                    key={entry.item.id}
                    item={entry.item}
                    currencyCode={cart?.currency_code ?? "ars"}
                  />
                )
              )
            : repeat(5).map((i) => {
                return <SkeletonLineItem key={i} />
              })}
        </Table.Body>
      </Table>
    </div>
  )
}

export default ItemsTemplate
