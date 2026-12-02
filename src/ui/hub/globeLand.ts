import { BufferAttribute, Color, IcosahedronGeometry, Vector3, type BufferGeometry } from 'three';

/** A smooth pseudo-random field over 3D space: value noise on a hashed lattice, -1 to 1. */
function hash(x: number, y: number, z: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h & 0xffff) / 0x7fff - 1;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise(x: number, y: number, z: number, seed = 1): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const fz = smooth(z - iz);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const corner = (dx: number, dy: number, dz: number) => hash(ix + dx, iy + dy, iz + dz, seed);
  return lerp(
    lerp(
      lerp(corner(0, 0, 0), corner(1, 0, 0), fx),
      lerp(corner(0, 1, 0), corner(1, 1, 0), fx),
      fy,
    ),
    lerp(
      lerp(corner(0, 0, 1), corner(1, 0, 1), fx),
      lerp(corner(0, 1, 1), corner(1, 1, 1), fx),
      fy,
    ),
    fz,
  );
}

function fbm(p: Vector3, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  for (let o = 0; o < 4; o++) {
    sum += amp * valueNoise(p.x * f, p.y * f, p.z * f, seed + o);
    amp *= 0.5;
    f *= 2.1;
  }
  return sum;
}

/** A direction on the globe from longitude and latitude, as the globe's markers place them. */
export function direction(lon: number, lat: number): Vector3 {
  return new Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
}

/**
 * How high the land is at a direction: above 0 is land. Noise makes the continents, and every
 * place on the globe raises an island under itself, so each sits on land of its own.
 */
export function landHeight(dir: Vector3, places: readonly Vector3[]): number {
  let h = fbm(dir.clone().multiplyScalar(1.5), 7) * 1.25 - 0.06;
  for (const p of places) {
    const near = dir.dot(p); // 1 at the place
    h += 0.42 * Math.max(0, (near - 0.93) / 0.07);
  }
  return h;
}

const DEEP = new Color('#1f4f86');
const SEA = new Color('#2f6fae');
const SHALLOW = new Color('#5aa8c8');
const SAND = new Color('#e4d29a');
const GRASS = new Color('#5f9a46');
const FOREST = new Color('#3c7436');
const HILL = new Color('#8a7a5a');
const SNOW = new Color('#f2f6fa');

/**
 * The globe's surface: an icosphere with raised, coloured land (beaches, grass, forests, hills),
 * the sea shading from deep water to shallows by the coasts, and ice at both poles.
 */
export function globeGeometry(
  radius: number,
  places: readonly Vector3[],
  detail = 30,
): BufferGeometry {
  const geometry = new IcosahedronGeometry(radius, detail);
  const position = geometry.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  const dir = new Vector3();
  const colour = new Color();
  for (let i = 0; i < position.count; i++) {
    dir.fromBufferAttribute(position, i).normalize();
    const h = landHeight(dir, places);
    const polar = Math.abs(dir.y) + 0.06 * fbm(dir.clone().multiplyScalar(5), 3);
    let lift = 0;
    if (polar > 0.88) {
      colour.copy(SNOW);
      lift = 0.02;
    } else if (h > 0) {
      const t = Math.min(1, h / 0.35);
      if (t < 0.06) colour.copy(SAND);
      else if (t < 0.55)
        colour
          .copy(GRASS)
          .lerp(FOREST, Math.max(0, Math.min(1, fbm(dir.clone().multiplyScalar(3), 5) * 2 + 0.5)));
      else {
        // Hills only where the land itself is high: the islands raised under places stay green.
        const base = Math.min(1, Math.max(0, landHeight(dir, []) / 0.35));
        colour.copy(FOREST).lerp(HILL, Math.max(0, (base - 0.55) / 0.45));
      }
      lift = 0.015 + t * 0.07;
    } else {
      const d = Math.min(1, -h / 0.3);
      colour
        .copy(SHALLOW)
        .lerp(SEA, Math.min(1, d * 2.2))
        .lerp(DEEP, Math.max(0, d - 0.45) / 0.55);
    }
    const r = radius + lift;
    position.setXYZ(i, dir.x * r, dir.y * r, dir.z * r);
    colours[i * 3] = colour.r;
    colours[i * 3 + 1] = colour.g;
    colours[i * 3 + 2] = colour.b;
  }
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}
