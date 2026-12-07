import type { LevelDefinition } from '../game/world/levelTypes';

interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

/**
 * A small drawing of a field from above, for the challenges' map picker: its ground, raised
 * ground, water and walls, the kiln, and where its Sunshards lie. Drawn from the field's own
 * layout, so every field (the daily one too) has its picture.
 */
export function FieldSketch({ level }: { level: LevelDefinition }) {
  const { width, depth } = level;
  const cave = level.theme === 'cave';
  const box = (b: Rect, fill: string, key: string) => (
    <rect key={key} x={b.x - b.w / 2} y={b.z - b.d / 2} width={b.w} height={b.d} fill={fill} />
  );
  const dot = Math.max(width, depth) / 60;
  return (
    <svg
      className="field-sketch"
      viewBox={`${-width / 2} ${-depth / 2} ${width} ${depth}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <rect
        x={-width / 2}
        y={-depth / 2}
        width={width}
        height={depth}
        fill={cave ? '#464a60' : '#2f5530'}
      />
      {(level.plateaus ?? []).map((plateau, i) => box(plateau, '#6f9a52', `p${i}`))}
      {(level.ramps ?? []).map((ramp, i) => box(ramp, '#b8ac90', `r${i}`))}
      {(level.lakes ?? []).map((lake, i) => box(lake, cave ? '#14141e' : '#3d86b0', `l${i}`))}
      {(level.water ?? []).map((water, i) => box(water, cave ? '#14141e' : '#3d86b0', `w${i}`))}
      {level.obstacles.map((wall, i) => box(wall, cave ? '#22242f' : '#8a8f98', `o${i}`))}
      {level.treasures.map((shard) => (
        <circle key={shard.id} cx={shard.x} cy={shard.z} r={dot * 1.2} fill="#ffe27a" />
      ))}
      <circle cx={level.kiln.x} cy={level.kiln.z} r={dot * 2} fill="#ffb347" />
    </svg>
  );
}
