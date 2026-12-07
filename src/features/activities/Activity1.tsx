import { useEffect, useMemo, useState } from 'react';
import ShapeViewer from './ShapeViewer';
import { cuboid, downloadJson, num, prism, pyramid, SHAPE_COLORS, type Mesh } from './geometry';
import { Choices, Notice, ScoreBar, Tabs, type ActivityProps, type Feedback } from './ui';

type ShapeKey = 'kubus' | 'balok' | 'limas' | 'prisma';

const SHAPES: Record<
  ShapeKey,
  {
    name: string;
    model: () => Mesh;
    f: number;
    e: number;
    v: number;
    observation: string;
    q: string;
    answers: string[];
    correct: number;
    reason: string;
  }
> = {
  kubus: {
    name: 'Kubus',
    model: () => cuboid(5, 5, 5, SHAPE_COLORS.green),
    f: 6, e: 12, v: 8,
    observation:
      'Amati ketiga arah panjang–lebar–tinggi. Apakah semua sisi berupa persegi yang sama besar? Adakah rusuk yang panjangnya berbeda?',
    q: 'Sebuah kubus diputar sehingga hanya tiga sisi tampak. Berapa jumlah sisi kubus seluruhnya?',
    answers: ['3 sisi', '4 sisi', '6 sisi'],
    correct: 2,
    reason: 'Jumlah sisi tidak berubah akibat rotasi. Kubus tetap mempunyai 6 sisi persegi.',
  },
  balok: {
    name: 'Balok',
    model: () => cuboid(7, 4, 3, SHAPE_COLORS.sky),
    f: 6, e: 12, v: 8,
    observation:
      'Bandingkan tiga ukuran model. Identifikasi pasangan sisi berhadapan yang kongruen dan sejajar, lalu jelaskan mengapa balok berbeda dari kubus.',
    q: 'Sebuah balok berukuran panjang 8 cm, lebar 4 cm, tinggi 3 cm. Sebelum diputar, bangun apa yang terlihat dari atas?',
    answers: ['Persegi panjang 8 × 4 cm', 'Persegi panjang 8 × 3 cm', 'Persegi panjang 4 × 3 cm'],
    correct: 0,
    reason: 'Tampak atas memperlihatkan panjang dan lebar, sedangkan tinggi tidak terlihat.',
  },
  limas: {
    name: 'Limas segiempat',
    model: () => pyramid(6, 6, SHAPE_COLORS.amber),
    f: 5, e: 8, v: 5,
    observation:
      'Cari satu alas segiempat dan empat sisi segitiga yang bertemu pada satu titik puncak. Bandingkan dengan prisma yang memiliki dua bidang alas kongruen.',
    q: 'Sebuah limas beralas persegi dilihat tepat dari atas. Bentuk batas luar proyeksinya adalah...',
    answers: ['Lingkaran', 'Persegi', 'Segitiga'],
    correct: 1,
    reason: 'Dari atas, batas luar limas segiempat beralas persegi merupakan persegi.',
  },
  prisma: {
    name: 'Prisma segitiga',
    model: () => prism(5, 4, 7, SHAPE_COLORS.green),
    f: 5, e: 9, v: 6,
    observation:
      'Cari dua bidang segitiga yang sejajar dan kongruen pada ujung-ujung prisma. Identifikasi tiga sisi tegaknya.',
    q: 'Pada prisma segitiga yang ujung-ujungnya berupa segitiga kongruen, dari arah mana bentuk segitiga paling jelas terlihat?',
    answers: [
      'Tegak lurus menghadap salah satu bidang segitiga',
      'Tegak lurus menghadap salah satu bidang persegi panjang',
      'Semua arah menghasilkan segitiga yang sama',
    ],
    correct: 0,
    reason:
      'Bila arah pandang tegak lurus terhadap bidang alas segitiga, bentuk segitiga tersebut tampak tanpa pemendekan perspektif.',
  },
};

const TABS: { key: ShapeKey; label: string }[] = [
  { key: 'kubus', label: 'Kubus' },
  { key: 'balok', label: 'Balok' },
  { key: 'limas', label: 'Limas segiempat' },
  { key: 'prisma', label: 'Prisma segitiga' },
];

type Part = 'parts' | 'application';

/** Soal per bangun; di-remount (key) saat bangun berganti supaya jawaban & umpan balik bersih. */
function ShapeTasks({
  shape,
  onAttempt,
  onSolved,
}: {
  shape: ShapeKey;
  onAttempt: (p: 'parts' | 'app') => void;
  onSolved: (p: Part) => void;
}) {
  const d = SHAPES[shape];
  const [counts, setCounts] = useState({ faces: '', edges: '', vertices: '' });
  const [partFb, setPartFb] = useState<Feedback>({ msg: 'Hitung semua sisi, rusuk, dan titik sudut.', ok: null });
  const [choice, setChoice] = useState<number | null>(null);
  const [appFb, setAppFb] = useState<Feedback>({ msg: 'Pilih jawaban yang tepat, kemudian periksa.', ok: null });

  function checkParts() {
    onAttempt('parts');
    const vals = [counts.faces, counts.edges, counts.vertices].map(num);
    const expected = [d.f, d.e, d.v];
    if (vals.every((v, i) => Number.isInteger(v) && v === expected[i])) {
      onSolved('parts');
      setPartFb({
        msg: `Tepat. ${d.name}: ${d.f} sisi, ${d.e} rusuk, ${d.v} titik sudut; uji Euler: ${d.v} − ${d.e} + ${d.f} = 2.`,
        ok: true,
      });
    } else {
      setPartFb({
        msg: 'Masih ada yang belum tepat. Putar model ke tampak lain; ingat bagian yang tidak terlihat tetap dihitung.',
        ok: false,
      });
    }
  }

  function checkApp() {
    if (choice === null) {
      setAppFb({ msg: 'Pilih salah satu jawaban terlebih dahulu.', ok: false });
      return;
    }
    onAttempt('app');
    if (choice === d.correct) {
      onSolved('application');
      setAppFb({ msg: 'Benar. ' + d.reason, ok: true });
    } else {
      setAppFb({ msg: 'Belum tepat. Ubah sudut pandang model dan hubungkan dengan informasi pada soal.', ok: false });
    }
  }

  const field = (key: keyof typeof counts, label: string, max: number) => (
    <div className="field">
      <label htmlFor={`a1-${key}`}>{label}</label>
      <input
        id={`a1-${key}`}
        type="number"
        min={1}
        max={max}
        placeholder="?"
        inputMode="numeric"
        value={counts[key]}
        onChange={(e) => setCounts((c) => ({ ...c, [key]: e.target.value }))}
      />
    </div>
  );

  return (
    <>
      <h2>2. Temukan struktur bangun</h2>
      <p className="muted sm">
        Isi hasil pengamatanmu. Hitung seluruh bagian, termasuk yang tersembunyi di belakang model.
      </p>
      <div className="number-grid">
        {field('faces', 'Jumlah sisi', 30)}
        {field('edges', 'Jumlah rusuk', 40)}
        {field('vertices', 'Titik sudut', 30)}
      </div>
      <div className="button-row">
        <button type="button" className="primary" onClick={checkParts}>
          Periksa penemuan
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() =>
            setPartFb({
              msg: 'Petunjuk: hitung bidang datar terlebih dahulu, lalu semua pertemuan dua sisi sebagai rusuk. Pada bangun ruang cembung, berlaku titik sudut − rusuk + sisi = 2.',
              ok: null,
            })
          }
        >
          Petunjuk
        </button>
      </div>
      <Notice fb={partFb} />

      <div className="hr" />
      <h2>3. Terapkan pengetahuan spasial</h2>
      <div className="question">
        <h3>Tantangan: {d.name}</h3>
        <p>{d.q}</p>
        <Choices options={d.answers} value={choice} onChange={setChoice} ariaLabel="Jawaban penerapan" />
        <button type="button" className="primary spaced" onClick={checkApp}>
          Periksa penerapan
        </button>
        <Notice fb={appFb} />
      </div>
    </>
  );
}

export default function Activity1({ initialSubmission, onSnapshotChange }: ActivityProps = {}) {
  const savedPayload = initialSubmission?.payload;
  const [shape, setShape] = useState<ShapeKey>('kubus');
  const [showPoints, setShowPoints] = useState(false);
  const [results, setResults] = useState<Partial<Record<ShapeKey, Partial<Record<Part, true>>>>>(() =>
    savedPayload && typeof savedPayload.hasil === 'object' && savedPayload.hasil !== null
      ? (savedPayload.hasil as Partial<Record<ShapeKey, Partial<Record<Part, true>>>>)
      : {}
  );
  const [attempts, setAttempts] = useState<Partial<Record<ShapeKey, { parts: number; app: number }>>>(() =>
    savedPayload && typeof savedPayload.upaya === 'object' && savedPayload.upaya !== null
      ? (savedPayload.upaya as Partial<Record<ShapeKey, { parts: number; app: number }>>)
      : {}
  );
  const [reflection, setReflection] = useState(() => initialSubmission?.reflection ?? '');

  const meshes = useMemo(() => [SHAPES[shape].model()], [shape]);
  const done = Object.values(results).reduce((s, v) => s + (v?.parts ? 1 : 0) + (v?.application ? 1 : 0), 0);

  useEffect(() => {
    onSnapshotChange?.({
      completed_indicators: done,
      total_indicators: 8,
      reflection: reflection.trim() || null,
      payload: {
        modul: 'Aktivitas 1 — Penemuan dan penerapan sifat bangun',
        hasil: results,
        upaya: attempts,
      },
    });
  }, [done, results, attempts, reflection, onSnapshotChange]);

  function selectShape(k: ShapeKey) {
    setShape(k);
    setShowPoints(false);
  }

  return (
    <>
      <header className="act-head">
        <div className="act-kicker">Aktivitas 1 · Amati — Temukan — Terapkan</div>
        <h1>Menemukan sifat kubus, balok, limas, dan prisma</h1>
        <p>
          Putar model 3D, analisis sisi–rusuk–titik sudut, kemudian gunakan hasil pengamatan untuk memecahkan masalah
          sederhana.
        </p>
      </header>

      <div className="callout">
        <strong>Tujuan pembelajaran.</strong> Siswa dapat mengidentifikasi karakteristik kubus, balok, limas segiempat,
        dan prisma segitiga melalui perubahan sudut pandang; menemukan jumlah sisi, rusuk, dan titik sudut; serta
        menerapkan sifat bangun pada situasi sederhana.
      </div>

      <div className="grid2">
        <section className="card">
          <h2>1. Pilih dan eksplorasi bangun</h2>
          <Tabs options={TABS} value={shape} onChange={selectShape} ariaLabel="Pilihan bangun" />
          <ShapeViewer
            meshes={meshes}
            showPoints={showPoints}
            label="Model ideal matematika · dapat diputar"
            ariaLabel="Visualisasi bangun ruang. Geser untuk memutar model."
            views={[
              { view: 'bebas', label: 'Isometrik' },
              { view: 'depan', label: 'Depan' },
              { view: 'atas', label: 'Atas' },
              { view: 'samping', label: 'Samping' },
            ]}
          />
          <label className="row spaced sm">
            <input type="checkbox" checked={showPoints} onChange={(e) => setShowPoints(e.target.checked)} /> Tandai
            titik sudut model
          </label>
          <div className="hr" />
          <h3>Catatan pengamatan</h3>
          <p className="muted">{SHAPES[shape].observation}</p>
          <p className="mini-note">
            Tip: sebelum menjawab, bandingkan model dari minimal dua sudut pandang. Dua bidang dapat tersembunyi ketika
            model dilihat dari depan.
          </p>
        </section>

        <section className="card">
          <ShapeTasks
            key={shape}
            shape={shape}
            onAttempt={(p) =>
              setAttempts((a) => {
                const cur = a[shape] ?? { parts: 0, app: 0 };
                return { ...a, [shape]: { ...cur, [p]: cur[p] + 1 } };
              })
            }
            onSolved={(p) => setResults((r) => ({ ...r, [shape]: { ...r[shape], [p]: true } }))}
          />
          <h3>Rekap penguasaan konsep</h3>
          <ScoreBar label={<span className="sm muted">Penemuan dan penerapan pada 4 bangun</span>} done={done} total={8} />
          <div className="button-row spaced">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                downloadJson('geonusa-aktivitas-1-hasil.json', {
                  modul: 'Aktivitas 1 — Penemuan dan penerapan sifat bangun',
                  tanggal: new Date().toISOString(),
                  hasil: results,
                  upaya: attempts,
                  refleksi: reflection,
                  catatan: 'Hasil aktivitas mandiri, bukan pengukuran terstandar kecerdasan spasial.',
                })
              }
            >
              Unduh catatan hasil (.json)
            </button>
          </div>
        </section>
      </div>

      <div className="card spaced">
        <h3>Refleksi</h3>
        <p className="muted sm">
          Apa yang berubah ketika sebuah bangun diputar: bentuk geometri, ukuran, atau hanya tampilan yang terlihat?
          Jelaskan alasanmu kepada guru atau teman belajar.
        </p>
        <div className="field">
          <label htmlFor="a1-reflection">Penjelasanku</label>
          <textarea
            id="a1-reflection"
            rows={3}
            placeholder="Tuliskan hasil pengamatan dan alasanmu..."
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
          />
        </div>
        <p className="mini-note">
          Refleksi disimpan dalam berkas hasil yang kamu unduh. Jawaban terbuka memerlukan penilaian guru.
        </p>
      </div>
      <div className="footerline">
        VR-GeoNusa · Prototipe aktivitas penelitian tahun pertama. Gunakan materi ini setelah/bersamaan dengan
        eksplorasi situs budaya di portal; model pada latihan merupakan bangun matematika ideal.
      </div>
    </>
  );
}
