// Tipe-tipe ini mengikuti contracts/openapi.yaml (provisional — lihat catatan
// di file itu). Saat backend merilis OpenAPI resmi, sinkronkan ulang tipe di
// sini (idealnya generate otomatis), tapi bentuk penggunaannya di
// hooks/komponen seharusnya tidak banyak berubah.

export interface HeritageSite {
  id: string;
  slug: string;
  name: string;
  location: string;
  cover_image_url: string;
  short_description: string;
  description: string;
  learning_objectives: string[];
  experience_features: string[];
  available_areas_count: number;
  status: 'available' | 'coming_soon';
}

export interface HeritageAreaNodeSummary {
  id: string;
  name: string;
}

export interface HeritageArea {
  id: string;
  heritage_site_id: string;
  name: string;
  panorama_node_ids: string[];
  panorama_nodes?: HeritageAreaNodeSummary[];
}

export interface PanoramaHotspot {
  id: string;
  target_node_id: string;
  yaw: number;
  pitch: number;
  label: string;
}

export interface GeometryShapeElements {
  faces: number | null;
  edges: number | null;
  vertices: number | null;
  vertices_label: string | null;
  summary: string | null;
}

export interface GeometryShapeFormulaNote {
  label: string;
  explanation: string | null;
  formula: string;
  latex: string | null;
}

export interface GeometryShapeSurfaceArea {
  explanation: string | null;
  formula: string | null;
  latex: string | null;
  short_formula: string | null;
  variants: GeometryShapeFormulaNote[];
}

export interface GeometryShapeVolume {
  explanation: string | null;
  formula: string | null;
  latex: string | null;
  short_formula: string | null;
}

export interface GeometryShapeSymbol {
  symbol: string;
  meaning: string;
}

export interface GeometryShapeStudyMaterial {
  diagram_caption: string | null;
  definition: string | null;
  elements: GeometryShapeElements | null;
  prerequisites: GeometryShapeFormulaNote[];
  surface_area: GeometryShapeSurfaceArea | null;
  volume: GeometryShapeVolume | null;
  symbols: GeometryShapeSymbol[];
}

export interface PanoramaGeometryHint {
  id: string;
  class_key: string;
  confidence: number;
  yaw: number;
  pitch: number;
  width_deg: number | null;
  height_deg: number | null;
  geometry_shape: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    diagram_image_url?: string | null;
    study_material?: GeometryShapeStudyMaterial | null;
  };
  heritage_object_id: string | null;
  heritage_object_name: string | null;
  semantics: string | null;
}

export interface PanoramaNode {
  id: string;
  heritage_site_id: string;
  name: string;
  image_url: string;
  initial_yaw: number;
  initial_pitch: number;
  hotspots: PanoramaHotspot[];
  geometry_hints?: PanoramaGeometryHint[];
}

export interface StudentProfile {
  id: string;
  name: string;
  email?: string;
  respondent_code?: string | null;
  student_number?: string;
  school?: string;
  grade?: string;
}

export type SessionPhase =
  | 'pretest'
  | 'exploration'
  | 'activities'
  | 'posttest'
  | 'self_efficacy'
  | 'completed';

export interface LearningSession {
  id: string;
  heritage_site_id: string;
  phase: SessionPhase;
  next_step: string;
  current_panorama_node_id: string | null;
  progress_percentage: number;
  /**
   * Hanya dikirim backend sesaat setelah session dibuat/di-resume.
   * Disimpan di memory saja (lihat src/api/session-token.ts) — tidak pernah
   * di localStorage, URL, log, atau UI. Lihat PRD #20.
   */
  write_token?: string;
}

export interface SessionProgress {
  percentage: number;
  requirements: {
    required_panorama_visited: boolean;
    geometry_identified: boolean;
    learning_material_viewed: boolean;
    micro_quiz_completed: boolean;
  };
  can_finish: boolean;
}

export interface MlDetection {
  heritage_object_id: string;
  label: string;
  confidence: number;
}

export interface MlPredictionResult {
  detections: MlDetection[];
  model_version?: string;
  inference_ms?: number;
  total_latency_ms?: number;
}

export interface GeometryApproximation {
  shape_name: string;
  formula: string;
  description: string;
  cultural_context: string;
  culture_geometry_relation: string;
  diagram_image_url?: string | null;
  study_material?: GeometryShapeStudyMaterial | null;
}

export interface LearningMaterial {
  heritage_object_id: string;
  heritage_object_name: string;
  learning_objective: string;
  geometry: GeometryApproximation;
  micro_quiz_id: string | null;
}

export interface QuizOption {
  id: string;
  text: string;
  image_url?: string | null;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: QuizOption[];
}

export interface MicroQuiz {
  id: string;
  title: string;
  questions: QuizQuestion[];
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  submitted: boolean;
}

export interface QuizAnswerResult {
  question_id: string;
  is_correct: boolean;
  feedback: string;
}

export type AssessmentInstrument = 'pretest' | 'posttest' | 'self_efficacy';

export interface AssessmentItem {
  id: string;
  prompt: string;
  photo_url?: string | null;
  photo_caption?: string | null;
  diagram_url?: string | null;
  diagram_caption?: string | null;
  options: QuizOption[];
  /** Jawaban yang sudah tersimpan di backend, untuk melanjutkan draft setelah refresh. */
  selected_option_id?: string | null;
}

export interface AssessmentAttempt {
  id: string;
  instrument: AssessmentInstrument;
  items: AssessmentItem[];
  /** index soal yang sedang dijawab terakhir kali, buat resume lokal saja (UI, bukan source of truth skor). */
  current_index: number;
  submitted: boolean;
}

export interface LearningActivitySubmission {
  id: string;
  activity_number: 1 | 2 | 3;
  completed_indicators: number;
  total_indicators: number;
  reflection: string | null;
  payload: Record<string, unknown> | null;
  submitted_at: string;
  updated_at: string;
}

export interface LearningActivityList {
  activities: LearningActivitySubmission[];
  completed_activity_numbers: number[];
  required_activity_numbers: number[];
  all_completed: boolean;
}

export interface SaveLearningActivityInput {
  activity_number: 1 | 2 | 3;
  completed_indicators: number;
  total_indicators: number;
  reflection: string | null;
  payload: Record<string, unknown> | null;
}

export interface SessionResult {
  session_id: string;
  heritage_site_name: string;
  panoramas_visited: number;
  objects_learned: number;
  activities_completed: number;
  spatial_activities_completed?: number;
  micro_quizzes_completed: number;
}

export interface ApiErrorShape {
  status: number;
  code: string;
  message: string;
}
