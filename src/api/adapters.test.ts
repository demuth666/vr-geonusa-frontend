import { describe, expect, it } from 'vitest';
import {
  mapAssessmentAttempt,
  mapExplorationProgress,
  mapHeritageArea,
  mapLearningActivityList,
  mapLearningMaterial,
  mapLearningSession,
  mapMlPrediction,
  mapPanoramaNode,
  mapSessionResult,
  normalizeMediaUrl,
} from './adapters';
import type {
  BackendAssessmentAttempt,
  BackendExplorationProgress,
  BackendHeritageArea,
  BackendLearningActivityList,
  BackendLearningMaterial,
  BackendLearningSession,
  BackendMlPrediction,
  BackendPanoramaNode,
  BackendCompletedSessionResult,
} from './backend-types';

describe('backend -> UI adapters', () => {
  it('maps a learning session and its current panorama node', () => {
    const session: BackendLearningSession = {
      id: 12,
      respondent_code: 'RSP-ABC123',
      phase: 'exploration',
      current_panorama_node: {
        id: 4,
        name: 'Stupa Induk',
        slug: 'stupa-induk',
        panorama_url: 'https://cdn.test/stupa.jpg',
      },
      created_at: '2026-11-09T00:00:00Z',
      updated_at: '2026-11-09T00:00:00Z',
      write_token: 'a'.repeat(64),
    };

    const mapped = mapLearningSession(session);

    expect(mapped.id).toBe('12');
    expect(mapped.current_panorama_node_id).toBe('4');
    expect(mapped.phase).toBe('exploration');
    expect(mapped.write_token).toBe('a'.repeat(64));
  });

  it('derives exploration percentage from required activity arrays and allows finishing anytime', () => {
    const progress: BackendExplorationProgress = {
      panorama_visits: [
        { panorama_node_id: 1, completed: true },
        { panorama_node_id: 2, completed: false },
      ],
      learning_materials: [{ heritage_object_id: 3, completed: true }],
      micro_quizzes: [{ quiz_id: 5, completed: false }],
      completed: false,
    };

    const mapped = mapExplorationProgress(progress);

    expect(mapped.percentage).toBe(50);
    expect(mapped.can_finish).toBe(true);
    expect(mapped.requirements.required_panorama_visited).toBe(false);
    expect(mapped.requirements.micro_quiz_completed).toBe(false);
  });

  it('maps area nodes, panorama links, and drops unresolved ML detections', () => {
    const area: BackendHeritageArea = {
      id: 1,
      name: 'Pelataran Utama',
      slug: 'pelataran-utama',
      description: null,
      panorama_nodes: [{ id: 7, name: 'Timur', slug: 'timur', panorama_url: 'https://cdn.test/7.jpg' }],
    };
    const node: BackendPanoramaNode = {
      id: 7,
      name: 'Timur',
      slug: 'timur',
      panorama_url: 'https://cdn.test/7.jpg',
      area: {
        id: 1,
        name: 'Pelataran Utama',
        slug: 'pelataran-utama',
        heritage_site: { id: 2, name: 'Borobudur', slug: 'borobudur' },
      },
      links: [
        {
          id: 9,
          label: 'Maju',
          yaw: 0,
          pitch: -6,
          target: { id: 8, name: 'Stupa', slug: 'stupa', panorama_url: 'https://cdn.test/8.jpg' },
        },
      ],
      annotations: [],
      geometry_hints: [
        {
          id: 11,
          class: 'kubus',
          confidence: 0.82,
          yaw: 15,
          pitch: -5,
          geometry_shape: {
            id: 4,
            name: 'Kubus',
            slug: 'kubus',
            description: 'Enam sisi persegi.',
          },
          heritage_mappings: [],
        },
      ],
    };
    const prediction: BackendMlPrediction = {
      model_version: 'dummy-v1',
      inference_ms: 10,
      total_latency_ms: 20,
      detections: [
        {
          class: 'setengah_bola',
          confidence: 0.95,
          bounding_box: [0, 0, 1, 1],
          geometry_shape: {
            id: 2,
            name: 'Setengah Bola',
            slug: 'setengah-bola',
            description: null,
          },
          heritage_mappings: [
            {
              heritage_object: { id: 3, name: 'Stupa', slug: 'stupa', description: null },
              semantics: 'didekati sebagai',
            },
          ],
        },
        {
          class: 'unknown',
          confidence: 0.4,
          bounding_box: [0, 0, 1, 1],
          geometry_shape: null,
          heritage_mappings: [],
        },
      ],
    };

    expect(mapHeritageArea(area).panorama_node_ids).toEqual(['7']);
    const mappedNode = mapPanoramaNode(node);
    expect(mappedNode.hotspots[0].target_node_id).toBe('8');
    expect(mappedNode.geometry_hints).toEqual([
      {
        id: '11',
        class_key: 'kubus',
        confidence: 0.82,
        yaw: 15,
        pitch: -5,
        width_deg: null,
        height_deg: null,
        geometry_shape: {
          id: '4',
          name: 'Kubus',
          slug: 'kubus',
          description: 'Enam sisi persegi.',
          diagram_image_url: null,
          study_material: null,
        },
        heritage_object_id: null,
        heritage_object_name: null,
        semantics: null,
      },
    ]);
    expect(mapMlPrediction(prediction).detections).toEqual([
      { heritage_object_id: '3', label: 'Stupa', confidence: 0.95 },
    ]);
  });

  it('maps only detections that resolve to heritage objects on the node', () => {
    const prediction: BackendMlPrediction = {
      model_version: 'geometry-yolo11s-v1',
      inference_ms: 745,
      total_latency_ms: 904,
      detections: [
        {
          class: 'limas_segiempat',
          confidence: 0.4899,
          bounding_box: [531, 421, 569, 472],
          geometry_shape: {
            id: 98,
            name: 'Limas Segi Empat',
            slug: 'limas-segiempat',
            description: null,
          },
          heritage_mappings: [],
        },
        {
          class: 'setengah_bola',
          confidence: 0.279,
          bounding_box: [1, 194, 246, 526],
          geometry_shape: {
            id: 93,
            name: 'Setengah Bola',
            slug: 'setengah-bola',
            description: null,
          },
          heritage_mappings: [
            {
              heritage_object: {
                id: 95,
                name: 'Stupa',
                slug: 'stupa',
                description: 'Elemen arsitektur Buddhis pada Candi Borobudur.',
              },
              semantics: 'didekati sebagai',
            },
          ],
        },
      ],
    };

    expect(mapMlPrediction(prediction).detections).toEqual([
      { heritage_object_id: '95', label: 'Stupa', confidence: 0.279 },
    ]);
  });

  it('maps learning material including the micro quiz id', () => {
    const material: BackendLearningMaterial = {
      heritage_object: { id: 3, name: 'Stupa', slug: 'stupa', description: 'Objek budaya' },
      geometry_mappings: [
        {
          semantics: 'didekati sebagai',
          micro_quiz_id: 90,
          geometry_shape: {
            id: 2,
            name: 'Setengah Bola',
            slug: 'setengah-bola',
            description: 'Kubah setengah bola.',
          },
          learning_objectives: [
            { id: 1, title: 'Tujuan', content: 'Mengenali setengah bola.', position: 1 },
          ],
        },
      ],
    };

    const mapped = mapLearningMaterial(material);

    expect(mapped.heritage_object_name).toBe('Stupa');
    expect(mapped.micro_quiz_id).toBe('90');
    expect(mapped.geometry.shape_name).toBe('Setengah Bola');
    expect(mapped.learning_objective).toBe('Mengenali setengah bola.');
  });

  it('restores draft assessment answers, media URLs, and position', () => {
    const attempt: BackendAssessmentAttempt = {
      id: 11,
      type: 'pretest',
      title: 'Pretest Kecerdasan Spasial',
      status: 'draft',
      submitted_at: null,
      items: [
        {
          id: 1,
          prompt: 'Soal 1',
          photo_url: 'http://localhost:8000/images/assessments/spatial/q01-photo.jpg',
          photo_caption: 'F-01 · Candi Borobudur',
          diagram_url: 'http://localhost:8000/images/assessments/spatial/q01-diagram.png',
          diagram_caption: null,
          position: 1,
          selected_option_id: 3,
          options: [
            {
              id: 3,
              text: 'Pilihan A',
              image_url: 'http://localhost:8000/images/assessments/spatial/q01-opt-a.png',
              position: 1,
            },
          ],
        },
        {
          id: 2,
          prompt: 'Soal 2',
          position: 2,
          selected_option_id: null,
          options: [{ id: 4, text: 'Kubus', position: 1 }],
        },
      ],
      created_at: '2026-11-09T00:00:00Z',
      updated_at: '2026-11-09T00:00:00Z',
    };

    const mapped = mapAssessmentAttempt(attempt);

    expect(mapped.items[0].selected_option_id).toBe('3');
    expect(mapped.items[0].photo_url).toBe('/images/assessments/spatial/q01-photo.jpg');
    expect(mapped.items[0].photo_caption).toBe('F-01 · Candi Borobudur');
    expect(mapped.items[0].diagram_url).toBe('/images/assessments/spatial/q01-diagram.png');
    expect(mapped.items[0].options[0].image_url).toBe('/images/assessments/spatial/q01-opt-a.png');
    expect(mapped.items[1].photo_url).toBeNull();
    expect(mapped.items[1].options[0].image_url).toBeNull();
    expect(mapped.current_index).toBe(1);
    expect(mapped.submitted).toBe(false);
  });

  it('maps a completed session result without exposing scores to the result view', () => {
    const result: BackendCompletedSessionResult = {
      id: 12,
      phase: 'completed',
      pretest_score: 80,
      posttest_score: 90,
      activity_summary: {
        panoramas_visited: 3,
        materials_viewed: 1,
        micro_quizzes_completed: 1,
        spatial_activities_completed: 3,
      },
    };

    const mapped = mapSessionResult(result);

    expect(mapped).toMatchObject({
      session_id: '12',
      panoramas_visited: 3,
      objects_learned: 1,
      micro_quizzes_completed: 1,
      spatial_activities_completed: 3,
    });
    expect(mapped).not.toHaveProperty('pretest_score');
    expect(mapped).not.toHaveProperty('posttest_score');
  });

  it('maps learning activity submissions list', () => {
    const list: BackendLearningActivityList = {
      activities: [
        {
          id: 9,
          activity_number: 1,
          completed_indicators: 6,
          total_indicators: 8,
          reflection: 'Kubus memiliki 6 sisi.',
          payload: { hasil: { kubus: { parts: true } } },
          submitted_at: '2026-12-07T07:00:00Z',
          updated_at: '2026-12-07T07:00:00Z',
        },
      ],
      completed_activity_numbers: [1],
      required_activity_numbers: [1, 2, 3],
      all_completed: false,
    };

    const mapped = mapLearningActivityList(list);

    expect(mapped.activities[0]).toMatchObject({
      id: '9',
      activity_number: 1,
      completed_indicators: 6,
      total_indicators: 8,
      reflection: 'Kubus memiliki 6 sisi.',
    });
    expect(mapped.completed_activity_numbers).toEqual([1]);
    expect(mapped.all_completed).toBe(false);
  });

  it('rewrites local MinIO and Laravel storage URLs to relative proxy paths in dev', () => {
    expect(
      normalizeMediaUrl('http://127.0.0.1:9000/vr-geonusa-dev/panoramas/borobudur/stupa-induk.jpg')
    ).toBe('/vr-geonusa-dev/panoramas/borobudur/stupa-induk.jpg');
    expect(normalizeMediaUrl('http://localhost:8000/storage/cover.jpg')).toBe('/storage/cover.jpg');
    expect(normalizeMediaUrl('http://localhost:8000/images/geometry-shapes/kerucut.png')).toBe(
      '/images/geometry-shapes/kerucut.png'
    );
    expect(normalizeMediaUrl('https://cdn.test/stupa.jpg')).toBe('https://cdn.test/stupa.jpg');
  });

  it('maps geometry shape diagram URL and study material on hints and learning material', () => {
    const studyMaterial = {
      diagram_caption: 'Kerucut · jari-jari r, tinggi t, garis pelukis s',
      definition: 'Kerucut memiliki alas lingkaran dan satu titik puncak.',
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
        latex: 'L = \\pi r^2 + \\pi r s',
        short_formula: 'πr(r + s)',
        variants: [],
      },
      volume: {
        explanation: 'Sepertiga volume tabung.',
        formula: 'V = ⅓πr²t',
        latex: 'V = \\frac{1}{3}\\pi r^2 t',
        short_formula: '⅓πr²t',
      },
      symbols: [
        { symbol: 'r', meaning: 'jari-jari lingkaran alas' },
        { symbol: 's', meaning: 'garis pelukis' },
      ],
    };

    const node: BackendPanoramaNode = {
      id: 7,
      name: 'Timur',
      slug: 'timur',
      panorama_url: 'https://cdn.test/7.jpg',
      area: {
        id: 1,
        name: 'Pelataran Utama',
        slug: 'pelataran-utama',
        heritage_site: { id: 2, name: 'Borobudur', slug: 'borobudur' },
      },
      links: [],
      annotations: [],
      geometry_hints: [
        {
          id: 15,
          class: 'kerucut',
          confidence: 0.46,
          yaw: 10,
          pitch: 5,
          geometry_shape: {
            id: 3,
            name: 'Kerucut',
            slug: 'kerucut',
            description: 'Bangun ruang dengan alas lingkaran dan satu titik puncak.',
            diagram_image_url: 'http://localhost:8000/images/geometry-shapes/kerucut.png',
            study_material: studyMaterial,
          },
          heritage_mappings: [],
        },
      ],
    };

    const mappedNode = mapPanoramaNode(node);
    expect(mappedNode.geometry_hints?.[0].geometry_shape.diagram_image_url).toBe(
      '/images/geometry-shapes/kerucut.png'
    );
    expect(mappedNode.geometry_hints?.[0].geometry_shape.study_material).toEqual(studyMaterial);

    const material: BackendLearningMaterial = {
      heritage_object: { id: 3, name: 'Stupa', slug: 'stupa', description: 'Objek budaya' },
      geometry_mappings: [
        {
          semantics: 'didekati sebagai',
          micro_quiz_id: 90,
          geometry_shape: {
            id: 3,
            name: 'Kerucut',
            slug: 'kerucut',
            description: 'Bangun ruang kerucut.',
            diagram_image_url: 'http://localhost:8000/images/geometry-shapes/kerucut.png',
            study_material: studyMaterial,
          },
          learning_objectives: [],
        },
      ],
    };

    const mappedMaterial = mapLearningMaterial(material);
    expect(mappedMaterial.geometry.diagram_image_url).toBe('/images/geometry-shapes/kerucut.png');
    expect(mappedMaterial.geometry.study_material).toEqual(studyMaterial);
    expect(mappedMaterial.geometry.formula).toBe('L = πr² + πrs = πr(r + s) · V = ⅓πr²t');
  });
});
