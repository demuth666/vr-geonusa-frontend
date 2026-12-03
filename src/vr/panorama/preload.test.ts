import { describe, expect, it } from 'vitest';
import { neighborNodeIds, preloadImage, preloadedImageUrls, releaseImagesExcept } from './preload';
import { MOCK_PANORAMA_NODES } from '@/api/mock/data';

describe('panorama preload (PRD #50)', () => {
  it('only direct neighbors from API hotspots, never all nodes', () => {
    expect(neighborNodeIds(MOCK_PANORAMA_NODES['node-1'])).toEqual(['node-2']);
    expect(neighborNodeIds(MOCK_PANORAMA_NODES['node-2']).sort()).toEqual(['node-1', 'node-3']);
  });

  it('sets anonymous CORS before loading images and releases non-neighbors', () => {
    const created: HTMLImageElement[] = [];
    const OriginalImage = globalThis.Image;
    globalThis.Image = class extends OriginalImage {
      constructor() {
        super();
        created.push(this);
      }
    } as typeof Image;

    try {
      preloadImage('http://127.0.0.1:9000/vr-geonusa-dev/a.jpg');
      preloadImage('/b.jpg');
      preloadImage('/c.jpg');
      expect(created.every((img) => img.crossOrigin === 'anonymous')).toBe(true);
      releaseImagesExcept(new Set(['/b.jpg']));
      expect(preloadedImageUrls()).toEqual(['/b.jpg']);
    } finally {
      globalThis.Image = OriginalImage;
    }
  });
});
