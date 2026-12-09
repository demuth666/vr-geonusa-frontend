import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import GeometryShapeOverlay from './GeometryShapeOverlay';
import type { PanoramaGeometryHint } from '@/types/api';

describe('GeometryShapeOverlay', () => {
  it('renders diagram image, definition, elements, prerequisites, formulas, variants, and symbols', () => {
    const hint: PanoramaGeometryHint = {
      id: '15',
      class_key: 'kerucut',
      confidence: 0.46,
      yaw: 10,
      pitch: 5,
      width_deg: 12,
      height_deg: 10,
      geometry_shape: {
        id: '3',
        name: 'Kerucut',
        slug: 'kerucut',
        description: 'Bangun ruang dengan alas lingkaran dan satu titik puncak.',
        diagram_image_url: '/images/geometry-shapes/kerucut.png',
        study_material: {
          diagram_caption: 'Kerucut · jari-jari r, tinggi t, garis pelukis s',
          definition:
            'Kerucut adalah bangun ruang yang dibatasi oleh alas berbentuk lingkaran dan satu sisi lengkung (selimut).',
          elements: {
            faces: 2,
            edges: 1,
            vertices: 1,
            vertices_label: 'titik puncak',
            summary: '2 · 1 · 1 (puncak)',
          },
          prerequisites: [
            {
              label: 'Garis pelukis (s)',
              explanation: 'Dihitung dengan teorema Pythagoras.',
              formula: 's = √(r² + t²)',
              latex: 's = \\sqrt{r^2 + t^2}',
            },
          ],
          surface_area: {
            explanation: 'Luas alas + luas selimut.',
            formula: 'L = πr² + πrs = πr(r + s)',
            latex: 'L = \\pi r^2 + \\pi r s = \\pi r(r + s)',
            short_formula: 'πr(r + s)',
            variants: [
              {
                label: 'Selimut kerucut',
                explanation: null,
                formula: 'L = πrs',
                latex: 'L = \\pi r s',
              },
            ],
          },
          volume: {
            explanation: 'Sepertiga volume tabung dengan alas dan tinggi yang sama.',
            formula: 'V = ⅓πr²t',
            latex: 'V = \\frac{1}{3}\\pi r^2 t',
            short_formula: '⅓πr²t',
          },
          symbols: [
            { symbol: 'r', meaning: 'jari-jari lingkaran alas' },
            { symbol: 's', meaning: 'garis pelukis' },
          ],
        },
      },
      heritage_object_id: null,
      heritage_object_name: null,
      semantics: null,
    };

    render(<GeometryShapeOverlay hint={hint} onClose={vi.fn()} />);

    const img = screen.getByRole('img', {
      name: 'Kerucut · jari-jari r, tinggi t, garis pelukis s',
    });
    expect(img.getAttribute('src')).toBe('/images/geometry-shapes/kerucut.png');
    expect(screen.getByText(/dibatasi oleh alas berbentuk lingkaran/)).toBeTruthy();
    expect(screen.getByText('Titik puncak')).toBeTruthy();
    expect(screen.getByText('Garis pelukis (s)')).toBeTruthy();
    expect(screen.getByText('s = √(r² + t²)')).toBeTruthy();
    expect(screen.getByText('L = πr² + πrs = πr(r + s)')).toBeTruthy();
    expect(screen.getByText('L = πrs')).toBeTruthy();
    expect(screen.getByText('V = ⅓πr²t')).toBeTruthy();
    expect(screen.getByText('jari-jari lingkaran alas')).toBeTruthy();
    expect(screen.getByText('garis pelukis')).toBeTruthy();
  });
});
