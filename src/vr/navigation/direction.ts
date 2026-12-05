import type { PanoramaHotspot, PanoramaNode } from '@/types/api';
import { wrapYawDeg } from '@/vr/ml/povMatch';

export type NavDirection = 'forward' | 'backward' | 'left' | 'right';

export interface DirectionTarget {
  nodeId: string;
  label: string;
}

export type DirectionalTargets = Record<NavDirection, DirectionTarget | null>;

const QUADRANT_CENTERS: Record<NavDirection, number> = {
  forward: 0,
  right: 90,
  backward: 180,
  left: -90,
};

function classifyDelta(deltaDeg: number): { direction: NavDirection; errorDeg: number } {
  if (deltaDeg >= -45 && deltaDeg <= 45) {
    return { direction: 'forward', errorDeg: Math.abs(deltaDeg) };
  }
  if (deltaDeg > 45 && deltaDeg <= 135) {
    return { direction: 'right', errorDeg: Math.abs(deltaDeg - QUADRANT_CENTERS.right) };
  }
  if (deltaDeg >= -135 && deltaDeg < -45) {
    return { direction: 'left', errorDeg: Math.abs(deltaDeg - QUADRANT_CENTERS.left) };
  }
  return { direction: 'backward', errorDeg: 180 - Math.abs(deltaDeg) };
}

/**
 * Tentukan hotspot tujuan untuk 4 arah (Maju, Mundur, Kiri, Kanan) berdasarkan
 * tautan `PanoramaLink` dari backend relatif terhadap arah pandang kamera (`povYaw`).
 * Tidak pernah mengarang hotspot ke arah yang tidak punya tautan di backend.
 */
export function resolveDirectionalTargets(params: {
  node: PanoramaNode;
  povYaw: number;
}): DirectionalTargets {
  const { node, povYaw } = params;

  const bestHotspot: Partial<Record<NavDirection, { hotspot: PanoramaHotspot; errorDeg: number }>> =
    {};

  for (const hotspot of node.hotspots) {
    if (!hotspot.target_node_id || hotspot.target_node_id === node.id) continue;
    const delta = wrapYawDeg(hotspot.yaw - povYaw);
    const { direction, errorDeg } = classifyDelta(delta);
    const current = bestHotspot[direction];
    if (!current || errorDeg < current.errorDeg) {
      bestHotspot[direction] = { hotspot, errorDeg };
    }
  }

  return {
    forward: bestHotspot.forward
      ? {
          nodeId: bestHotspot.forward.hotspot.target_node_id,
          label: bestHotspot.forward.hotspot.label,
        }
      : null,
    backward: bestHotspot.backward
      ? {
          nodeId: bestHotspot.backward.hotspot.target_node_id,
          label: bestHotspot.backward.hotspot.label,
        }
      : null,
    left: bestHotspot.left
      ? {
          nodeId: bestHotspot.left.hotspot.target_node_id,
          label: bestHotspot.left.hotspot.label,
        }
      : null,
    right: bestHotspot.right
      ? {
          nodeId: bestHotspot.right.hotspot.target_node_id,
          label: bestHotspot.right.hotspot.label,
        }
      : null,
  };
}
