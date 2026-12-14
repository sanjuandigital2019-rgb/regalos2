import { NextRequest, NextResponse } from "next/server"

import { allProducts } from "@server/store/catalog"
import { searchOne, toSearchDoc, type SearchRequest } from "@server/store/search"

/** Buscador del catalogo (formato de Algolia para react-instantsearch). */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { requests?: SearchRequest[] } | SearchRequest[] | null
  const requests = (Array.isArray(body) ? body : body?.requests ?? []).slice(0, 10)
  const docs = (await allProducts()).map(toSearchDoc)
  return NextResponse.json({ results: requests.map((r) => searchOne(docs, r)) })
}
