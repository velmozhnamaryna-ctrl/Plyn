import { uk } from '@/i18n/uk';
import type { MapMarker } from '@/domain/stoneMap';

import { locationText } from './format';
import { RecordList } from './RecordList';

const m = uk.myHealth.map;

interface StoneMarkerListProps {
  markers: MapMarker[];
  titleOf: (marker: MapMarker) => string;
  detailOf?: (marker: MapMarker) => string | undefined;
  onPress?: (marker: MapMarker) => void;
}

/**
 * The text version of the map: the same numbers as the markers, the place as
 * entered and why a record has no marker. Screen readers use this list.
 */
export function StoneMarkerList({ markers, titleOf, detailOf, onPress }: StoneMarkerListProps) {
  return (
    <RecordList
      items={markers.map((mk) => {
        const p = mk.placement;
        const place = locationText(mk.stone.location);
        const extra =
          p.kind === 'unplaced'
            ? `${m.unplacedTitle}: ${m.unplacedReason[p.reason]}`
            : p.precision === 'organ' && mk.stone.location.site !== 'bladder' && mk.stone.location.site !== 'urethra'
              ? m.approximate
              : undefined;
        return {
          key: String(mk.stone.id),
          title: `${mk.number}. ${titleOf(mk)}`,
          lines: [place, extra, detailOf?.(mk)],
          onPress: onPress ? () => onPress(mk) : undefined,
        };
      })}
    />
  );
}
