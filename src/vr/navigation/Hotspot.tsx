import type { PanoramaHotspot } from '@/types/api';
import { hotspotPosition, hotspotRotation } from './position';

/**
 * Hotspot navigasi antar panorama node — tampilan ring cyan.
 * Posisi SELALU dihitung dari yaw/pitch yang dikirim backend (PRD #25, #26).
 * Tenang saat diam dan membesar halus saat disentuh kursor/gaze agar nyaman di mata.
 */
export default function Hotspot({
  hotspot,
  onActivate,
}: {
  hotspot: PanoramaHotspot;
  onActivate: (targetNodeId: string) => void;
}) {
  return (
    <a-ring
      class="clickable tour-hotspot-ring"
      position={hotspotPosition(hotspot.yaw, hotspot.pitch)}
      rotation={hotspotRotation(hotspot.yaw, hotspot.pitch)}
      radius-inner="0.26"
      radius-outer="0.36"
      color="#00e5ff"
      opacity="0.82"
      side="double"
      animation__hover="property: scale; to: 1.12 1.12 1.12; dur: 180; startEvents: mouseenter"
      animation__leave="property: scale; to: 1 1 1; dur: 180; startEvents: mouseleave"
      onClick={() => onActivate(hotspot.target_node_id)}
    >
      <a-text value={hotspot.label} align="center" color="#ffffff" width="2.3" position="0 -0.56 0" />
    </a-ring>
  );
}
