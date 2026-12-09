import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import type { PanoramaNode } from '@/types/api';

vi.unmock('@/vr/panorama/PanoramaScene');
vi.mock('aframe', () => ({}));

import PanoramaScene from './PanoramaScene';
import { syncRigLocalAnchorToCamera, syncWorldAnchorToCamera } from './vrCameraAnchor';
import { CAMERA_EYE_HEIGHT } from '@/vr/navigation/position';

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

const NODE_WITH_HINTS: PanoramaNode = {
  ...NODE_1,
  geometry_hints: [
    {
      id: 'hint-stupa',
      class_key: 'setengah_bola',
      confidence: 0.92,
      yaw: 0,
      pitch: 10,
      width_deg: 12,
      height_deg: 12,
      geometry_shape: {
        id: 'shape-hemisphere',
        name: 'Setengah Bola',
        slug: 'setengah-bola',
        description: 'Setengah permukaan bola.',
      },
      heritage_object_id: 'obj-stupa',
      heritage_object_name: 'Stupa Berlubang',
      semantics: 'didekati sebagai',
    },
  ],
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

  it('shows 3D Exit VR button only in VR mode and calls scene.exitVR() on click or B/Y controller press', () => {
    const { container } = render(<PanoramaScene node={NODE_1} onNavigate={() => {}} />);
    const scene = container.querySelector('a-scene')!;
    const exitVR = vi.fn().mockResolvedValue(undefined);
    scene.exitVR = exitVR;
    const rightController = container.querySelector('[laser-controls*="hand: right"]')!;
    const leftController = container.querySelector('[laser-controls*="hand: left"]')!;

    // Hidden before entering VR; B/Y press outside VR should not call exitVR.
    expect(container.querySelector('#vr-exit-btn')).toBeNull();
    act(() => {
      rightController.dispatchEvent(new CustomEvent('bbuttondown', { bubbles: true }));
    });
    expect(exitVR).not.toHaveBeenCalled();

    // Enter VR -> 3D Exit button appears and is clickable.
    act(() => {
      scene.dispatchEvent(new Event('enter-vr'));
    });
    const exitBtn = container.querySelector('#vr-exit-btn');
    expect(exitBtn).not.toBeNull();
    expect(exitBtn?.getAttribute('class')).toContain('clickable');

    act(() => {
      exitBtn!.dispatchEvent(new CustomEvent('click', { bubbles: true }));
    });
    expect(exitVR).toHaveBeenCalledTimes(1);

    // Controller B (right) and Y (left) shortcuts also exit VR while active.
    act(() => {
      rightController.dispatchEvent(new CustomEvent('bbuttondown', { bubbles: true }));
      leftController.dispatchEvent(new CustomEvent('ybuttondown', { bubbles: true }));
    });
    expect(exitVR).toHaveBeenCalledTimes(3);

    // Exit VR -> 3D Exit button unmounts.
    act(() => {
      scene.dispatchEvent(new Event('exit-vr'));
    });
    expect(container.querySelector('#vr-exit-btn')).toBeNull();
  });

  it('keeps geometry hints visible in VR mode, mounted under world camera anchor, and scaled to VR radius to prevent parallax', () => {
    const { container } = render(<PanoramaScene node={NODE_WITH_HINTS} onNavigate={() => {}} showHints />);
    const scene = container.querySelector('a-scene')!;
    const anchor = container.querySelector('#panorama-hints-anchor')!;

    expect(anchor).not.toBeNull();
    expect(anchor.getAttribute('vr-camera-anchor')).toBe('mode: world');
    expect(anchor.getAttribute('position')).toBe(`0 ${CAMERA_EYE_HEIGHT} 0`);

    const hintEntityDesktop = anchor.querySelector('a-entity')!;
    expect(hintEntityDesktop.getAttribute('visible')).toBe('true');
    expect(hintEntityDesktop.getAttribute('scale')).toBe('1 1 1');
    expect(hintEntityDesktop.getAttribute('position')).toBe('0.00 0.80 -4.53');

    // Entering VR keeps hints visible and pushes them to 18m with proportional scale.
    act(() => {
      scene.dispatchEvent(new Event('enter-vr'));
    });
    const hintEntityVr = anchor.querySelector('a-entity')!;
    expect(hintEntityVr.getAttribute('visible')).toBe('true');
    expect(hintEntityVr.getAttribute('scale')).toBe('3.913 3.913 3.913');
    expect(hintEntityVr.getAttribute('position')).toBe('0.00 3.13 -17.73');
  });

  it('syncs world and rig-local anchors to live WebXR camera position without parallax drift', () => {
    const setWorld = vi.fn();
    const worldAnchor = { object3D: { position: { x: 0, y: 0, z: 0, set: setWorld } } };

    // Non-VR desktop: pinned to standard eye height (0, 1.6, 0).
    syncWorldAnchorToCamera(worldAnchor, { is: () => false });
    expect(setWorld).toHaveBeenLastCalledWith(0, CAMERA_EYE_HEIGHT, 0);

    // VR mode (e.g. seated at y=1.12m and offset in X/Z): follows live headset world position.
    const matrixWorld = new Array(16).fill(0);
    matrixWorld[12] = 0.35;
    matrixWorld[13] = 1.12;
    matrixWorld[14] = -0.24;
    syncWorldAnchorToCamera(worldAnchor, {
      is: (state) => state === 'vr-mode',
      camera: { matrixWorld: { elements: matrixWorld } },
    });
    expect(setWorld).toHaveBeenLastCalledWith(0.35, 1.12, -0.24);

    // Rig-local anchor (Exit VR button) follows camera local position inside #camera-rig.
    const setLocal = vi.fn();
    const rigAnchor = { object3D: { position: { x: 0, y: 0, z: 0, set: setLocal } } };
    const cameraEl = { object3D: { position: { x: -0.1, y: 1.05, z: 0.2, set: vi.fn() } } };
    syncRigLocalAnchorToCamera(rigAnchor, cameraEl);
    expect(setLocal).toHaveBeenLastCalledWith(-0.1, 1.05, 0.2);
  });
});
