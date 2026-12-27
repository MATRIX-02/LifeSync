import type { Skin } from './skin'

/**
 * How strongly each vertex of the seamless skin takes the muscle colour, from 0 to 1.
 * `opacity` has one number per muscle of the clip. `selected` is 0 for all muscles.
 */
export function paintMuscles(skin: Skin, opacity: number[], selected = 0) {
  const { triangles } = skin
  const count = skin.points.length / 3
  const weights = new Float32Array(count)
  const share = new Float32Array(count)
  let start = 0
  skin.clip.header.counts.forEach((size, group) => {
    const visible = group > 0 && (selected === 0 || selected === group)
    const t = Math.min(1, Math.max(0, (visible ? (opacity[group - 1] ?? 0) : 0) / 0.8))
    // The shader fades with smoothstep. This is its inverse.
    const level = t === 0 ? 0 : 0.5 - Math.sin(Math.asin(1 - 2 * t) / 3)
    for (let i = start; i < start + size; i++) {
      weights[triangles[i]] += level
      share[triangles[i]]++
    }
    start += size
  })
  for (let i = 0; i < count; i++) {
    share[i] = 1 / Math.max(1, share[i])
    weights[i] *= share[i]
  }
  // Spread along the skin only, so that a hand on the chest does not pick up its colour.
  const next = new Float32Array(count)
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < triangles.length; i += 3) {
      const sum = (weights[triangles[i]] + weights[triangles[i + 1]] + weights[triangles[i + 2]]) / 3
      for (let j = 0; j < 3; j++) next[triangles[i + j]] += sum
    }
    for (let i = 0; i < count; i++) weights[i] = next[i] * share[i]
    next.fill(0)
  }
  return weights
}

/** Fades out from the marked spot of a mistake, measured along the skin of the current pose. */
export function paintSpot(skin: Skin, region: string, radius: number) {
  const { points: p, triangles, clip } = skin
  const count = p.length / 3
  const distance = new Float32Array(count).fill(Infinity)
  let frontier: number[] = []
  for (const side of ['L', 'R']) {
    if (clip.has(region + side)) frontier.push(...clip.array(region + side, Uint16Array))
  }
  if (!frontier.length) return null
  for (const i of frontier) distance[i] = 0
  const edges = Array.from({ length: count }, (): number[] => [])
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.subarray(i, i + 3)
    edges[a].push(b)
    edges[b].push(c)
    edges[c].push(a)
  }
  while (frontier.length) {
    const next: number[] = []
    for (const a of frontier) {
      for (const b of edges[a]) {
        const d = distance[a] + Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2])
        if (d < radius && d < distance[b]) {
          distance[b] = d
          next.push(b)
        }
      }
    }
    frontier = next
  }
  return distance.map((d) => Math.max(0, 1 - d / radius))
}

/**
 * Colour and strength for every vertex of the seamless skin, from one colour per
 * muscle of the whole body. `muscle` has the muscle number of every triangle of the rig.
 */
export function paintBody(
  count: number,
  triangles: Uint16Array,
  muscle: Uint8Array,
  colors: (readonly [number, number, number, number] | null)[],
) {
  // Red, green and blue are weighted by strength, so an unused muscle never tints its neighbour.
  let now = new Float32Array(count * 4)
  let next = new Float32Array(count * 4)
  const share = new Float32Array(count)
  for (let f = 0; f < muscle.length; f++) {
    const color = muscle[f] ? colors[muscle[f] - 1] : null
    for (let j = 0; j < 3; j++) {
      const v = triangles[3 * f + j]
      share[v]++
      if (!color) continue
      for (let c = 0; c < 3; c++) now[4 * v + c] += color[c] * color[3]
      now[4 * v + 3] += color[3]
    }
  }
  for (let v = 0; v < count; v++) for (let c = 0; c < 4; c++) now[4 * v + c] /= Math.max(1, share[v])
  for (let pass = 0; pass < 4; pass++) {
    next.fill(0)
    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, d] = [4 * triangles[i], 4 * triangles[i + 1], 4 * triangles[i + 2]]
      for (let c = 0; c < 4; c++) {
        const sum = (now[a + c] + now[b + c] + now[d + c]) / 3
        next[a + c] += sum
        next[b + c] += sum
        next[d + c] += sum
      }
    }
    for (let v = 0; v < count; v++) for (let c = 0; c < 4; c++) next[4 * v + c] /= Math.max(1, share[v])
    ;[now, next] = [next, now]
  }
  for (let v = 0; v < count; v++) {
    const w = now[4 * v + 3]
    if (w > 0) for (let c = 0; c < 3; c++) now[4 * v + c] /= w
  }
  return now
}
