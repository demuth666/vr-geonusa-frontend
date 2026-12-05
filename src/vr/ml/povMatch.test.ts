import { describe, expect, it } from 'vitest';
import type { PanoramaGeometryHint } from '@/types/api';
import { angularDistanceDeg, findMatchingGeometryHint, povFromCameraRotation } from './povMatch';
import { hintBoxDimensions, hintBoxPosition, hintBoxRotation } from '@/vr/navigation/position';

function makeHint(overrides: Partial<PanoramaGeometryHint>): PanoramaGeometryHint {
  return {
    id: '1',
    class_key: 'kubus',
    confidence: 0.8,
    yaw: 0,
    pitch: 0,
    width_deg: 12,
    height_deg: 12,
    geometry_shape: {
      id: '4',
      name: 'Kubus',
      slug: 'kubus',
      description: 'Enam sisi persegi.',
    },
    heritage_object_id: null,
    heritage_object_name: null,
    semantics: null,
    ...overrides,
  };
}

describe('POV geometry hint matching', () => {
  it('converts A-Frame camera rotation into world yaw/pitch', () => {
    expect(povFromCameraRotation(-10, -90)).toEqual({ yaw: 90, pitch: -10 });
    expect(povFromCameraRotation(15, 270)).toEqual({ yaw: 90, pitch: 15 });
  });

  it('matches hints across the +-180 wrap seam and skips dismissed hints', () => {
    const hints = [
      makeHint({ id: '1', yaw: 175, pitch: 0, confidence: 0.72 }),
      makeHint({ id: '2', yaw: 40, pitch: 0, confidence: 0.95 }),
    ];

    expect(angularDistanceDeg(175, 0, -175, 0)).toBeCloseTo(10, 1);
    expect(findMatchingGeometryHint(hints, -175, 2, new Set())?.id).toBe('1');
    expect(findMatchingGeometryHint(hints, -175, 2, new Set(['1']))).toBeNull();
    expect(findMatchingGeometryHint(hints, 10, 0, new Set())).toBeNull();
  });
});

describe('hintBox positioning and dimensions', () => {
  it('anchors hint boxes around A-Frame camera eye height and faces camera', () => {
    expect(hintBoxPosition(0, 0, 4.6)).toBe('0.00 1.60 -4.60');
    expect(hintBoxRotation(30, 15)).toBe('-15 -30 0');
  });

  it('converts angular dimensions to clamped meter sizes on the panorama sphere', () => {
    expect(hintBoxDimensions(null, null)).toEqual({ width: 0.967, height: 0.967 });
    const wide = hintBoxDimensions(24, 10);
    expect(wide.width).toBeGreaterThan(wide.height);
    expect(hintBoxDimensions(1, 90)).toEqual(hintBoxDimensions(4, 45));
  });
});
