import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"

import { boxByCode, BoxCode, finishById, FinishId, giftByHandle, ribbonById, RibbonId } from "../catalog"
import { buildGift, mat } from "./gifts"
import { loadPhotos } from "./product-photo"

/**
 * El escenario 3D de la caja de regalo: la caja con su tapa, el papel de relleno, la mano que
 * acomoda cada regalo, la cinta y el moño. Todo se maneja desde acá con promesas, para poder
 * contar la animación paso a paso desde React (abrir, acomodar, cerrar, atar).
 */

export type StageConfig = { box: BoxCode; finish: FinishId; ribbon: RibbonId; filling: string }
export type StageEvents = {
  onSlotClick?: (slot: number) => void
  onSound?: (name: "open" | "place" | "close" | "bow" | "sparkle") => void
}

const WALL = 0.05
const LID_H = 0.22
const LID_GAP = 0.018

type Tween = { start: number; dur: number; ease: (k: number) => number; update: (k: number) => void; resolve: () => void }

export const ease = {
  inOut: (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: (k: number) => 1 - Math.pow(1 - k, 3),
  in: (k: number) => k * k * k,
  back: (k: number) => {
    const c1 = 1.70158
    const c3 = c1 + 1
    return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2)
  },
  elastic: (k: number) => {
    if (k === 0 || k === 1) return k
    return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1
  },
  linear: (k: number) => k,
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k

function dotTexture() {
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const g = c.getContext("2d")!
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, "rgba(255,255,255,1)")
  grd.addColorStop(0.25, "rgba(255,240,190,0.9)")
  grd.addColorStop(1, "rgba(255,200,60,0)")
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Papel de la tapa con el logo estampado en dorado */
function lidTexture(finish: ReturnType<typeof finishById>, w: number, d: number, logoAt: { u: number; v: number }) {
  const W = 1024
  const H = Math.round((W * d) / w)
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const g = c.getContext("2d")!
  g.fillStyle = finish.color
  g.fillRect(0, 0, W, H)
  // Fibra del papel
  const img = g.getImageData(0, 0, W, H)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 10
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  g.putImageData(img, 0, 0)
  // Filete fino alrededor
  g.strokeStyle = finish.foil
  g.globalAlpha = 0.55
  g.lineWidth = 4
  g.strokeRect(26, 26, W - 52, H - 52)
  g.globalAlpha = 1
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8

  const icon = new Image()
  icon.onload = () => {
    const s = Math.min(W, H) * 0.3
    const cx = logoAt.u * W
    const cy = logoAt.v * H
    g.drawImage(icon, cx - s / 2, cy - s / 2 - s * 0.12, s, s)
    g.fillStyle = finish.foil
    g.font = `700 ${Math.round(s * 0.24)}px Outfit, "Instrument Sans", sans-serif`
    g.textAlign = "center"
    g.fillText("RegalarIA", cx, cy + s * 0.58)
    tex.needsUpdate = true
  }
  icon.src = finish.id === "marfil" ? "/brand/regalaria-icono-ciruela.svg" : "/brand/regalaria-icono-marfil.svg"
  return tex
}

export class GiftStage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  private host: HTMLElement
  private world = new THREE.Group()
  private base = new THREE.Group()
  private lid = new THREE.Group()
  private ribbonBands: THREE.Object3D[] = []
  private bow = new THREE.Group()
  private tissue = new THREE.Group()
  private slotMarkers: THREE.Mesh[] = []
  private hand = new THREE.Group()
  private palm: THREE.Mesh | null = null
  private arm = new THREE.Group()
  private fingerRoot = new THREE.Group()
  private thumbRoot = new THREE.Group()
  private fingerJoints: { joint: THREE.Object3D; i: number }[] = []
  private thumbJoints: { joint: THREE.Object3D; i: number }[] = []
  private held: THREE.Object3D | null = null
  private table: THREE.Group[] = []
  private envelope: THREE.Mesh | null = null
  private sparkles: THREE.Points | null = null
  private dust: THREE.Points | null = null
  private pedestal: THREE.Mesh | null = null
  private placed: THREE.Group[] = []
  private tweens: Tween[] = []
  private raf = 0
  private clock = new THREE.Clock()
  private dims = { w: 2, h: 0.8, d: 1.4 }
  private cfg: StageConfig
  private events: StageEvents
  private view = { elev: 0.42, yaw: 0, targetYaw: 0, dist: 1, zoom: 1, focusZ: 0 }
  private drag: { x: number; y: number; yaw: number; moved: boolean } | null = null
  private visible = true
  private observer: IntersectionObserver
  private resizeObs: ResizeObserver
  private lidOpen = false
  private speed: number
  private dotTex = dotTexture()
  disposed = false

  constructor(host: HTMLElement, cfg: StageConfig, events: StageEvents = {}) {
    this.host = host
    this.cfg = cfg
    this.events = events
    this.speed = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.35 : 1

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.95
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.domElement.style.touchAction = "pan-y"
    this.renderer.domElement.style.display = "block"
    host.appendChild(this.renderer.domElement)

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.65
    pmrem.dispose()

    this.scene.add(new THREE.HemisphereLight("#fff4e2", "#4e023f", 0.55))
    const key = new THREE.DirectionalLight("#fff1d6", 2.4)
    key.position.set(3.2, 6, 4.2)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -4
    key.shadow.camera.right = 4
    key.shadow.camera.top = 4
    key.shadow.camera.bottom = -4
    key.shadow.radius = 5
    key.shadow.bias = -0.0004
    this.scene.add(key)
    const rim = new THREE.DirectionalLight("#fec203", 1.3)
    rim.position.set(-4, 3, -3.5)
    this.scene.add(rim)
    const fill = new THREE.PointLight("#ffd9f0", 6, 12)
    fill.position.set(-2.5, 2, 3)
    this.scene.add(fill)

    this.scene.add(this.world)
    this.buildPedestal()
    this.buildHand()
    this.buildDust()
    this.buildBox()

    this.bindPointer()
    this.resizeObs = new ResizeObserver(() => this.resize())
    this.resizeObs.observe(host)
    this.observer = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting
    })
    this.observer.observe(host)
    this.resize()
    this.loop()
  }

  // ---------- Construcción ----------

  private buildPedestal() {
    const geo = new THREE.CylinderGeometry(2.4, 2.5, 0.16, 96)
    const m = mat("#f7eddf", { rough: 0.35, clear: 0.6, sheen: 0.3 })
    this.pedestal = new THREE.Mesh(geo, m)
    this.pedestal.position.y = -0.08
    this.pedestal.receiveShadow = true
    this.world.add(this.pedestal)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.018, 12, 160), mat("#e4b43a", { rough: 0.25, metal: 0.9 }))
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.0
    this.world.add(ring)
  }

  private buildDust() {
    const n = 70
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 7
      pos[i * 3 + 1] = Math.random() * 4
      pos[i * 3 + 2] = (Math.random() - 0.5) * 5
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    const m = new THREE.PointsMaterial({ size: 0.07, map: this.dotTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    this.dust = new THREE.Points(geo, m)
    this.scene.add(this.dust)
  }

  /**
   * Mano realista que agarra desde arriba: los dedos de un lado, el pulgar del otro y la palma
   * que los une. Se abre y se cierra, y se adapta al ancho de lo que toma (ver setGrip).
   * El origen de la mano es el punto de agarre, entre las yemas.
   */
  private buildHand() {
    const skin = mat("#e7b08a", { rough: 0.48, sheen: 0.55, clear: 0.08 })
    skin.sheenColor = new THREE.Color("#ffd9c4")
    const skinDark = mat("#d99b76", { rough: 0.5, sheen: 0.4 })
    const nail = mat("#f6d7cf", { rough: 0.18, clear: 1 })
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      parent.add(mesh)
      return mesh
    }
    this.palm = add(this.hand, new RoundedBoxGeometry(0.29, 0.11, 0.2, 6, 0.05), skin, 0, 0.29, 0)

    const FINGERS: [number, number[], number][] = [
      [-0.108, [0.085, 0.06, 0.05], 0.027],
      [-0.036, [0.1, 0.07, 0.056], 0.031],
      [0.036, [0.108, 0.074, 0.058], 0.032],
      [0.104, [0.098, 0.068, 0.054], 0.031],
    ]
    this.fingerRoot.position.y = 0.27
    this.hand.add(this.fingerRoot)
    this.fingerJoints = []
    for (const [x, lens, r] of FINGERS) {
      add(this.fingerRoot, new THREE.SphereGeometry(r * 1.12, 16, 12), skinDark, x, 0, 0)
      let joint: THREE.Object3D = new THREE.Group()
      joint.position.x = x
      this.fingerRoot.add(joint)
      lens.forEach((len, i) => {
        const rr = r * (1 - i * 0.1)
        this.fingerJoints.push({ joint, i })
        add(joint, new THREE.CapsuleGeometry(rr, len, 6, 14), skin, 0, -len / 2, 0)
        if (i === lens.length - 1) {
          add(joint, new THREE.SphereGeometry(rr * 0.85, 14, 10), nail, 0, -len * 0.72, -rr * 0.55).scale.set(0.95, 1.25, 0.35)
        }
        const next = new THREE.Group()
        next.position.y = -len - rr * 0.25
        joint.add(next)
        joint = next
      })
    }
    this.thumbRoot.position.set(0.07, 0.25, 0)
    this.hand.add(this.thumbRoot)
    this.thumbJoints = []
    add(this.thumbRoot, new THREE.SphereGeometry(0.052, 18, 14), skin, 0, 0.01, 0)
    let t: THREE.Object3D = new THREE.Group()
    this.thumbRoot.add(t)
    ;[0.095, 0.075].forEach((len, i) => {
      this.thumbJoints.push({ joint: t, i })
      add(t, new THREE.CapsuleGeometry(0.038 - i * 0.004, len, 6, 14), skin, 0, -len / 2, 0)
      if (i === 1) add(t, new THREE.SphereGeometry(0.03, 14, 10), nail, 0, -len * 0.7, 0.024).scale.set(0.95, 1.25, 0.35)
      const next = new THREE.Group()
      next.position.y = -len - 0.01
      t.add(next)
      t = next
    })
    // Muñeca, puño de camisa con gemelo y manga: se inclinan hacia atrás para no tapar la vista
    this.arm.position.y = 0.3
    this.arm.rotation.x = -0.28
    this.hand.add(this.arm)
    add(this.arm, new THREE.CylinderGeometry(0.1, 0.125, 0.2, 32), skin, 0, 0.12, 0)
    const shirt = mat("#4e023f", { rough: 0.78, sheen: 0.9 })
    shirt.sheenColor = new THREE.Color("#c77fb0")
    add(this.arm, new THREE.CylinderGeometry(0.152, 0.145, 0.17, 40), mat("#fbf6ee", { rough: 0.7, sheen: 0.5 }), 0, 0.28, 0)
    add(this.arm, new THREE.SphereGeometry(0.03, 16, 12), mat("#e4b43a", { rough: 0.2, metal: 0.95 }), 0, 0.28, 0.152).scale.set(1, 1, 0.5)
    add(this.arm, new THREE.CylinderGeometry(0.19, 0.16, 3.2, 40), shirt, 0, 1.96, 0)
    this.hand.visible = false
    this.hand.scale.setScalar(1.45)
    // De costado: se ven el pulgar de un lado y los dedos del otro cerrándose sobre el regalo
    this.hand.rotation.y = 1.12
    this.world.add(this.hand)
    this.setGrip(0.14, 0)
  }

  /** half: medio ancho de lo que toma (en el mundo); k: 0 mano abierta, 1 cerrada */
  private setGrip(half: number, k: number) {
    const r = Math.max(0.07, Math.min(0.26, half)) / this.hand.scale.x
    const spread = r + 0.09 * (1 - k)
    this.fingerRoot.position.z = -spread
    this.thumbRoot.position.z = spread
    this.palm!.scale.z = (spread * 2 + 0.09) / 0.2
    this.arm.position.z = -spread * 0.35
    const OPEN = [0.3, -0.06, -0.1]
    const CLOSED = [-0.08, -0.3, -0.42]
    for (const f of this.fingerJoints) f.joint.rotation.x = lerp(OPEN[f.i], CLOSED[f.i], k)
    const T_OPEN = [-0.38, 0.05]
    const T_CLOSED = [0.12, 0.36]
    for (const f of this.thumbJoints) f.joint.rotation.x = lerp(T_OPEN[f.i], T_CLOSED[f.i], k)
    this.thumbRoot.rotation.z = lerp(0.25, 0.05, k)
  }

  private disposeGroup(g: THREE.Object3D) {
    g.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(m)) m.forEach((x) => x.dispose())
      else if (m) {
        const map = (m as THREE.MeshPhysicalMaterial).map
        map?.dispose()
        m.dispose()
      }
    })
  }

  private buildBox() {
    for (const g of [this.base, this.lid, this.bow, this.tissue]) {
      this.disposeGroup(g)
      g.clear()
      g.removeFromParent()
    }
    this.placed = []
    this.table = []
    this.envelope = null
    if (this.held) {
      this.hand.remove(this.held)
      this.held = null
    }
    this.slotMarkers = []
    this.ribbonBands = []

    const box = boxByCode(this.cfg.box)
    const finish = finishById(this.cfg.finish)
    const ribbon = ribbonById(this.cfg.ribbon)
    const [w, h, d] = box.size
    this.dims = { w, h, d }

    const outer = mat(finish.color, { rough: 0.5, sheen: 0.12, clear: finish.id === "ciruela" ? 0.25 : 0.05 })
    const inner = mat(finish.inner, { rough: 0.75, sheen: 0.4 })
    const mk = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D) => {
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    }
    // Base: piso y cuatro paredes (afuera del color de la caja, adentro forrada)
    mk(new THREE.BoxGeometry(w, WALL, d), [outer, outer, inner, outer, outer, outer], 0, WALL / 2, 0, this.base)
    mk(new THREE.BoxGeometry(w, h, WALL), [outer, outer, outer, outer, outer, inner], 0, h / 2, d / 2 - WALL / 2, this.base)
    mk(new THREE.BoxGeometry(w, h, WALL), [outer, outer, outer, outer, inner, outer], 0, h / 2, -d / 2 + WALL / 2, this.base)
    mk(new THREE.BoxGeometry(WALL, h, d - WALL * 2), [outer, inner, outer, outer, outer, outer], w / 2 - WALL / 2, h / 2, 0, this.base)
    mk(new THREE.BoxGeometry(WALL, h, d - WALL * 2), [inner, outer, outer, outer, outer, outer], -w / 2 + WALL / 2, h / 2, 0, this.base)

    // Tapa: un poco más grande que la base, con el logo en dorado
    const lw = w + LID_GAP * 2
    const ld = d + LID_GAP * 2
    const rx = lw * 0.2
    const rz = ld * 0.16
    const top = mat(finish.color, { rough: 0.45, sheen: 0.12, clear: finish.id === "ciruela" ? 0.35 : 0.08 })
    top.map = lidTexture(finish, lw, ld, { u: 0.5 - 0.2 - 0.06, v: 0.5 + 0.16 + 0.04 })
    top.color = new THREE.Color("#ffffff")
    mk(new THREE.BoxGeometry(lw, WALL, ld), [outer, outer, top, inner, outer, outer], 0, LID_H - WALL / 2, 0, this.lid)
    mk(new THREE.BoxGeometry(lw, LID_H, WALL), outer, 0, LID_H / 2, ld / 2 - WALL / 2, this.lid)
    mk(new THREE.BoxGeometry(lw, LID_H, WALL), outer, 0, LID_H / 2, -ld / 2 + WALL / 2, this.lid)
    mk(new THREE.BoxGeometry(WALL, LID_H, ld - WALL * 2), outer, lw / 2 - WALL / 2, LID_H / 2, 0, this.lid)
    mk(new THREE.BoxGeometry(WALL, LID_H, ld - WALL * 2), outer, -lw / 2 + WALL / 2, LID_H / 2, 0, this.lid)
    this.lid.position.set(0, h - LID_H + 0.06, 0)

    // Cinta: bandas sobre la tapa y bajando por la caja
    const rib = mat(ribbon.color, { rough: 0.3, sheen: 1, clear: 0.7, metal: ribbon.id === "dorado" ? 0.45 : 0 })
    const RW = 0.15
    const T = 0.012
    const bandX = mk(new THREE.BoxGeometry(lw + 0.004, T, RW), rib, 0, LID_H + T / 2, rz, this.lid)
    const bandZ = mk(new THREE.BoxGeometry(RW, T, ld + 0.004), rib, rx, LID_H + T / 2, 0, this.lid)
    const sides: THREE.Mesh[] = []
    for (const s of [-1, 1]) {
      sides.push(mk(new THREE.BoxGeometry(T, h + 0.06, RW), rib, s * (lw / 2 + T / 2), (h + 0.06) / 2 - (h - LID_H + 0.06) + 0.0, rz, this.lid))
      sides.push(mk(new THREE.BoxGeometry(RW, h + 0.06, T), rib, rx, (h + 0.06) / 2 - (h - LID_H + 0.06), s * (ld / 2 + T / 2), this.lid))
    }
    for (const sMesh of sides) {
      sMesh.geometry.translate(0, (h + 0.06) / 2, 0)
      sMesh.position.y = -(h - LID_H + 0.06)
    }
    this.ribbonBands = [bandX, bandZ, ...sides]

    // Moño: dos lazos, el nudo y dos colas
    this.bow.position.set(rx, LID_H + T, rz)
    const loopGeo = new THREE.TorusGeometry(0.21, 0.055, 18, 56)
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(loopGeo, rib)
      loop.scale.set(1, 0.72, 0.85)
      loop.rotation.set(0, s * 0.55 + Math.PI / 2, s * 0.5)
      loop.position.set(s * 0.19, 0.15, 0)
      loop.rotation.order = "YXZ"
      loop.castShadow = true
      this.bow.add(loop)
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.34), rib)
      tail.position.set(s * 0.09, 0.01, 0.16)
      tail.rotation.y = s * 0.45
      tail.castShadow = true
      this.bow.add(tail)
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 18), rib)
    knot.scale.set(1.1, 0.85, 1)
    knot.position.y = 0.08
    knot.castShadow = true
    this.bow.add(knot)
    this.lid.add(this.bow)

    // Papel de relleno: tiritas arrugadas en el fondo
    const n = Math.round(260 * w * d)
    const shred = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.035), mat(this.cfg.filling, { rough: 0.9, sheen: 0.6 }), n)
    ;(shred.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide
    const m4 = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    for (let i = 0; i < n; i++) {
      e.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
      q.setFromEuler(e)
      m4.compose(
        new THREE.Vector3((Math.random() - 0.5) * (w - WALL * 3), WALL + Math.random() * 0.09, (Math.random() - 0.5) * (d - WALL * 3)),
        q,
        new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + Math.random() * 0.6)
      )
      shred.setMatrixAt(i, m4)
    }
    shred.receiveShadow = true
    this.tissue.add(shred)
    this.tissue.scale.set(1, 0.001, 1)
    this.tissue.visible = false
    this.base.add(this.tissue)

    // Lugares para los regalos
    const marker = new THREE.MeshBasicMaterial({ color: "#fec203", transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    this.slots().forEach((p, i) => {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.22, 48), marker.clone())
      r.rotation.x = -Math.PI / 2
      r.position.set(p.x, WALL + 0.26, p.z)
      r.userData.slot = i
      r.visible = false
      this.slotMarkers.push(r)
      this.base.add(r)
      const hit = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ visible: false }))
      hit.rotation.x = -Math.PI / 2
      hit.position.copy(r.position)
      hit.userData.slot = i
      hit.userData.hit = true
      r.add(hit)
      hit.position.set(0, 0, 0)
      hit.rotation.set(0, 0, 0)
    })

    this.world.add(this.base)
    this.world.add(this.lid)
    this.lidOpen = false
    this.view.zoom = 1
    this.view.focusZ = 0
    this.frame()
  }

  /** Posiciones de los lugares dentro de la caja, según el tamaño */
  slots(): { x: number; z: number; foot: number }[] {
    const box = boxByCode(this.cfg.box)
    const { w, d } = this.dims
    const iw = w - WALL * 2
    const id = d - WALL * 2
    if (box.slots === 5) {
      const back = [-1, 0, 1].map((k) => ({ x: (k * iw) / 3, z: -id / 4, foot: Math.min(iw / 3, id / 2) * 0.8 }))
      const front = [-0.5, 0.5].map((k) => ({ x: (k * iw) / 2.2, z: id / 4, foot: Math.min(iw / 3, id / 2) * 0.8 }))
      return [...back, ...front]
    }
    const n = box.slots
    return Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) / n - 0.5) * iw, z: 0, foot: Math.min(iw / n, id) * 0.78 }))
  }

  // ---------- Animación ----------

  private tween(seconds: number, update: (k: number) => void, e: (k: number) => number = ease.inOut) {
    return new Promise<void>((resolve) => {
      this.tweens.push({ start: performance.now(), dur: (seconds * 1000) / this.speed, ease: e, update, resolve })
    })
  }

  wait(seconds: number) {
    return new Promise<void>((r) => setTimeout(r, (seconds * 1000) / this.speed))
  }

  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.elapsedTime
    if (this.tweens.length) {
      const done: Tween[] = []
      for (const tw of this.tweens) {
        const k = Math.min(1, (now - tw.start) / tw.dur)
        tw.update(tw.ease(k))
        if (k >= 1) done.push(tw)
      }
      if (done.length) {
        this.tweens = this.tweens.filter((x) => !done.includes(x))
        done.forEach((d) => d.resolve())
      }
    }
    if (!this.visible) return

    // Giro suave del escenario y respiración de la tapa abierta
    if (!this.drag) this.view.targetYaw += (Math.sin(t * 0.25) * 0.18 - this.view.targetYaw) * 0.002
    this.view.yaw += (this.view.targetYaw - this.view.yaw) * 0.08
    this.world.rotation.y = this.view.yaw
    if (this.lidOpen && !this.tweens.length) this.lid.position.y += Math.sin(t * 1.6) * 0.0009
    for (const m of this.slotMarkers) {
      ;(m.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(t * 4) * 0.35
    }
    if (this.dust) {
      const p = this.dust.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) + dt * 0.12
        if (y > 4) y = 0
        p.setY(i, y)
      }
      p.needsUpdate = true
    }
    this.placeCamera()
    this.renderer.render(this.scene, this.camera)
  }

  private placeCamera() {
    const { w, h, d } = this.dims
    const aspect = this.camera.aspect
    const span = Math.max(w, d * 1.05)
    let dist = 4.4 + span * 1.45
    if (aspect < 1.1) dist *= 1 + (1.1 - aspect) * 1.1
    dist *= this.view.zoom
    const el = this.view.elev
    const fz = this.view.focusZ
    this.camera.position.set(0, h * 0.5 + Math.sin(el) * dist, fz + Math.cos(el) * dist)
    this.camera.lookAt(0, h * 0.45, fz)
  }

  private resize() {
    const r = this.host.getBoundingClientRect()
    const w = Math.max(1, r.width)
    const h = Math.max(1, r.height)
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = "100%"
    this.renderer.domElement.style.height = "100%"
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private frame() {
    this.view.elev = this.lidOpen ? 0.72 : 0.42
  }

  // ---------- Interacción ----------

  private bindPointer() {
    const el = this.renderer.domElement
    const ray = new THREE.Raycaster()
    const v = new THREE.Vector2()
    el.addEventListener("pointerdown", (e) => {
      this.drag = { x: e.clientX, y: e.clientY, yaw: this.view.targetYaw, moved: false }
    })
    el.addEventListener("pointermove", (e) => {
      if (!this.drag) {
        // Cursor de mano sobre un lugar libre
        const hit = this.pick(e, ray, v)
        el.style.cursor = hit !== null ? "pointer" : "grab"
        return
      }
      const dx = e.clientX - this.drag.x
      if (Math.abs(dx) > 5) this.drag.moved = true
      this.view.targetYaw = Math.max(-1.1, Math.min(1.1, this.drag.yaw + dx * 0.008))
    })
    const end = (e: PointerEvent) => {
      const d = this.drag
      this.drag = null
      if (d && !d.moved) {
        const slot = this.pick(e, ray, v)
        if (slot !== null) this.events.onSlotClick?.(slot)
      }
    }
    el.addEventListener("pointerup", end)
    el.addEventListener("pointerleave", () => (this.drag = null))
  }

  private pick(e: PointerEvent, ray: THREE.Raycaster, v: THREE.Vector2): number | null {
    const visible = this.slotMarkers.filter((m) => m.visible)
    if (!visible.length) return null
    const r = this.renderer.domElement.getBoundingClientRect()
    v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(v, this.camera)
    const hits = ray.intersectObjects(visible, true)
    return hits.length ? (hits[0].object.userData.slot as number) : null
  }

  // ---------- API para React ----------

  /** Cambia tamaño, terminación o cinta. Solo con la caja cerrada y vacía. */
  async configure(cfg: StageConfig, tied: boolean) {
    const sizeChanged = cfg.box !== this.cfg.box
    this.cfg = cfg
    this.buildBox()
    this.setTied(tied)
    if (sizeChanged) {
      this.base.scale.setScalar(0.85)
      this.lid.scale.setScalar(0.85)
      await this.tween(0.6, (k) => {
        const s = lerp(0.85, 1, k)
        this.base.scale.setScalar(s)
        this.lid.scale.setScalar(s)
      }, ease.back)
    }
  }

  /** Cinta y moño puestos (true) o sacados (false), sin animar */
  setTied(tied: boolean) {
    for (const b of this.ribbonBands) b.scale.set(1, 1, 1)
    for (const b of this.ribbonBands) b.visible = tied
    this.bow.visible = tied
    this.bow.scale.setScalar(1)
  }

  async untie() {
    if (!this.bow.visible) return
    await this.tween(0.45, (k) => this.bow.scale.setScalar(Math.max(0.001, 1 - k)), ease.in)
    this.bow.visible = false
    await this.tween(0.4, (k) => {
      for (const b of this.ribbonBands) b.scale.set(1, Math.max(0.001, 1 - k), 1)
    })
    for (const b of this.ribbonBands) b.visible = false
  }

  async open() {
    if (this.lidOpen) return
    this.events.onSound?.("open")
    const { h, d } = this.dims
    const y0 = this.lid.position.y
    const e0 = this.view.elev
    await this.tween(0.55, (k) => {
      this.lid.position.y = y0 + k * 0.5
    }, ease.out)
    await this.tween(0.9, (k) => {
      this.lid.position.y = lerp(y0 + 0.5, h + 0.8, k)
      this.lid.position.z = lerp(0, -d * 0.85, k)
      this.lid.rotation.x = lerp(0, -0.7, k)
      this.view.elev = lerp(e0, 0.7, k)
      this.view.zoom = lerp(1, 1.22, k)
    })
    this.lidOpen = true
    this.tissue.visible = true
    await this.tween(0.7, (k) => this.tissue.scale.set(1, Math.max(0.001, k), 1), ease.back)
  }

  showSlots(free: number[]) {
    this.slotMarkers.forEach((m, i) => (m.visible = free.includes(i)))
  }

  /** Los regalos (y la carta) esperan sobre la mesa, delante de la caja, para que la mano los tome */
  async layTable(handles: string[], letterTo: string | null) {
    await loadPhotos(handles.map(giftByHandle))
    if (this.disposed) return
    const slots = this.slots()
    const { h, d, w } = this.dims
    const count = handles.length + (letterTo === null ? 0 : 1)
    const step = Math.min(0.62, (w + 0.9) / Math.max(1, count))
    const x = (i: number) => (i - (count - 1) / 2) * step
    const z = d / 2 + 0.42
    this.table = []
    handles.forEach((handle, i) => {
      const gift = giftByHandle(handle)
      if (!gift) return
      const item = buildGift(gift, slots[0].foot, h * 0.86)
      item.position.set(x(i), 0.01, z)
      item.scale.setScalar(0.001)
      this.base.add(item)
      this.table.push(item)
    })
    if (letterTo !== null) {
      const tex = await this.envelopeTexture(letterTo)
      const EW = Math.min(0.62, step * 0.98)
      const EH = EW * (680 / 1024)
      const paper = mat("#f3e6cf", { rough: 0.8, sheen: 0.4 })
      const front = mat("#ffffff", { rough: 0.75, sheen: 0.3 })
      front.map = tex
      const env = new THREE.Mesh(new THREE.BoxGeometry(EW, EH, 0.012), [paper, paper, paper, paper, front, paper])
      env.castShadow = true
      env.rotation.x = -Math.PI / 2
      env.position.set(x(count - 1), 0.016, z)
      env.userData.depth = EH
      env.scale.setScalar(0.001)
      this.base.add(env)
      this.envelope = env
    }
    const all: THREE.Object3D[] = [...this.table, ...(this.envelope ? [this.envelope] : [])]
    const z0 = this.view.zoom
    const f0 = this.view.focusZ
    void this.tween(0.8, (k) => {
      this.view.zoom = lerp(z0, 1.3, k)
      this.view.focusZ = lerp(f0, d * 0.22, k)
    })
    await this.tween(0.55, (k) => all.forEach((o) => o.scale.setScalar(Math.max(0.001, k))), ease.back)
  }

  private move(to: THREE.Vector3, seconds: number, arc = 0) {
    const from = this.hand.position.clone()
    return this.tween(seconds, (k) => {
      this.hand.position.lerpVectors(from, to, k)
      this.hand.position.y += Math.sin(k * Math.PI) * arc
    })
  }

  /** La mano va hasta el objeto, cierra los dedos, lo levanta, lo lleva y lo suelta */
  private async carry(obj: THREE.Object3D, height: number, half: number, target: THREE.Vector3) {
    const { h } = this.dims
    const gripAt = (p: THREE.Vector3) => new THREE.Vector3(p.x, p.y + Math.max(0, height - Math.min(0.13, height * 0.45)), p.z)
    const lift = (p: THREE.Vector3) => new THREE.Vector3(p.x, h + height + 0.45, p.z)
    const source = obj.position.clone()
    if (!this.hand.visible) {
      this.hand.position.set(source.x + 1.6, h + 2.8, source.z + 0.4)
      this.hand.visible = true
    }
    this.setGrip(half, 0)
    await this.move(lift(source), 0.55, 0.15)
    await this.move(gripAt(source), 0.38)
    await this.tween(0.28, (k) => this.setGrip(half, k))
    this.hand.attach(obj)
    this.held = obj
    this.events.onSound?.("place")
    await this.wait(0.08)
    await this.move(lift(source), 0.34)
    await this.move(lift(target), 0.55, 0.3)
    await this.move(gripAt(target), 0.45)
    this.base.attach(obj)
    this.held = null
    obj.position.copy(target)
    this.events.onSound?.("place")
    await this.tween(0.25, (k) => this.setGrip(half, 1 - k))
    await this.move(lift(target), 0.3)
  }

  /** Retira la mano de la escena */
  async leave() {
    if (!this.hand.visible) return
    await this.move(new THREE.Vector3(-2.2, this.dims.h + 3, 0.6), 0.5)
    this.hand.visible = false
  }

  /** Toma de la mesa el regalo y lo acomoda en ese lugar de la caja */
  async place(handle: string, slot: number) {
    const item = this.table.find((it) => it.userData.handle === handle)
    if (!item) return
    this.table = this.table.filter((it) => it !== item)
    const slots = this.slots()
    const s = slots[Math.min(slot, slots.length - 1)]
    await this.carry(item, item.userData.height as number, (item.userData.depth as number) / 2, new THREE.Vector3(s.x, WALL + 0.05, s.z))
    this.placed.push(item)
  }

  /** Para quien recibe: los regalos ya están adentro y aparecen con un saltito */
  async fillInstant(handles: string[]) {
    await loadPhotos(handles.map(giftByHandle))
    if (this.disposed) return
    const slots = this.slots()
    const { h } = this.dims
    const order = handles.length <= 3 && slots.length === 5 ? [[1], [0, 2], [0, 1, 2]][handles.length - 1] : handles.map((_, i) => Math.round(((i + 0.5) * Math.min(slots.length, 5)) / Math.max(1, handles.length) - 0.5))
    const items: THREE.Group[] = []
    handles.forEach((handle, i) => {
      const gift = giftByHandle(handle)
      const s = slots[order[i] ?? i]
      if (!gift || !s) return
      const item = buildGift(gift, s.foot, h * 0.86)
      item.position.set(s.x, WALL + 0.05, s.z)
      item.scale.setScalar(0.001)
      this.base.add(item)
      this.placed.push(item)
      items.push(item)
    })
    for (const it of items) {
      this.events.onSound?.("place")
      await this.tween(0.45, (k) => it.scale.setScalar(Math.max(0.001, k)), ease.back)
    }
  }

  /** Sobre de la carta: papel marfil, solapa, "Para ..." en letra a mano y sello de lacre */
  private async envelopeTexture(to: string) {
    try {
      await document.fonts.load('80px "Pinyon Script"')
    } catch {}
    const W = 1024
    const H = 680
    const c = document.createElement("canvas")
    c.width = W
    c.height = H
    const g = c.getContext("2d")!
    const grd = g.createLinearGradient(0, 0, W, H)
    grd.addColorStop(0, "#fbf3e3")
    grd.addColorStop(1, "#efdfc2")
    g.fillStyle = grd
    g.fillRect(0, 0, W, H)
    const img = g.getImageData(0, 0, W, H)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 9
      img.data[i] += n
      img.data[i + 1] += n
      img.data[i + 2] += n
    }
    g.putImageData(img, 0, 0)
    // Solapa
    g.fillStyle = "rgba(120,80,40,0.08)"
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(W / 2, H * 0.52)
    g.lineTo(W, 0)
    g.closePath()
    g.fill()
    g.strokeStyle = "rgba(120,80,40,0.35)"
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(W / 2, H * 0.52)
    g.lineTo(W, 0)
    g.stroke()
    g.strokeStyle = "rgba(184,134,11,0.6)"
    g.lineWidth = 4
    g.strokeRect(22, 22, W - 44, H - 44)
    // Sello de lacre
    const cx = W / 2
    const cy = H * 0.52
    const seal = g.createRadialGradient(cx - 20, cy - 25, 5, cx, cy, 80)
    seal.addColorStop(0, "#a3227f")
    seal.addColorStop(0.6, "#6a0d56")
    seal.addColorStop(1, "#3a0230")
    g.fillStyle = seal
    g.beginPath()
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const r = 74 + (i % 2 ? 6 : -2)
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
    }
    g.fill()
    g.strokeStyle = "rgba(254,194,3,0.7)"
    g.lineWidth = 4
    g.beginPath()
    g.arc(cx, cy, 50, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = "#fec203"
    g.font = '86px "Pinyon Script", cursive'
    g.textAlign = "center"
    g.fillText("R", cx, cy + 28)
    // Para quién
    g.fillStyle = "#3a1c10"
    g.font = '96px "Pinyon Script", cursive'
    g.fillText(to.trim() ? `Para ${to.trim().slice(0, 22)}` : "Para vos", W / 2, H * 0.86)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return tex
  }

  /** La mano toma la carta de la mesa y la deja arriba de los regalos, inclinada para que se lea */
  async insertLetter() {
    const env = this.envelope
    if (!env) return
    const { h } = this.dims
    const top = this.placed.reduce((m, it) => Math.max(m, (it.userData.height as number) ?? 0), 0)
    const restY = Math.min(WALL + 0.05 + top + 0.03, h - 0.09)
    await this.carry(env, 0, (env.userData.depth as number) / 2, new THREE.Vector3(0, restY, 0.05))
    this.envelope = null
    void this.leave()
    const e0 = this.view.elev
    const z0 = this.view.zoom
    const f0 = this.view.focusZ
    const r0 = env.rotation.x
    await this.tween(0.8, (k) => {
      env.rotation.x = lerp(r0, -Math.PI / 2 + 0.35, k)
      this.view.elev = lerp(e0, 0.95, k)
      this.view.zoom = lerp(z0, 0.85, k)
      this.view.focusZ = lerp(f0, 0, k)
    })
    this.events.onSound?.("sparkle")
    await this.wait(1)
  }

  async close() {
    if (!this.lidOpen) return
    this.showSlots([])
    this.events.onSound?.("close")
    const { h } = this.dims
    const y1 = h - LID_H + 0.06
    const p0 = this.lid.position.clone()
    const r0 = this.lid.rotation.x
    const e0 = this.view.elev
    const zc = this.view.zoom
    const fc = this.view.focusZ
    await this.tween(1.0, (k) => {
      this.view.focusZ = lerp(fc, 0, k)
      this.lid.position.y = lerp(p0.y, y1 + 0.35, k)
      this.lid.position.z = lerp(p0.z, 0, k)
      this.lid.rotation.x = lerp(r0, 0, k)
      this.view.elev = lerp(e0, 0.42, k)
      this.view.zoom = lerp(zc, 1, k)
    })
    await this.tween(0.32, (k) => (this.lid.position.y = lerp(y1 + 0.35, y1, k)), ease.in)
    this.lidOpen = false
  }

  async tie() {
    this.events.onSound?.("bow")
    for (const b of this.ribbonBands) {
      b.visible = true
      b.scale.set(0.001, 1, 0.001)
    }
    const [bx, bz, ...sides] = this.ribbonBands
    await this.tween(0.7, (k) => {
      bx.scale.set(Math.max(0.001, k), 1, 1)
      bz.scale.set(1, 1, Math.max(0.001, k))
    }, ease.out)
    for (const s of sides) s.scale.set(1, 0.001, 1)
    await this.tween(0.45, (k) => sides.forEach((s) => s.scale.set(1, Math.max(0.001, k), 1)), ease.out)
    this.bow.visible = true
    this.bow.scale.setScalar(0.001)
    await this.tween(0.9, (k) => this.bow.scale.setScalar(Math.max(0.001, k)), ease.elastic)
    this.burst()
    this.events.onSound?.("sparkle")
    // Vuelta de presentación
    const y0 = this.view.targetYaw
    await this.tween(1.6, (k) => (this.view.targetYaw = lerp(y0, y0 + Math.PI * 2, k)), ease.inOut)
    this.view.targetYaw = y0
    this.view.yaw = y0
  }

  /** Chispas doradas que salen del moño */
  private burst() {
    if (this.sparkles) {
      this.scene.remove(this.sparkles)
      this.sparkles.geometry.dispose()
    }
    const n = 120
    const pos = new Float32Array(n * 3)
    const vel: THREE.Vector3[] = []
    const origin = new THREE.Vector3()
    this.bow.getWorldPosition(origin)
    for (let i = 0; i < n; i++) {
      pos.set([origin.x, origin.y + 0.1, origin.z], i * 3)
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 2.6 + 0.6, (Math.random() - 0.5) * 2.4))
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    const m = new THREE.PointsMaterial({ size: 0.12, map: this.dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffe08a" })
    const pts = new THREE.Points(geo, m)
    this.sparkles = pts
    this.scene.add(pts)
    void this.tween(1.8, (k) => {
      const p = geo.attributes.position as THREE.BufferAttribute
      const t = k * 1.8
      for (let i = 0; i < n; i++) {
        p.setXYZ(i, origin.x + vel[i].x * t * 0.5, origin.y + 0.1 + vel[i].y * t * 0.5 - 1.1 * t * t * 0.5, origin.z + vel[i].z * t * 0.5)
      }
      p.needsUpdate = true
      m.opacity = 1 - k
    }, ease.linear).then(() => {
      this.scene.remove(pts)
      geo.dispose()
      m.dispose()
      if (this.sparkles === pts) this.sparkles = null
    })
  }

  /** Vuelve a la caja cerrada, vacía y con el moño (para empezar otra vez) */
  async reset(tied = true) {
    this.tweens.forEach((t) => t.resolve())
    this.tweens = []
    this.hand.visible = false
    this.buildBox()
    this.setTied(tied)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.resizeObs.disconnect()
    this.disposeGroup(this.scene)
    this.dotTex.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas")
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")))
  } catch {
    return false
  }
}
