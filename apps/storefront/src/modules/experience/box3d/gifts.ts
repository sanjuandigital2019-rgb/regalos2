import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"

import type { Gift } from "../catalog"

/**
 * Cada regalo dibujado en 3D con formas simples y materiales cuidados. El origen de cada grupo
 * queda en el centro de la base, así se apoya derecho en la caja.
 */

type MatOpts = { rough?: number; metal?: number; clear?: number; sheen?: number; opacity?: number; emissive?: string }

export function mat(color: string, o: MatOpts = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: o.rough ?? 0.55,
    metalness: o.metal ?? 0,
    clearcoat: o.clear ?? 0,
    clearcoatRoughness: 0.25,
    sheen: o.sheen ?? 0,
    sheenColor: new THREE.Color("#ffffff"),
    sheenRoughness: 0.5,
  })
  if (o.opacity !== undefined) {
    m.transparent = true
    m.opacity = o.opacity
    m.depthWrite = false
  }
  if (o.emissive) {
    m.emissive = new THREE.Color(o.emissive)
    m.emissiveIntensity = 1.4
  }
  return m
}

const GOLD = () => mat("#e4b43a", { rough: 0.28, metal: 0.85 })
const SILVER = () => mat("#c9ccd1", { rough: 0.22, metal: 0.9 })

function add(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, m)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}

function bottle(gift: Gift) {
  const g = new THREE.Group()
  const pts = [
    [0, 0], [0.12, 0], [0.135, 0.02], [0.135, 0.5], [0.12, 0.58], [0.07, 0.64], [0.048, 0.68], [0.048, 0.84], [0, 0.84],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  add(g, new THREE.LatheGeometry(pts, 48), mat(gift.color, { rough: 0.08, clear: 1 }))
  add(g, new THREE.CylinderGeometry(0.138, 0.138, 0.2, 48, 1, true), mat(gift.detail, { rough: 0.7 }), 0, 0.3, 0)
  add(g, new THREE.CylinderGeometry(0.139, 0.139, 0.02, 48, 1, true), mat("#4e023f"), 0, 0.39, 0)
  add(g, new THREE.CylinderGeometry(0.052, 0.052, 0.13, 32), GOLD(), 0, 0.79, 0)
  return g
}

function mug(gift: Gift) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(0.17, 0.155, 0.3, 48), mat(gift.color, { rough: 0.25, clear: 0.8 }), 0, 0.15, 0)
  add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.005, 48), mat("#3b1d12", { rough: 0.2 }), 0, 0.28, 0)
  add(g, new THREE.CylinderGeometry(0.172, 0.172, 0.05, 48, 1, true), mat(gift.detail), 0, 0.2, 0)
  const h = add(g, new THREE.TorusGeometry(0.075, 0.024, 16, 32), mat(gift.color, { rough: 0.25, clear: 0.8 }), 0.18, 0.16, 0)
  h.rotation.z = Math.PI / 2
  return g
}

function candle(gift: Gift) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.34, 48), mat("#ffffff", { rough: 0.05, opacity: 0.28, clear: 1 }), 0, 0.17, 0)
  add(g, new THREE.CylinderGeometry(0.155, 0.155, 0.26, 48), mat(gift.color, { rough: 0.8, sheen: 0.6 }), 0, 0.135, 0)
  add(g, new THREE.CylinderGeometry(0.172, 0.172, 0.1, 48, 1, true), mat(gift.detail), 0, 0.16, 0)
  add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), mat("#2b2b2b"), 0, 0.29, 0)
  const flame = add(g, new THREE.SphereGeometry(0.028, 16, 16), mat("#ffd36b", { emissive: "#ffb21a" }), 0, 0.335, 0)
  flame.scale.set(1, 1.8, 1)
  flame.castShadow = false
  return g
}

function bar(gift: Gift) {
  const g = new THREE.Group()
  for (let i = 0; i < 2; i++) {
    const y = 0.04 + i * 0.075
    const b = add(g, new RoundedBoxGeometry(0.46, 0.07, 0.26, 3, 0.015), mat(gift.color, { rough: 0.4 }), 0, y, 0)
    b.rotation.y = i * 0.18
    const band = add(g, new THREE.BoxGeometry(0.16, 0.074, 0.264), mat(gift.detail, { rough: 0.3, metal: 0.6 }), 0, y, 0)
    band.rotation.y = i * 0.18
  }
  return g
}

function plant(gift: Gift) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(0.16, 0.12, 0.22, 40), mat(gift.color, { rough: 0.85 }), 0, 0.11, 0)
  add(g, new THREE.TorusGeometry(0.16, 0.02, 12, 40), mat(gift.color, { rough: 0.85 }), 0, 0.22, 0).rotation.x = Math.PI / 2
  add(g, new THREE.CylinderGeometry(0.145, 0.145, 0.01, 32), mat("#3d2a1c", { rough: 1 }), 0, 0.215, 0)
  const greens = [gift.detail, "#7fae6e", "#4c7b49"]
  for (let ring = 0; ring < 3; ring++) {
    const n = 7 - ring * 2
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.4
      const leaf = add(g, new THREE.SphereGeometry(0.055 - ring * 0.008, 16, 12), mat(greens[ring], { rough: 0.5, clear: 0.4 }))
      leaf.scale.set(0.55, 1.6, 0.4)
      const r = 0.09 - ring * 0.035
      leaf.position.set(Math.cos(a) * r, 0.27 + ring * 0.04, Math.sin(a) * r)
      leaf.rotation.set(Math.sin(a) * (0.9 - ring * 0.25), 0, -Math.cos(a) * (0.9 - ring * 0.25))
    }
  }
  return g
}

function stack(gift: Gift) {
  const g = new THREE.Group()
  for (const x of [-0.12, 0.12]) {
    for (let i = 0; i < 3; i++) {
      const y = 0.035 + i * 0.07
      add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 32), mat(gift.color, { rough: 0.6 }), x, y, 0)
      add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.02, 32), mat(gift.detail, { rough: 0.9 }), x, y + 0.032, 0)
    }
    add(g, new THREE.CylinderGeometry(0.112, 0.112, 0.06, 32, 1, true), mat("#e4b43a", { rough: 0.3, metal: 0.7 }), x, 0.11, 0)
  }
  return g
}

function bear(gift: Gift) {
  const g = new THREE.Group()
  const fur = mat(gift.color, { rough: 0.95, sheen: 1 })
  const light = mat("#ecd2b0", { rough: 0.95, sheen: 1 })
  add(g, new THREE.SphereGeometry(0.15, 32, 24), fur, 0, 0.15, 0).scale.set(1, 1.05, 0.9)
  add(g, new THREE.SphereGeometry(0.09, 24, 16), light, 0, 0.15, 0.07).scale.set(1, 1.1, 0.6)
  add(g, new THREE.SphereGeometry(0.12, 32, 24), fur, 0, 0.37, 0)
  add(g, new THREE.SphereGeometry(0.05, 16, 12), light, 0, 0.35, 0.1)
  for (const s of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.045, 16, 12), fur, s * 0.09, 0.47, 0)
    add(g, new THREE.SphereGeometry(0.014, 12, 8), mat("#1a0b14", { rough: 0.2, clear: 1 }), s * 0.045, 0.4, 0.105)
    add(g, new THREE.SphereGeometry(0.055, 16, 12), fur, s * 0.15, 0.2, 0.04)
    add(g, new THREE.SphereGeometry(0.06, 16, 12), fur, s * 0.08, 0.04, 0.07)
    add(g, new THREE.SphereGeometry(0.035, 16, 12), mat(gift.detail, { rough: 0.4, sheen: 1 }), s * 0.04, 0.27, 0.1).scale.set(1, 0.7, 0.6)
  }
  add(g, new THREE.SphereGeometry(0.016, 12, 8), mat("#1a0b14", { rough: 0.2 }), 0, 0.37, 0.15)
  add(g, new THREE.SphereGeometry(0.02, 12, 8), mat("#fec203", { rough: 0.3, metal: 0.5 }), 0, 0.27, 0.11)
  return g
}

function parcel(gift: Gift) {
  const g = new THREE.Group()
  add(g, new RoundedBoxGeometry(0.44, 0.16, 0.32, 3, 0.03), mat(gift.color, { rough: gift.handle === "billetera-cuero" ? 0.75 : 0.4, sheen: 0.3 }), 0, 0.08, 0)
  add(g, new THREE.BoxGeometry(0.446, 0.03, 0.326), mat(gift.detail, { rough: 0.35, metal: gift.handle === "billetera-cuero" ? 0.8 : 0 }), 0, 0.12, 0)
  if (gift.handle === "set-arte") {
    const colors = ["#4f8fc0", "#5f8f5a", "#4e023f", "#ff7aa2", "#f08a24"]
    colors.forEach((c, i) => {
      const cr = add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.2, 12), mat(c, { rough: 0.5 }), -0.14 + i * 0.07, 0.2, 0.05)
      cr.rotation.z = (i - 2) * 0.06
      add(g, new THREE.ConeGeometry(0.018, 0.04, 12), mat(c, { rough: 0.5 }), -0.14 + i * 0.07 - (i - 2) * 0.006, 0.32, 0.05)
    })
  }
  return g
}

function tin(gift: Gift) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.32, 48), mat(gift.color, { rough: 0.3, metal: 0.4, clear: 0.6 }), 0, 0.16, 0)
  add(g, new THREE.CylinderGeometry(0.136, 0.136, 0.06, 48), mat(gift.detail, { rough: 0.25, metal: 0.8 }), 0, 0.33, 0)
  add(g, new THREE.CylinderGeometry(0.132, 0.132, 0.12, 48, 1, true), mat("#fbf7f1", { rough: 0.7 }), 0, 0.16, 0)
  return g
}

function mate(gift: Gift) {
  const g = new THREE.Group()
  add(g, new THREE.SphereGeometry(0.14, 40, 32), mat(gift.color, { rough: 0.6, clear: 0.5 }), 0, 0.14, 0).scale.set(1, 1.1, 1)
  add(g, new THREE.TorusGeometry(0.095, 0.016, 12, 40), SILVER(), 0, 0.28, 0).rotation.x = Math.PI / 2
  add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.01, 32), mat("#5f7f3a", { rough: 1 }), 0, 0.275, 0)
  const b = add(g, new THREE.CylinderGeometry(0.011, 0.011, 0.36, 12), SILVER(), 0.04, 0.38, 0)
  b.rotation.z = -0.25
  return g
}

function book(gift: Gift) {
  const g = new THREE.Group()
  add(g, new THREE.BoxGeometry(0.34, 0.44, 0.07), mat("#f5e6d2", { rough: 0.9 }), 0.006, 0.22, 0)
  add(g, new RoundedBoxGeometry(0.35, 0.45, 0.02, 2, 0.006), mat(gift.color, { rough: 0.6, sheen: 0.5 }), 0, 0.225, 0.04)
  add(g, new RoundedBoxGeometry(0.35, 0.45, 0.02, 2, 0.006), mat(gift.color, { rough: 0.6, sheen: 0.5 }), 0, 0.225, -0.04)
  add(g, new THREE.BoxGeometry(0.03, 0.45, 0.1), mat(gift.color, { rough: 0.6 }), -0.17, 0.225, 0)
  add(g, new THREE.BoxGeometry(0.2, 0.012, 0.005), GOLD(), 0.02, 0.32, 0.052)
  add(g, new THREE.BoxGeometry(0.2, 0.012, 0.005), GOLD(), 0.02, 0.13, 0.052)
  return g
}

function board(gift: Gift) {
  const g = new THREE.Group()
  add(g, new RoundedBoxGeometry(0.5, 0.05, 0.36, 3, 0.02), mat(gift.color, { rough: 0.7 }), 0, 0.025, 0)
  if (gift.handle === "rompecabezas") {
    const cs = ["#4f8fc0", "#fec203", "#e2553f", "#5f8f5a"]
    cs.forEach((c, i) => {
      const x = (i % 2 ? 0.1 : -0.1) * 1.05
      const z = (i < 2 ? -0.075 : 0.075) * 1.05
      add(g, new RoundedBoxGeometry(0.19, 0.04, 0.14, 2, 0.012), mat(c, { rough: 0.4, clear: 0.5 }), x, 0.07, z)
    })
  } else {
    const cheese = mat(gift.detail, { rough: 0.6 })
    const w = add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.09, 3, 1, false, 0, Math.PI / 2.2), cheese, -0.12, 0.095, 0)
    w.rotation.y = 0.4
    for (let i = 0; i < 5; i++) {
      const s = add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.018, 24), mat("#b8475a", { rough: 0.5 }), 0.06 + (i % 3) * 0.06, 0.06 + (i > 2 ? 0.02 : 0), -0.06 + Math.floor(i / 3) * 0.1)
      s.rotation.x = 0.15
    }
    for (let i = 0; i < 5; i++) {
      add(g, new THREE.SphereGeometry(0.024, 12, 10), mat("#4e7a3a", { rough: 0.2, clear: 1 }), -0.16 + (i % 3) * 0.035, 0.075, 0.1 + Math.floor(i / 3) * 0.03)
    }
  }
  return g
}

function soaps() {
  const g = new THREE.Group()
  const colors = ["#c7b6e6", "#e9c7d6", "#f5e6d2"]
  colors.forEach((c, i) => {
    const s = add(g, new RoundedBoxGeometry(0.34 - i * 0.03, 0.08, 0.22 - i * 0.015, 4, 0.03), mat(c, { rough: 0.5, sheen: 0.8 }), 0, 0.04 + i * 0.082, 0)
    s.rotation.y = (i - 1) * 0.12
  })
  return g
}

function jar(gift: Gift) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.3, 48), mat("#ffffff", { rough: 0.05, opacity: 0.3, clear: 1 }), 0, 0.15, 0)
  add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.24, 48), mat(gift.color, { rough: 0.9, sheen: 0.4 }), 0, 0.125, 0)
  add(g, new THREE.CylinderGeometry(0.155, 0.155, 0.06, 48), mat("#4e023f", { rough: 0.4 }), 0, 0.32, 0)
  add(g, new THREE.CylinderGeometry(0.152, 0.152, 0.08, 48, 1, true), mat(gift.detail, { rough: 0.7 }), 0, 0.15, 0)
  return g
}

function bag(gift: Gift) {
  const g = new THREE.Group()
  add(g, new RoundedBoxGeometry(0.3, 0.36, 0.16, 3, 0.03), mat(gift.color, { rough: 0.75 }), 0, 0.18, 0)
  add(g, new RoundedBoxGeometry(0.31, 0.06, 0.06, 2, 0.02), mat(gift.color, { rough: 0.75 }), 0, 0.39, 0)
  add(g, new THREE.BoxGeometry(0.2, 0.15, 0.005), mat(gift.detail, { rough: 0.4 }), 0, 0.19, 0.081)
  add(g, new THREE.BoxGeometry(0.31, 0.012, 0.02), GOLD(), 0, 0.37, 0)
  return g
}

const BUILDERS: Record<Gift["shape"], (gift: Gift) => THREE.Group> = {
  bottle, mug, candle, bar, plant, stack, bear, parcel, tin, mate, book, board, soaps, jar, bag,
}

/** Arma el regalo y lo escala para que entre en el lugar de la caja */
export function buildGift(gift: Gift, maxFoot: number, maxHeight: number) {
  const inner = BUILDERS[gift.shape](gift)
  const box = new THREE.Box3().setFromObject(inner)
  const size = new THREE.Vector3()
  box.getSize(size)
  const scale = Math.min(maxFoot / Math.max(size.x, size.z), maxHeight / size.y, 2.4)
  inner.scale.setScalar(scale)
  const g = new THREE.Group()
  g.add(inner)
  g.userData.height = size.y * scale
  g.userData.depth = size.z * scale
  g.userData.handle = gift.handle
  return g
}
