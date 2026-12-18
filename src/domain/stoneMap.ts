/**
 * Where to draw stones on the schematic of the urinary system.
 *
 * The schematic is a front view in the anatomical position: the patient's
 * RIGHT side is on the viewer's LEFT. Points are in the schematic's own
 * coordinates (viewBox 0 0 300 380). A marker is drawn only as precisely as
 * the record allows: a known zone → its point; only the organ known →
 * the organ's centre, marked as "place not specified"; side or organ
 * unknown → not drawn at all, listed separately.
 */
import type { BodySide, Stone, StoneLocation, StoneSite, StoneZone } from '@/types/health';

export const MAP_WIDTH = 300;
export const MAP_HEIGHT = 380;

export interface MapPoint {
  x: number;
  y: number;
}

export type MapOrgan = 'right-kidney' | 'left-kidney' | 'right-ureter' | 'left-ureter' | 'bladder' | 'urethra';

export type UnplacedReason = 'no-site' | 'no-side' | 'other-site';

export type Placement =
  | { kind: 'placed'; organ: MapOrgan; precision: 'zone' | 'organ'; point: MapPoint }
  | { kind: 'unplaced'; reason: UnplacedReason };

/** Points for the patient's RIGHT side; the left side is mirrored. */
const RIGHT_ZONE_POINTS: Record<StoneZone, MapPoint> = {
  'upper-calyx': { x: 82, y: 62 },
  'middle-calyx': { x: 70, y: 100 },
  'lower-calyx': { x: 82, y: 138 },
  pelvis: { x: 104, y: 104 },
  'pelviureteric-junction': { x: 118, y: 126 },
  upper: { x: 121, y: 168 },
  middle: { x: 124, y: 214 },
  lower: { x: 130, y: 256 },
  'ureterovesical-junction': { x: 136, y: 284 },
};

const RIGHT_ORGAN_CENTRES = {
  kidney: { x: 85, y: 100 },
  ureter: { x: 124, y: 214 },
};

export const BLADDER_POINT: MapPoint = { x: 150, y: 312 };
export const URETHRA_POINT: MapPoint = { x: 150, y: 356 };

export const mirror = (p: MapPoint): MapPoint => ({ x: MAP_WIDTH - p.x, y: p.y });

const forSide = (p: MapPoint, side: BodySide) => (side === 'right' ? p : mirror(p));

/** True when the point is drawn on the viewer's left half (the patient's right). */
export const isOnViewerLeft = (p: MapPoint) => p.x < MAP_WIDTH / 2;

export function placeLocation(location: StoneLocation): Placement {
  const site: StoneSite | undefined = location.site;
  if (site === undefined) return { kind: 'unplaced', reason: 'no-site' };
  if (site === 'other') return { kind: 'unplaced', reason: 'other-site' };
  if (site === 'bladder') return { kind: 'placed', organ: 'bladder', precision: 'organ', point: BLADDER_POINT };
  if (site === 'urethra') return { kind: 'placed', organ: 'urethra', precision: 'organ', point: URETHRA_POINT };

  const side = location.side;
  if (!side) return { kind: 'unplaced', reason: 'no-side' };
  const organ = `${side}-${site}` as MapOrgan;
  const zone = location.zone;
  if (zone && zone in RIGHT_ZONE_POINTS) {
    const isKidneyZone = ['upper-calyx', 'middle-calyx', 'lower-calyx', 'pelvis', 'pelviureteric-junction'].includes(zone);
    if (isKidneyZone === (site === 'kidney')) {
      return { kind: 'placed', organ, precision: 'zone', point: forSide(RIGHT_ZONE_POINTS[zone], side) };
    }
  }
  return { kind: 'placed', organ, precision: 'organ', point: forSide(RIGHT_ORGAN_CENTRES[site], side) };
}

export interface MapMarker {
  stone: Stone;
  /** 1-based number shown in the marker and in the text list. */
  number: number;
  placement: Placement;
  /** Final point after spreading markers that share a spot. */
  point?: MapPoint;
}

const SPREAD = 16;

/**
 * Numbers stones in the given order and spreads markers that share a point,
 * so that each stays visible and tappable.
 */
export function buildMarkers(stones: readonly Stone[], locationOf: (s: Stone) => StoneLocation = (s) => s.location): MapMarker[] {
  const used = new Map<string, number>();
  return stones.map((stone, index) => {
    const placement = placeLocation(locationOf(stone));
    if (placement.kind !== 'placed') return { stone, number: index + 1, placement };
    const key = `${placement.point.x}:${placement.point.y}`;
    const count = used.get(key) ?? 0;
    used.set(key, count + 1);
    // 0, +1, -1, +2, -2 … steps sideways, staying in the organ's column.
    const step = count === 0 ? 0 : (count % 2 === 1 ? 1 : -1) * Math.ceil(count / 2);
    return {
      stone,
      number: index + 1,
      placement,
      point: { x: placement.point.x + step * SPREAD, y: placement.point.y + (count === 0 ? 0 : 4) },
    };
  });
}
