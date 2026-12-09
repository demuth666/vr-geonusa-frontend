import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import type { PanoramaNode } from '@/types/api';

vi.unmock('@/vr/panorama/PanoramaScene');
vi.mock('aframe', () => ({}));

import PanoramaScene from './PanoramaScene';

const NODE_1: PanoramaNode = {
  id: 'node-1',
  heritage_site_id: 'site-borobudur',
  name: 'Halaman Timur',
  image_url: '/images/node-1.jpg',
  initial_yaw: 15,
  initial_pitch: 0,
  hotspots: [
    {
      id: 'hs-1',
      label: 'Maju',
      target_node_id: 'node-2',
      yaw: 0,
      pitch: 0,
    },
  ],
  geometry_hints: [],
};

const NODE_2: PanoramaNode = {
  id: 'node-2',
  heritage_site_id: 'site-borobudur',
  name: 'Teras Arupadhatu',
  image_url: '/images/node-2.jpg',
  initial_yaw: 45,
  initial_pitch: 5,
  hotspots: [
    {
      id: 'hs-2',
      label: 'Kembali',
      target_node_id: 'node-1',
      yaw: 180,
      pitch: 0,
    },
  ],
  geometry_hints: [],
};

describe('PanoramaScene WebXR controller support', () => {
  it('mounts left and right WebXR laser controllers targeting .clickable objects', () => {
    const { container } = render(<PanoramaScene node={NODE_1} onNavigate={() => {}} />);

    const leftController = container.querySelector('[laser-controls*="hand: left"]');
    const rightController = container.querySelector('[laser-controls*="hand: right"]');

    expect(leftController).not.toBeNull();
    expect(rightController).not.toBeNull();
    expect(leftController?.getAttribute('raycaster')).toContain('objects: .clickable');
    expect(rightController?.getAttribute('raycaster')).toContain('objects: .clickable');
  });

  it('disables gaze fuse cursor once a VR controller connects, and re-enables fallback if disconnected', () => {
    const { container } = render(<PanoramaScene node={NODE_1} onNavigate={() => {}} />);
    const scene = container.querySelector('a-scene')!;
    const rightController = container.querySelector('[laser-controls*="hand: right"]')!;

    act(() => {
      scene.dispatchEvent(new Event('enter-vr'));
    });

    // Without tracked controller connected yet, headset-only gaze fallback is enabled.
    const cursorBefore = container.querySelector('a-cursor')!;
    expect(cursorBefore.getAttribute('fuse')).toBe('true');

    // Once a VR controller connects (e.g. Meta Quest 2 Touch controller), gaze fuse disables & hides.
    act(() => {
      rightController.dispatchEvent(
        new CustomEvent('controllerconnected', { bubbles: true, detail: { name: 'meta-touch-controls' } })
      );
    });

    const cursorWithController = container.querySelector('a-cursor')!;
    expect(cursorWithController.getAttribute('fuse')).toBe('false');
    expect(cursorWithController.getAttribute('visible')).toBe('false');

    // If all controllers disconnect while still in VR, gaze fallback returns.
    act(() => {
      rightController.dispatchEvent(
        new CustomEvent('controllerdisconnected', { bubbles: true, detail: { name: 'meta-touch-controls' } })
      );
    });

    const cursorAfterDisconnect = container.querySelector('a-cursor')!;
    expect(cursorAfterDisconnect.getAttribute('fuse')).toBe('true');
    expect(cursorAfterDisconnect.getAttribute('visible')).toBe('true');
  });

  it('provides a solid clickable hit-target inside the hotspot ring and activates on A-Frame click event', () => {
    const onNavigate = vi.fn();
    const { container } = render(<PanoramaScene node={NODE_1} onNavigate={onNavigate} />);

    // Solid circular hit area prevents thin VR laser rays from passing through the hollow a-ring center.
    const hitTarget = container.querySelector('a-circle.clickable');
    expect(hitTarget).not.toBeNull();

    // A-Frame cursor/laser-controls dispatches a bubbling CustomEvent('click').
    act(() => {
      hitTarget!.dispatchEvent(new CustomEvent('click', { bubbles: true }));
    });

    expect(onNavigate).toHaveBeenCalledWith('node-2');
  });

  it('keeps the same <a-scene> instance mounted across panorama node changes so WebXR session does not exit', () => {
    const { container, rerender } = render(<PanoramaScene node={NODE_1} onNavigate={() => {}} />);
    const initialScene = container.querySelector('a-scene')!;

    act(() => {
      initialScene.dispatchEvent(new Event('enter-vr'));
    });

    rerender(<PanoramaScene node={NODE_2} onNavigate={() => {}} />);

    const nextScene = container.querySelector('a-scene')!;
    expect(nextScene).toBe(initialScene);

    const sky = container.querySelector('a-sky')!;
    expect(sky.getAttribute('data-node-id')).toBe('node-2');
    expect(sky.getAttribute('src')).toBe('/images/node-2.jpg');
  });

  it('snap-turns the camera rig on controller thumbstick flicks and requires neutral reset before next snap', () => {
    const { container } = render(<PanoramaScene node={NODE_1} onNavigate={() => {}} />);
    const rig = container.querySelector('#camera-rig')!;
    const rightController = container.querySelector('[laser-controls*="hand: right"]')!;

    expect(rig).not.toBeNull();
    expect(rig.getAttribute('rotation')).toBe('0 15 0');

    // Flick right -> rotates rig yaw by -30 deg (look right).
    act(() => {
      rightController.dispatchEvent(
        new CustomEvent('thumbstickmoved', { bubbles: true, detail: { x: 0.85, y: 0 } })
      );
    });
    expect(rig.getAttribute('rotation')).toBe('0 -15 0');

    // Holding right without returning to neutral should not repeat continuously.
    act(() => {
      rightController.dispatchEvent(
        new CustomEvent('thumbstickmoved', { bubbles: true, detail: { x: 0.9, y: 0 } })
      );
    });
    expect(rig.getAttribute('rotation')).toBe('0 -15 0');

    // Return to neutral, then flick left -> rotates rig yaw by +30 deg (back to 15).
    act(() => {
      rightController.dispatchEvent(
        new CustomEvent('thumbstickmoved', { bubbles: true, detail: { x: 0.05, y: 0 } })
      );
      rightController.dispatchEvent(
        new CustomEvent('thumbstickmoved', { bubbles: true, detail: { x: -0.85, y: 0 } })
      );
    });
    expect(rig.getAttribute('rotation')).toBe('0 15 0');

    // Verify native click on hotspot still fires normally too.
    const onNavigate = vi.fn();
    const { container: c2 } = render(<PanoramaScene node={NODE_1} onNavigate={onNavigate} />);
    const ring = c2.querySelector('.clickable');
    if (ring) fireEvent.click(ring);
    expect(onNavigate).toHaveBeenCalledWith('node-2');
  });
});
