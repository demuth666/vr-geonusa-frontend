import { describe, expect, it } from 'vitest';
import type { PanoramaNode } from '@/types/api';
import { resolveDirectionalTargets } from './direction';

function makeNode(overrides: Partial<PanoramaNode> = {}): PanoramaNode {
  return {
    id: 'n2',
    heritage_site_id: 'site-1',
    name: 'Tengah',
    image_url: '/panorama/n2.jpg',
    initial_yaw: 0,
    initial_pitch: 0,
    hotspots: [],
    ...overrides,
  };
}

describe('resolveDirectionalTargets', () => {
  it('memetakan hotspot 4 arah sesuai kuadran yaw relatif kamera', () => {
    const node = makeNode({
      hotspots: [
        { id: 'h-fwd', target_node_id: 'n-fwd', yaw: 10, pitch: 0, label: 'Depan' },
        { id: 'h-right', target_node_id: 'n-right', yaw: 95, pitch: 0, label: 'Kanan' },
        { id: 'h-back', target_node_id: 'n-back', yaw: 175, pitch: 0, label: 'Belakang' },
        { id: 'h-left', target_node_id: 'n-left', yaw: -85, pitch: 0, label: 'Kiri' },
      ],
    });

    const atZero = resolveDirectionalTargets({ node, povYaw: 0 });
    expect(atZero.forward).toEqual({ nodeId: 'n-fwd', label: 'Depan' });
    expect(atZero.right).toEqual({ nodeId: 'n-right', label: 'Kanan' });
    expect(atZero.backward).toEqual({ nodeId: 'n-back', label: 'Belakang' });
    expect(atZero.left).toEqual({ nodeId: 'n-left', label: 'Kiri' });

    // Jika kamera menoleh ke kanan (yaw = +90°), hotspot "Kanan" menjadi Maju.
    const turnedRight = resolveDirectionalTargets({ node, povYaw: 90 });
    expect(turnedRight.forward?.nodeId).toBe('n-right');
    expect(turnedRight.right?.nodeId).toBe('n-back');
    expect(turnedRight.backward?.nodeId).toBe('n-left');
    expect(turnedRight.left?.nodeId).toBe('n-fwd');
  });

  it('memilih hotspot terdekat ke pusat kuadran jika ada beberapa hotspot di arah yang sama', () => {
    const node = makeNode({
      hotspots: [
        { id: 'h-edge', target_node_id: 'n-edge', yaw: 40, pitch: 0, label: 'Serong' },
        { id: 'h-center', target_node_id: 'n-center', yaw: 5, pitch: 0, label: 'Lurus' },
      ],
    });

    const res = resolveDirectionalTargets({ node, povYaw: 0 });
    expect(res.forward?.nodeId).toBe('n-center');
  });

  it('tidak mengarang tujuan ke arah yang tidak memiliki hotspot dari backend', () => {
    const node = makeNode({
      id: 'n1',
      hotspots: [{ id: 'h1', target_node_id: 'n2', yaw: 90, pitch: 0, label: 'Kembali' }],
    });

    const res = resolveDirectionalTargets({ node, povYaw: 0 });
    expect(res.right).toEqual({ nodeId: 'n2', label: 'Kembali' });
    expect(res.forward).toBeNull();
    expect(res.backward).toBeNull();
    expect(res.left).toBeNull();
  });
});
