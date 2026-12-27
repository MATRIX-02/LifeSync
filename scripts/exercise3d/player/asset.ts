/** Reads the blobs written by ../pack.mjs. The app hands them over on request. */
import { inflateSync } from 'fflate'

export type Sex = 'male' | 'female'
export type Vec3 = [number, number, number]

export interface Framing {
  center: Vec3
  from: Vec3
  height: number
  width: number
  radius?: number
}

export interface Header {
  counts: number[]
  colors: number[]
}

export interface ClipHeader extends Header {
  rig: string
  fps: number
  paths: Record<string, string>
  offsets?: string[]
  timings?: Record<string, string>
  overheadSwitch?: string
  prop?: string
  propJoints?: string[]
  stationary?: string
  /** Machines that stand still: name, position, and turn as a quaternion. */
  pieces?: [string, number, number, number, number, number, number, number][]
  /** Machine parts that move as they are. Their places are in the section `<path>Rigid`. */
  rigid?: string[]
  parts?: number[][]
  /** Height of a water surface. */
  water?: number
  shadows?: [number, number, number, number][]
  camera: Framing
  guides?: Record<string, Framing>
  /** Lists of triangles or vertices, kept once with the body: section -> name there. */
  regions: Record<string, string>
}

export interface RigHeader extends Header {
  joints: string[]
  /** Names behind the numbers in the section `muscle` (1 is the first). */
  muscles: string[]
}

type Numbers = Float32Array | Uint16Array | Uint8Array | Int8Array
type Section = [kind: string, count: number, at: number, width?: number, scale?: number | 'p']

/** Puts back together what `planes` split up: high bytes first. */
function join(bytes: Uint8Array, at: number, count: number, size: number) {
  const out = new Uint8Array(count * size)
  for (let b = 0; b < size; b++) {
    const from = at + (size - 1 - b) * count
    for (let i = 0; i < count; i++) out[i * size + b] = bytes[from + i]
  }
  return out.buffer
}

function columns(coded: Uint16Array, width: number) {
  const rows = coded.length / width
  const out = new Int16Array(coded.length)
  let at = 0
  for (let c = 0; c < width; c++) {
    let p1 = 0
    let p2 = 0
    for (let r = 0; r < rows; r++) {
      const z = coded[at++]
      const d = (z >>> 1) ^ -(z & 1)
      const v = ((d + (r > 1 ? 2 * p1 - p2 : p1)) << 16) >> 16
      out[r * width + c] = v
      p2 = p1
      p1 = v
    }
  }
  return out
}

/** Quaternion and position back to the 3x4 matrix the player works with. */
function matrices(ints: Int16Array) {
  const n = ints.length / 7
  const out = new Float32Array(n * 12)
  for (let i = 0; i < n; i++) {
    const k = 7 * i
    let [x, y, z, w] = [ints[k], ints[k + 1], ints[k + 2], ints[k + 3]]
    const l = Math.hypot(x, y, z, w) || 1
    x /= l
    y /= l
    z /= l
    w /= l
    const o = 12 * i
    out[o] = 1 - 2 * (y * y + z * z)
    out[o + 1] = 2 * (x * y - z * w)
    out[o + 2] = 2 * (x * z + y * w)
    out[o + 3] = ints[k + 4] / 8000
    out[o + 4] = 2 * (x * y + z * w)
    out[o + 5] = 1 - 2 * (x * x + z * z)
    out[o + 6] = 2 * (y * z - x * w)
    out[o + 7] = ints[k + 5] / 8000
    out[o + 8] = 2 * (x * z - y * w)
    out[o + 9] = 2 * (y * z + x * w)
    out[o + 10] = 1 - 2 * (x * x + y * y)
    out[o + 11] = ints[k + 6] / 8000
  }
  return out
}

export class Asset<H extends Header = Header> {
  readonly header: H
  private readonly sections: Record<string, Section>
  private readonly bytes: Uint8Array
  private readonly start: number
  private readonly borrowed = new Map<string, Numbers>()

  constructor(packed: Uint8Array) {
    this.bytes = inflateSync(packed)
    const size = new DataView(this.bytes.buffer, this.bytes.byteOffset).getUint32(0, true)
    this.start = 4 + size
    const { sections, ...header } = JSON.parse(new TextDecoder().decode(this.bytes.subarray(4, this.start)))
    this.sections = sections
    this.header = header
  }

  /** Points the shared lists of a clip at the body that holds them. */
  borrow(rig: Asset, names: Record<string, string>) {
    for (const [key, id] of Object.entries(names)) this.borrowed.set(key, rig.read('r_' + id))
  }

  has(key: string) {
    return this.borrowed.has(key) || key in this.sections
  }

  array<T extends Numbers>(key: string, _type?: unknown): T {
    return (this.borrowed.get(key) ?? this.read(key)) as T
  }

  floats(key: string) {
    return this.array<Float32Array>(key)
  }

  read(key: string): Numbers {
    const section = this.sections[key]
    if (!section) throw new Error(`Missing section "${key}"`)
    const [kind, count, offset, width = 1, scale = 1] = section
    const at = this.start + offset
    if (kind === 'b') return this.bytes.slice(at, at + count)
    if (kind === 'f') return new Float32Array(join(this.bytes, at, count, 4))
    const coded = new Uint16Array(join(this.bytes, at, count, 2))
    if (kind === 'u') {
      for (let i = width; i < count; i++) coded[i] += coded[i - width]
      return coded
    }
    const ints = columns(coded, width)
    if (scale === 'p') return matrices(ints)
    return Float32Array.from(ints, (v) => v / scale)
  }
}

/** Asks the app for files, a few at a time, and keeps the ones many clips share. */
export class Library {
  private readonly waiting = new Map<string, { done: (b: string) => void; failed: (e: Error) => void }>()
  private readonly files = new Map<string, Promise<unknown>>()

  constructor(private readonly ask: (keys: string[]) => void) {}

  /** The app's answer: base64, or null when there is no such file. */
  give(key: string, data: string | null) {
    const wait = this.waiting.get(key)
    this.waiting.delete(key)
    if (data === null) wait?.failed(new Error(`Missing file "${key}"`))
    else wait?.done(data)
  }

  clip(id: string, sex: Sex) {
    return this.fetch(`c/${id}-${sex}`).then((b) => new Asset<ClipHeader>(decode(b)))
  }

  rig(name: string) {
    return this.keep(`r/${name}`, (b) => new Asset<RigHeader>(decode(b)))
  }

  equipment(name: string) {
    return this.keep(`e/${name}`, (b) => new Asset(decode(b)))
  }

  skin(sex: Sex) {
    return this.keep(`skin-${sex}`, (b) => `data:image/webp;base64,${b}`)
  }

  private keep<T>(key: string, read: (data: string) => T): Promise<T> {
    let file = this.files.get(key) as Promise<T> | undefined
    if (!file) {
      file = this.fetch(key).then(read)
      file.catch(() => this.files.delete(key))
      this.files.set(key, file)
    }
    return file
  }

  private fetch(key: string) {
    return new Promise<string>((done, failed) => {
      const old = this.waiting.get(key)
      this.waiting.set(key, {
        done: (b) => (old?.done(b), done(b)),
        failed: (e) => (old?.failed(e), failed(e)),
      })
      if (!old) this.ask([key])
    })
  }
}

function decode(data: string) {
  const text = atob(data)
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i)
  return out
}
