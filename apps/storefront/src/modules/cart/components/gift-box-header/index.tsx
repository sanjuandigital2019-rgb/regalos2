"use client"

import { removeGiftBox } from "@lib/data/gift-box"
import { Table, Text } from "@modules/common/components/ui"
import { useState } from "react"

type Props = {
  title: string
  contents: number
  lineIds: string[]
}

/** Encabezado de una caja en el carrito, con la opcion de quitarla entera. */
const GiftBoxHeader = ({ title, contents, lineIds }: Props) => {
  const [removing, setRemoving] = useState(false)

  return (
    <Table.Row className="w-full bg-ui-bg-subtle" data-testid="gift-box-header">
      <Table.Cell className="!pl-4 p-3" colSpan={5 as never}>
        <div className="flex items-center justify-between gap-x-4">
          <div>
            <Text className="txt-medium-plus text-ui-fg-base">{title}</Text>
            <Text className="txt-compact-small text-ui-fg-subtle">
              {contents} {contents === 1 ? "producto" : "productos"} adentro
            </Text>
          </div>
          <button
            type="button"
            className="txt-compact-small text-ui-fg-interactive hover:text-ui-fg-interactive-hover disabled:opacity-50"
            disabled={removing}
            onClick={() => {
              setRemoving(true)
              removeGiftBox(lineIds).finally(() => setRemoving(false))
            }}
            data-testid="gift-box-remove"
          >
            {removing ? "Quitando…" : "Quitar caja"}
          </button>
        </div>
      </Table.Cell>
    </Table.Row>
  )
}

export default GiftBoxHeader
