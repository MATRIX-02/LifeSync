import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Library, type Asset, type Framing, type Header, type RigHeader, type Sex } from './asset'
import { paintBody, paintMuscles, paintSpot } from './paint'
import { Skin, type Weights } from './skin'

/** Red, green, blue and strength, each from 0 to 1. */
export type Heat = Record<string, [number, number, number, number]>

export interface Mistake {
  /** The form to show, for example "tempo". */
  id: string
  /** The part of the body to look at, for example "elbow". */
  region: string
}

export interface PlayerOptions {
  /** Asks the app for files. It answers through `library.give`. */
  ask: (keys: string[]) => void
  /** Colour of the working muscles. */
  accent?: THREE.ColorRepresentation
  background?: THREE.ColorRepresentation | null
  onFrame?: (frame: number) => void
  /** A click on the body: 1 is the first muscle, 0 is none. */
  onMuscle?: (muscle: number) => void
  /** The same for the whole body: the name of the muscle, or null. */
  onBody?: (muscle: string | null) => void
}

const FOV = 6
/** A clip that begins standing straight. The body view stays on its first frame. */
const STANCE = 'bodyweight-deadlift'
const GOOD = 0x03d173
const BAD = 0xff2417
const STEEL = [0xd4dcde, 0xbac1c2]
const ease = (t: number) => t * t * (3 - 2 * t)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface View {
  target: THREE.Vector3
  /** From the target to the camera, one unit long. */
  from: THREE.Vector3
  distance: number
}

interface Loaded {
  skin: Skin
  rig: Asset<RigHeader>
  /** Muscle number of every triangle of the rig. */
  muscle: Uint8Array
  group: THREE.Group
  body: THREE.BufferGeometry
  props: [joint: number | null, object: THREE.Object3D][]
  parts: THREE.Mesh[]
  rigid: THREE.Mesh[]
}

/**
 * Plays one exercise at a time in a canvas, or shows the body with every muscle coloured.
 * From https://github.com/cihataykas/talktofit-3d-exercises (MIT, see ../LICENSE.txt), changed
 * for LifeSync: files come from the app, and the body view is new.
 */
export class ExercisePlayer {
  readonly library: Library
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200)
  private readonly controls: OrbitControls
  private readonly size: ResizeObserver
  private readonly paint = { gain: { value: 0 }, most: { value: 0 } }
  private readonly accent = new THREE.Color()
  private readonly skins = new Map<Sex, Promise<THREE.Texture>>()
  private loaded: Loaded | null = null
  private request = 0
  private heat: Heat | null = null
  private spin = 0
  private raf = 0
  private last = 0
  private clock = 0
  private running = true
  private weights: Weights = { good: 1 }
  private change: { from: Weights; to: string; time: number } | null = null
  private move: { from: View; to: View; time: number; around?: number } | null = null
  private home: View | null = null
  private opacity: number[] = []
  private muscle = 0
  private mistake: Mistake | null = null
  private wrong = false
  private sex: Sex | null = null
  private framing: Framing | null = null
  speed = 1

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly options: PlayerOptions,
  ) {
    this.library = new Library(options.ask)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    this.setColors(options.accent ?? 0xff5a4e, options.background ?? null)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c3cf, 1.5))
    for (const [strength, ...at] of [[2.1, -2.5, 5, 3.5], [0.9, 2, 2, -3], [0.5, 1, 0, 2]]) {
      const light = new THREE.DirectionalLight(0xffffff, strength)
      light.position.set(at[0], at[1], at[2])
      this.scene.add(light)
    }
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.autoRotateSpeed = 1
    this.controls.addEventListener('start', () => {
      this.move = null
      this.spin = 0
      this.controls.autoRotate = false
    })
    this.controls.addEventListener('change', () => this.wake())
    this.size = new ResizeObserver(() => this.resize())
    this.size.observe(canvas)
    let down = [0, 0]
    canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.pick(e)
    })
  }

  get playing() {
    return this.running
  }

  get frame() {
    return Math.floor(this.clock)
  }

  get frames() {
    return this.loaded?.skin.frames ?? 0
  }

  get fps() {
    return this.loaded?.skin.clip.header.fps ?? 30
  }

  /** `opacity` is the strength of each muscle of the clip, from 0 to 1. */
  async load(id: string, sex: Sex, opacity: number[] = [], heat: Heat | null = null) {
    const request = ++this.request
    const clip = await this.library.clip(id, sex)
    const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header
    const [bones, moving, fixed, texture, ...machine] = await Promise.all([
      this.library.rig(rig),
      prop ? this.library.equipment(prop) : null,
      stationary ? this.library.equipment(stationary) : null,
      this.texture(sex),
      ...[...pieces.map(([name]) => name), ...rigid].map((name) => this.library.equipment(name)),
    ])
    if (request !== this.request) return false
    clip.borrow(bones, clip.header.regions)
    const skin = new Skin(clip, bones)
    this.clear()

    const group = new THREE.Group()
    const body = new THREE.BufferGeometry()
    const count = skin.weld.length
    for (const [name, size] of [['position', 3], ['normal', 3], ['paint', 4]] as const) {
      body.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size))
    }
    body.setAttribute('uv', new THREE.BufferAttribute(bones.array('uv', Uint16Array), 2, true))
    body.setIndex(new THREE.BufferAttribute(skin.indices, 1))
    const figure = new THREE.Mesh(body, this.skinMaterial(texture))
    figure.frustumCulled = false
    group.add(figure)

    if (fixed) group.add(equipment(fixed))
    const props: Loaded['props'] = []
    if (moving) {
      const mesh = equipment(moving)
      const joints = skin.propJoints.length ? skin.propJoints : [null]
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]))
      group.add(...props.map(([, object]) => object))
    }
    const parts: THREE.Mesh[] = []
    for (const part of clip.header.parts ?? []) {
      const mesh = primitive(part)
      group.add(mesh)
      if (part.length === 4) parts.push(mesh)
      else stretch(mesh, part, 4)
    }
    machine.forEach((asset, i) => {
      const mesh = equipment(asset)
      if (i < pieces.length) place(mesh, pieces[i].slice(1) as number[], 0)
      group.add(mesh)
    })
    const turning = rigid.length ? (group.children.slice(-rigid.length) as THREE.Mesh[]) : []
    if (clip.header.water) group.add(surface(clip.header.water))
    if (clip.header.shadows && !clip.header.water) group.add(floor(clip.header.shadows))
    this.scene.add(group)
    this.loaded = { skin, rig: bones, muscle: bones.array<Uint8Array>('muscle'), group, body, props, parts, rigid: turning }
    this.heat = heat

    this.clock = 0
    this.last = 0
    this.weights = { good: 1 }
    this.change = this.move = this.mistake = null
    this.wrong = false
    this.muscle = 0
    this.opacity = opacity.map((o) => 0.8 * o)
    this.home = this.view(clip.header.camera)
    this.controls.autoRotate = !still() && !heat
    this.spin = 0
    this.look(this.home)
    this.draw()
    this.repaint()
    this.wake()
    return true
  }

  /** The whole body standing still, with a colour for every muscle that worked. */
  async showBody(sex: Sex, heat: Heat, frame: Framing) {
    if (this.heat && this.loaded && this.sex === sex) {
      this.heat = heat
      this.repaint()
      this.wake()
      return true
    }
    const first = !this.loaded
    this.sex = sex
    this.framing = frame
    this.running = false
    const done = await this.load(STANCE, sex, [], heat)
    if (!done) return false
    this.home = this.view(frame)
    this.look(this.home)
    // One slow turn when it first appears shows that it can be turned.
    if (first && !still()) this.spin = 1
    this.wake()
    return true
  }

  /** Turn the body to its front (0) or its back (1). */
  face(back: boolean) {
    if (!this.framing) return
    const [x, y, z] = this.framing.from
    this.spin = 0
    this.go(this.view({ ...this.framing, from: back ? [-x, y, -z] : [x, y, z] }), true)
    this.wake()
  }

  play() {
    this.running = true
    this.wake()
  }

  pause() {
    this.running = false
    this.wake()
  }

  seek(frame: number) {
    if (!this.frames) return
    this.clock = ((Math.round(frame) % this.frames) + this.frames) % this.frames
    this.draw()
    this.wake()
  }

  /** Show one muscle, or all of them with 0. */
  select(muscle: number) {
    this.muscle = muscle
    this.repaint()
    this.wake()
  }

  /** Move to a mistake and mark its place. `wrong` picks the mistake or the good form. */
  compare(mistake: Mistake | null, wrong = true) {
    if (!this.loaded) return
    const place = mistake?.id !== this.mistake?.id
    this.mistake = mistake
    this.wrong = Boolean(mistake) && wrong
    const to = this.wrong ? mistake!.id : 'good'
    if (still()) {
      this.change = null
      this.weights = { [to]: 1 }
      this.draw()
    } else if (this.weights[to] !== 1) {
      this.change = { from: { ...this.weights }, to, time: 0 }
    } else {
      this.change = null
    }
    if (place) {
      const guide = mistake && this.loaded.skin.clip.header.guides?.[mistake.id]
      const view = guide ? this.view(guide) : this.home
      if (view) this.go(view)
    }
    this.repaint()
    this.wake()
  }

  setColors(accent: THREE.ColorRepresentation, background: THREE.ColorRepresentation | null) {
    this.accent.set(accent)
    this.scene.background = background === null ? null : new THREE.Color(background)
    this.repaint()
    this.wake()
  }

  dispose() {
    this.request++
    cancelAnimationFrame(this.raf)
    this.size.disconnect()
    this.controls.dispose()
    this.clear()
    for (const skin of this.skins.values()) void skin.then((t) => t.dispose())
    this.renderer.dispose()
  }

  private clear() {
    if (!this.loaded) return
    this.scene.remove(this.loaded.group)
    this.loaded.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      for (const material of [object.material].flat() as THREE.Material[]) {
        if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose()
        material.dispose()
      }
    })
    this.loaded = null
  }

  private texture(sex: Sex) {
    let skin = this.skins.get(sex)
    if (!skin) {
      skin = this.library.skin(sex).then((url) => new THREE.TextureLoader().loadAsync(url)).then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace
        // The rigs count v from the top of the picture.
        texture.flipY = false
        texture.needsUpdate = true
        texture.anisotropy = 4
        return texture
      })
      skin.catch(() => this.skins.delete(sex))
      this.skins.set(sex, skin)
    }
    return skin
  }

  private skinMaterial(map: THREE.Texture) {
    const material = new THREE.MeshStandardMaterial({ map, color: 0xcad5e1, roughness: 0.6, side: THREE.DoubleSide })
    material.onBeforeCompile = (shader) => {
      for (const [name, uniform] of Object.entries(this.paint)) shader.uniforms['paint_' + name] = uniform
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 paint;\nvarying vec4 vPaint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec4 vPaint;\nuniform float paint_gain, paint_most;',
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float mark = smoothstep(0.0, 1.0, clamp(vPaint.a * paint_gain, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vPaint.rgb, paint_most * mark);`,
        )
    }
    return material
  }

  private repaint() {
    if (!this.loaded) return
    const { skin, body, rig, muscle } = this.loaded
    const { gain, most } = this.paint
    const paint = body.getAttribute('paint') as THREE.BufferAttribute
    if (this.heat) {
      const heat = this.heat
      const linear = rig.header.muscles.map((name) => {
        const h = heat[name]
        if (!h) return null
        const c = new THREE.Color().setRGB(h[0], h[1], h[2], THREE.SRGBColorSpace)
        return [c.r, c.g, c.b, h[3]] as const
      })
      const indices = rig.array<Uint16Array>('indices').map((i) => skin.weld[i])
      const colors = paintBody(skin.points.length / 3, indices, muscle, linear)
      most.value = 0.88
      gain.value = 1
      skin.weld.forEach((id, i) => paint.setXYZW(i, colors[4 * id], colors[4 * id + 1], colors[4 * id + 2], colors[4 * id + 3]))
    } else {
      const radius = this.mistake && skin.clip.header.guides?.[this.mistake.id]?.radius
      const spot = this.mistake && radius ? paintSpot(skin, this.mistake.region, radius) : null
      const weights = spot ?? paintMuscles(skin, this.opacity, this.muscle)
      const tint = spot ? new THREE.Color(this.wrong ? BAD : GOOD) : this.accent
      most.value = spot ? 0.9 : 0.8
      gain.value = spot ? 1.2 : 1
      skin.weld.forEach((id, i) => paint.setXYZW(i, tint.r, tint.g, tint.b, weights[id]))
    }
    paint.needsUpdate = true
  }

  private draw() {
    if (!this.loaded) return
    const { skin, body, props, parts, rigid } = this.loaded
    skin.pose(this.frame, this.weights)
    const position = body.getAttribute('position').array as Float32Array
    const normal = body.getAttribute('normal').array as Float32Array
    for (let i = 0; i < skin.weld.length; i++) {
      const k = 3 * skin.weld[i]
      for (let c = 0; c < 3; c++) {
        position[3 * i + c] = skin.points[k + c]
        normal[3 * i + c] = skin.normals[k + c]
      }
    }
    body.getAttribute('position').needsUpdate = true
    body.getAttribute('normal').needsUpdate = true
    for (const [joint, object] of props) {
      if (joint === null) object.position.copy(skin.bar)
      else skin.hold(joint, object.position, object.quaternion)
    }
    parts.forEach((part, i) => stretch(part, skin.ends, 6 * i))
    rigid.forEach((part, i) => place(part, skin.places, 7 * i))
    this.options.onFrame?.(this.frame)
  }

  private wake() {
    this.raf ||= requestAnimationFrame((time) => this.tick(time))
  }

  private tick(time: number) {
    this.raf = 0
    // A tab in the background must not jump ahead when it comes back.
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0)
    this.last = time
    let stale = false
    if (this.loaded) {
      if (this.change) {
        const change = this.change
        change.time += dt
        const t = Math.min(1, change.time / 0.6)
        this.weights = Object.fromEntries(Object.entries(change.from).map(([k, w]) => [k, w * (1 - ease(t))]))
        this.weights[change.to] = (this.weights[change.to] ?? 0) + ease(t)
        if (t === 1) {
          this.weights = { [change.to]: 1 }
          this.change = null
        }
        stale = true
      }
      if (this.move) {
        const move = this.move
        move.time += dt
        const t = ease(Math.min(1, move.time / (move.around ? 0.7 : 0.44)))
        const turn = move.around ? new THREE.Quaternion().setFromAxisAngle(UP, move.around * t) : null
        this.look({
          target: move.from.target.clone().lerp(move.to.target, t),
          from: turn ? move.from.from.clone().applyQuaternion(turn) : move.from.from.clone().lerp(move.to.from, t).normalize(),
          distance: move.from.distance + (move.to.distance - move.from.distance) * t,
        })
        if (t === 1) this.move = null
      }
      if (this.running) {
        const before = this.frame
        const rush = this.loaded.skin.rushes ? (this.weights.tempo ?? 0) : 0
        this.clock = (this.clock + dt * this.fps * this.speed * (1 + rush)) % this.frames
        stale ||= before !== this.frame
      }
      if (stale) this.draw()
      if (this.running && !this.mistake && !this.move) this.controls.update(dt)
      if (this.spin > 0) {
        this.spin = Math.max(0, this.spin - dt / 3.2)
        const from = this.home!.from.clone().applyAxisAngle(UP, -2 * Math.PI * ease(1 - this.spin))
        this.look({ ...this.home!, from })
      }
    }
    this.renderer.render(this.scene, this.camera)
    if (this.loaded && (this.running || this.change || this.move || this.spin > 0)) this.wake()
    else this.last = 0
  }

  private view({ center, from, height, width }: Framing): View {
    const tall = Math.max(height, width / this.camera.aspect)
    return {
      target: new THREE.Vector3(...center),
      from: new THREE.Vector3(...from).normalize(),
      distance: tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))),
    }
  }

  private look({ target, from, distance }: View) {
    this.controls.target.copy(target)
    this.camera.position.copy(target).addScaledVector(from, distance)
    this.camera.lookAt(target)
  }

  private go(to: View, around = false) {
    if (still()) return this.look(to)
    const from = this.camera.position.clone().sub(this.controls.target)
    const distance = from.length()
    this.move = { from: { target: this.controls.target.clone(), from: from.normalize(), distance }, to, time: 0 }
    if (around) {
      const [a, b] = [this.move.from.from, to.from].map((v) => Math.atan2(v.x, v.z))
      this.move.around = b - a || 0.0001
    }
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (!clientWidth || !clientHeight) return
    this.renderer.setSize(clientWidth, clientHeight, false)
    this.camera.aspect = clientWidth / clientHeight
    this.camera.updateProjectionMatrix()
    const header = this.loaded?.skin.clip.header
    if (header) {
      this.home = this.view((this.heat && this.framing) || header.camera)
      const guide = this.mistake && header.guides?.[this.mistake.id]
      this.move = null
      this.look(guide ? this.view(guide) : this.home)
    }
    this.wake()
  }

  private pick(event: PointerEvent) {
    if (!this.loaded) return
    const box = this.canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
      this.camera,
    )
    const { points, triangles, clip, weld } = this.loaded.skin
    const [a, b, c, hit] = [0, 0, 0, 0].map(() => new THREE.Vector3())
    let nearest = Infinity
    let muscle = 0
    let start = 0
    if (this.heat) {
      const source = this.loaded.rig.array<Uint16Array>('indices')
      this.loaded.muscle.forEach((group, f) => {
        const v = (j: number) => 3 * weld[source[3 * f + j]]
        a.fromArray(points, v(0))
        b.fromArray(points, v(1))
        c.fromArray(points, v(2))
        if (!ray.ray.intersectTriangle(a, b, c, false, hit)) return
        const distance = hit.distanceTo(ray.ray.origin)
        if (distance < nearest) {
          nearest = distance
          muscle = group
        }
      })
      this.options.onBody?.(this.loaded.rig.header.muscles[muscle - 1] ?? null)
      return
    }
    clip.header.counts.forEach((size, group) => {
      for (let i = start; i < start + size; i += 3) {
        a.fromArray(points, 3 * triangles[i])
        b.fromArray(points, 3 * triangles[i + 1])
        c.fromArray(points, 3 * triangles[i + 2])
        if (!ray.ray.intersectTriangle(a, b, c, false, hit)) continue
        const distance = hit.distanceTo(ray.ray.origin)
        if (distance < nearest) {
          nearest = distance
          muscle = group
        }
      }
      start += size
    })
    this.options.onMuscle?.(muscle)
  }
}

function equipment(asset: Asset<Header>) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(asset.floats('positions'), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(asset.array<Uint8Array>('normals').buffer), 3, true))
  geometry.setIndex(new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1))
  let start = 0
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i], i)
    start += asset.header.counts[i]
    return new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })
  })
  return new THREE.Mesh(geometry, materials)
}

/** Benches, bands and machines are made of cylinders, boxes and balls. */
function primitive([shape, width, depth, color]: number[]) {
  const geometry =
    shape === 0 ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24) : shape === 1 ? new THREE.BoxGeometry() : new THREE.SphereGeometry(0.5, 24, 16)
  const roughness = STEEL.includes(color) ? 0.35 : 0.72
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness }))
  mesh.scale.set(width, 1, depth)
  return mesh
}

const UP = new THREE.Vector3(0, 1, 0)
const head = new THREE.Vector3()
const tail = new THREE.Vector3()

function stretch(mesh: THREE.Mesh, ends: ArrayLike<number>, at: number) {
  tail.set(ends[at], ends[at + 1], ends[at + 2])
  head.set(ends[at + 3], ends[at + 4], ends[at + 5])
  const length = tail.distanceTo(head)
  mesh.visible = length > 0.0001
  if (!mesh.visible) return
  mesh.position.lerpVectors(tail, head, 0.5)
  mesh.scale.y = length
  mesh.quaternion.setFromUnitVectors(UP, head.sub(tail).divideScalar(length))
}

function place(mesh: THREE.Mesh, at: ArrayLike<number>, i: number) {
  mesh.position.set(at[i], at[i + 1], at[i + 2])
  mesh.quaternion.set(at[i + 3], at[i + 4], at[i + 5], at[i + 6]).normalize()
}

/** The surface of a pool: see-through, so the body stays visible above and below it. */
function surface(height: number) {
  const water = new THREE.MeshStandardMaterial({ color: 0x4aa3d8, roughness: 0.15, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.3), water)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = height
  mesh.renderOrder = 5
  return mesh
}

function floor(spots: [number, number, number, number][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  for (const [x, z, radius, opacity] of spots) {
    const [cx, cy, r] = [(x + 1.25) * 204.8, (z + 1.25) * 204.8, radius * 204.8]
    const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    fade.addColorStop(0, `rgba(0, 0, 0, ${opacity})`)
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, 512, 512)
  }
  const map = new THREE.CanvasTexture(canvas)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
