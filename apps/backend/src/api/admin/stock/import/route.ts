import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { parseStockCsv } from "../../../../modules/partner/stock"
import { importStockWorkflow } from "../../../../workflows/stock/import-stock"
import { AdminImportStockType } from "../validators"

/**
 * POST /admin/stock/import: carga stock desde una planilla (texto CSV).
 * Columnas: sku; punto; cantidad; modo (fijar o sumar). Todo o nada.
 */
export async function POST(req: AuthenticatedMedusaRequest<AdminImportStockType>, res: MedusaResponse) {
  const { rows, errors } = parseStockCsv(req.validatedBody.csv)
  if (errors.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      errors.map((e) => `Línea ${e.line}: ${e.message}`).join(" ")
    )
  }

  const { result } = await importStockWorkflow(req.scope).run({
    input: { rows, actor_id: req.auth_context.actor_id },
  })
  res.json({ rows: rows.length, movements: result })
}
