/**
 * Utilitas bersama aktivitas Laboratorium Spasial: model bangun ruang ideal
 * (vertex + face) untuk ShapeViewer, plus helper angka & unduhan hasil.
 */
export type Vec3 = [number, number, number];
export interface Mesh {
  v: Vec3[];
  f: number[][];
  /** Warna hex 6 digit (#RRGGBB). */
  color: string;
}

export const SHAPE_COLORS = {
  green: '#6EE7B7',
  sky: '#7DD3FC',
  amber: '#FCD34D',
  amberDeep: '#FBBF24',
} as const;

export function cuboid(x: number, y: number, z: number, color: string = SHAPE_COLORS.green): Mesh {
  const v: Vec3[] = [
    [-x / 2, -y / 2, -z / 2], [x / 2, -y / 2, -z / 2], [x / 2, y / 2, -z / 2], [-x / 2, y / 2, -z / 2],
    [-x / 2, -y / 2, z / 2], [x / 2, -y / 2, z / 2], [x / 2, y / 2, z / 2], [-x / 2, y / 2, z / 2],
  ];
  const f = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 4, 7, 3], [1, 5, 6, 2], [0, 1, 5, 4], [3, 2, 6, 7]];
  return { v, f, color };
}

/** Prisma segitiga siku-siku: kaki alas a & b, panjang L. */
export function prism(a: number, b: number, L: number, color: string = SHAPE_COLORS.sky): Mesh {
  return {
    v: [
      [-a / 2, -b / 2, -L / 2], [a / 2, -b / 2, -L / 2], [-a / 2, b / 2, -L / 2],
      [-a / 2, -b / 2, L / 2], [a / 2, -b / 2, L / 2], [-a / 2, b / 2, L / 2],
    ],
    f: [[0, 2, 1], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]],
    color,
  };
}

/** Limas segiempat beraturan: sisi alas s, tinggi tegak h. */
export function pyramid(s: number, h: number, color: string = SHAPE_COLORS.amber): Mesh {
  return {
    v: [[-s / 2, -h / 2, -s / 2], [s / 2, -h / 2, -s / 2], [s / 2, -h / 2, s / 2], [-s / 2, -h / 2, s / 2], [0, h / 2, 0]],
    f: [[0, 3, 2, 1], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]],
    color,
  };
}

export function move(mesh: Mesh, x: number, y: number, z: number): Mesh {
  return { ...mesh, v: mesh.v.map((p) => [p[0] + x, p[1] + y, p[2] + z] as Vec3) };
}

/** Format angka gaya Indonesia (koma desimal). */
export const fmt = (v: number, d = 2) => Number(v).toLocaleString('id-ID', { maximumFractionDigits: d });

/** Parse jawaban siswa; menerima koma atau titik desimal. */
export const num = (s: string) => Number(String(s).trim().replace(',', '.'));

export const isClose = (a: number, b: number, tol = 0.08) => Number.isFinite(a) && Math.abs(a - b) <= tol;

export function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
