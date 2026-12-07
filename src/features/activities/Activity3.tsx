import { useEffect, useMemo, useState } from 'react';
import ShapeViewer from './ShapeViewer';
import { cuboid, downloadJson, isClose, move, num, pyramid, SHAPE_COLORS, type Mesh } from './geometry';
import { AnswerInline, Choices, Notice, ScoreBar, Tabs, type ActivityProps, type Feedback } from './ui';

type CaseKey = 'borobudur' | 'prambanan';
type Task = 'decomp' | 'projection' | 'volume' | 'area' | 'scale';

interface CaseInfo {
  name: string;
  subtitle: string;
  description: React.ReactNode;
  model: () => Mesh[];
  decomp: string[];
  decompOK: number;
  projection: string[];
  projectionOK: number;
  volume: number;
  area: number;
  volumeNote: string;
  areaNote: string;
  areaHint: string;
  projectionSvg: React.ReactNode;
}

const CASES: Record<CaseKey, CaseInfo> = {
  borobudur: {
    name: 'Borobudur',
    subtitle: 'Model dua teras bertingkat',
    description: (
      <>
        Model penyederhanaan susunan teras untuk latihan ini terdiri dari dua balok yang diletakkan simetris. Balok
        bawah berukuran <strong>12 × 10 × 2 cm</strong>; balok atas <strong>8 × 6 × 3 cm</strong>. Tidak ada bidang
        yang saling menembus.
      </>
    ),
    model: () => [
      move(cuboid(12, 2, 10, SHAPE_COLORS.amber), 0, -1.5, 0),
      move(cuboid(8, 3, 6, SHAPE_COLORS.green), 0, 1, 0),
    ],
    decomp: ['Dua balok tersusun bertingkat', 'Balok dan tabung', 'Prisma segitiga dan limas'],
    decompOK: 0,
    projection: [
      'Lingkaran besar dengan lingkaran kecil di pusat',
      'Persegi panjang besar dan persegi panjang lebih kecil di dalamnya',
      'Hanya satu segitiga',
    ],
    projectionOK: 1,
    volume: 384,
    area: 292,
    volumeNote: 'V = (12 × 10 × 2) + (8 × 6 × 3) = 240 + 144 = 384 cm³.',
    areaNote:
      'Sisi tegak bawah: 2(12+10)×2 = 88; sisi tegak atas: 2(8+6)×3 = 84; atap teras bawah yang tidak tertutup: 12×10 − 8×6 = 72; atap teras atas: 8×6 = 48. Jumlah = 292 cm².',
    areaHint:
      'Dinding kedua balok tampak. Untuk bidang atas balok bawah, kurangi bagian 8 × 6 cm yang tertutup balok atas. Bidang paling bawah tidak dicat.',
    projectionSvg: (
      <svg viewBox="0 0 340 165" role="img" aria-label="Tampak atas: persegi panjang 12 kali 10 dengan persegi panjang 8 kali 6 di pusat">
        <rect x={44} y={20} width={240} height={125} fill="#FEF3C7" stroke="#B45309" strokeWidth={2} />
        <rect x={84} y={45} width={160} height={75} fill="#A7F3D0" stroke="#059669" strokeWidth={2} />
        <text x={164} y={14} textAnchor="middle" fontSize={11} fill="#475569">12 cm</text>
        <text x={20} y={84} fontSize={11} fill="#475569">10</text>
        <text x={164} y={83} textAnchor="middle" fill="#047857" fontSize={13}>8 × 6</text>
        <text x={164} y={160} textAnchor="middle" fill="#475569" fontSize={11}>Sketsa proyeksi tegak lurus dari atas</text>
      </svg>
    ),
  },
  prambanan: {
    name: 'Prambanan',
    subtitle: 'Model kaki bangunan dan atap bertingkat tunggal',
    description: (
      <>
        Model penyederhanaan bagian menara untuk latihan ini terdiri dari{' '}
        <strong>balok beralas persegi 10 × 10 cm dan tinggi 3 cm</strong>, ditambah{' '}
        <strong>limas segiempat beraturan dengan sisi alas 10 cm dan tinggi tegak 12 cm</strong> tepat di atas balok.
      </>
    ),
    model: () => [
      move(cuboid(10, 3, 10, SHAPE_COLORS.amberDeep), 0, -6, 0),
      move(pyramid(10, 12, SHAPE_COLORS.green), 0, 1.5, 0),
    ],
    decomp: ['Dua balok bertumpuk', 'Balok dan limas segiempat', 'Dua tabung kongruen'],
    decompOK: 1,
    projection: [
      'Lingkaran dan satu titik tengah',
      'Segitiga dengan titik puncak',
      'Persegi dengan garis dari keempat sudut menuju pusat',
    ],
    projectionOK: 2,
    volume: 700,
    area: 380,
    volumeNote: 'V = (10 × 10 × 3) + ⅓(10 × 10 × 12) = 300 + 400 = 700 cm³.',
    areaNote:
      'Dinding tegak balok = 4 × 10 × 3 = 120 cm². Tinggi sisi miring limas ℓ = √(12² + 5²) = 13 cm. Empat segitiga atap = 4 × ½ × 10 × 13 = 260 cm². Total bidang dicat = 380 cm².',
    areaHint:
      'Yang dicat hanya empat dinding tegak balok dan empat bidang segitiga atap limas. Bidang bawah dan bidang kontak tidak dicat. Tinggi sisi miring segitiga atap adalah 13 cm.',
    projectionSvg: (
      <svg viewBox="0 0 340 165" role="img" aria-label="Tampak atas: persegi dengan empat garis dari sudut ke titik pusat">
        <rect x={102} y={20} width={135} height={125} fill="#ECFDF5" stroke="#047857" strokeWidth={2} />
        <path d="M102 20 L169.5 82.5 L237 20 M102 145 L169.5 82.5 L237 145" fill="none" stroke="#059669" strokeWidth={2} />
        <circle cx={169.5} cy={82.5} r={3.5} fill="#B45309" />
        <text x={170} y={14} textAnchor="middle" fontSize={11} fill="#64748B">10 cm</text>
        <text x={170} y={160} textAnchor="middle" fontSize={11} fill="#475569">Puncak limas diproyeksikan ke pusat persegi</text>
      </svg>
    ),
  },
};

const TABS: { key: CaseKey; label: string }[] = [
  { key: 'borobudur', label: 'Miniatur Borobudur' },
  { key: 'prambanan', label: 'Miniatur Prambanan' },
];

const NEUTRAL: Feedback = { msg: 'Selesaikan langkah ini berdasarkan model dan data.', ok: null };
const WRONG_CHOICE = 'Belum tepat. Amati kembali susunan bangun atau coba perspektif yang berbeda.';
const WRONG_NUMBER = 'Hasilnya belum tepat. Tulis tahapan perhitungan, periksa bidang yang dihitung dan satuannya.';

/** Misi A–E untuk satu konteks; di-remount saat konteks candi berganti. */
function MissionTasks({ c, onAnswer }: { c: CaseInfo; onAnswer: (t: Task, answer: string | number, ok: boolean) => void }) {
  const [decomp, setDecomp] = useState<number | null>(null);
  const [projection, setProjection] = useState<number | null>(null);
  const [answers, setAnswers] = useState({ volume: '', area: '', scale: '' });
  const [fb, setFb] = useState<Record<Task, Feedback>>({
    decomp: NEUTRAL, projection: NEUTRAL, volume: NEUTRAL, area: NEUTRAL, scale: NEUTRAL,
  });
  const set = (t: Task, msg: string, ok: boolean | null) => setFb((f) => ({ ...f, [t]: { msg, ok } }));

  function checkChoice(t: 'decomp' | 'projection', value: number | null, correct: number, reason: string) {
    if (value === null) {
      set(t, 'Pilih satu jawaban terlebih dahulu.', false);
      return;
    }
    const ok = value === correct;
    onAnswer(t, String(value), ok);
    set(t, ok ? reason : WRONG_CHOICE, ok);
  }
  function checkNumeric(t: 'volume' | 'area' | 'scale', expected: number, reason: string, tol = 0.09) {
    const raw = answers[t];
    const a = num(raw);
    const ok = raw.trim() !== '' && isClose(a, expected, tol);
    onAnswer(t, a, ok);
    set(t, ok ? `Tepat. ${reason}` : WRONG_NUMBER, ok);
  }
  const setAnswer = (t: 'volume' | 'area' | 'scale') => (v: string) => setAnswers((a) => ({ ...a, [t]: v }));

  return (
    <>
      <div className="question">
        <h3>A · Analisis bangun gabungan</h3>
        <p>Bangun ruang apa saja yang membentuk model miniatur {c.name}?</p>
        <Choices options={c.decomp} value={decomp} onChange={setDecomp} ariaLabel="Pilihan penyusun bangun" />
        <button
          type="button"
          className="primary"
          onClick={() =>
            checkChoice('decomp', decomp, c.decompOK, 'Benar. Identifikasi bangun penyusun adalah langkah awal untuk mengembangkan model matematika.')
          }
        >
          Periksa pemodelan
        </button>
        <Notice fb={fb.decomp} />
      </div>

      <div className="question">
        <h3>B · Visualisasi spasial</h3>
        <p>
          Bayangkan model dilihat <strong>tepat dari atas</strong>. Manakah gambar/proyeksi yang paling sesuai?
        </p>
        <Choices options={c.projection} value={projection} onChange={setProjection} ariaLabel="Pilihan tampak atas" />
        <button
          type="button"
          className="primary"
          onClick={() =>
            checkChoice('projection', projection, c.projectionOK, 'Benar. Proyeksi tampak atas sesuai dengan bentuk model jika pandangan tegak lurus dari atas.')
          }
        >
          Periksa prediksi
        </button>
        <Notice fb={fb.projection} />
      </div>

      <div className="question">
        <h3>C · Hitung volume gabungan</h3>
        <p>
          Tentukan volume seluruh bahan model {c.name}, dengan asumsi bangun padat dan tidak saling tumpang tindih.
        </p>
        <AnswerInline value={answers.volume} onChange={setAnswer('volume')} placeholder="Volume total" ariaLabel="Jawaban volume total" unit="cm³"
          onCheck={() => checkNumeric('volume', c.volume, c.volumeNote)} />
        <Notice fb={fb.volume} />
      </div>

      <div className="question">
        <h3>D · Hitung luas permukaan terlihat</h3>
        <p>
          Seluruh bidang luar miniatur {c.name} yang tampak akan dicat, kecuali permukaan paling bawah dan bidang yang
          saling bersentuhan. Berapa luas bidang yang dicat?
        </p>
        <AnswerInline value={answers.area} onChange={setAnswer('area')} placeholder="Luas yang dicat" ariaLabel="Jawaban luas bidang yang dicat" unit="cm²"
          onCheck={() => checkNumeric('area', c.area, c.areaNote)} />
        <Notice fb={fb.area} />
        <button type="button" className="secondary spaced" onClick={() => set('area', c.areaHint, null)}>
          Petunjuk bidang terlihat
        </button>
      </div>

      <div className="question">
        <h3>E · Penerapan tingkat lanjut</h3>
        <p>
          Jika <strong>semua ukuran panjang</strong> miniatur diperbesar menjadi 2 kali ukuran awal, volume model menjadi
          berapa kali semula?
        </p>
        <AnswerInline value={answers.scale} onChange={setAnswer('scale')} placeholder="Faktor volume" ariaLabel="Pengali volume saat dimensi digandakan" unit="kali"
          onCheck={() =>
            checkNumeric('scale', 8, 'Karena panjang, lebar, dan tinggi masing-masing dikali 2, volume berubah sebesar 2³ = 8 kali.', 0.01)
          } />
        <Notice fb={fb.scale} />
      </div>
    </>
  );
}

export default function Activity3({ initialSubmission, onSnapshotChange }: ActivityProps = {}) {
  const savedPayload = initialSubmission?.payload;
  const [which, setWhich] = useState<CaseKey>('borobudur');
  const [showTop, setShowTop] = useState(false);
  const [finished, setFinished] = useState<Partial<Record<CaseKey, Partial<Record<Task, true>>>>>(() =>
    savedPayload && typeof savedPayload.hasil === 'object' && savedPayload.hasil !== null
      ? (savedPayload.hasil as Partial<Record<CaseKey, Partial<Record<Task, true>>>>)
      : {}
  );
  const [responses, setResponses] = useState<unknown[]>(() =>
    savedPayload && Array.isArray(savedPayload.riwayatJawaban) ? savedPayload.riwayatJawaban : []
  );
  const [usedHint, setUsedHint] = useState<Partial<Record<CaseKey, true>>>(() =>
    savedPayload && typeof savedPayload.penggunaanSketsa === 'object' && savedPayload.penggunaanSketsa !== null
      ? (savedPayload.penggunaanSketsa as Partial<Record<CaseKey, true>>)
      : {}
  );
  const [reflection, setReflection] = useState(() => initialSubmission?.reflection ?? '');

  const c = CASES[which];
  const meshes = useMemo(() => c.model(), [c]);
  const done = Object.values(finished).reduce((s, o) => s + Object.keys(o ?? {}).length, 0);

  useEffect(() => {
    onSnapshotChange?.({
      completed_indicators: done,
      total_indicators: 10,
      reflection: reflection.trim() || null,
      payload: {
        modul: 'Aktivitas 3 — Pemodelan budaya dan pemecahan masalah spasial',
        hasil: finished,
        riwayatJawaban: responses,
        penggunaanSketsa: usedHint,
      },
    });
  }, [done, finished, responses, usedHint, reflection, onSnapshotChange]);

  function selectCase(k: CaseKey) {
    setWhich(k);
    setShowTop(false);
  }

  function onAnswer(t: Task, answer: string | number, ok: boolean) {
    setResponses((r) => [
      ...r,
      { waktu: new Date().toISOString(), konteks: which, soal: t, jawaban: answer, benar: ok, melihatTampakAtas: !!usedHint[which] },
    ]);
    if (ok) setFinished((f) => ({ ...f, [which]: { ...f[which], [t]: true } }));
  }

  return (
    <>
      <header className="act-head">
        <div className="act-kicker">Aktivitas 3 · Pemodelan — Penalaran — Pemecahan masalah</div>
        <h1>Tantangan geometri terinspirasi Borobudur dan Prambanan</h1>
        <p>
          Gunakan kemampuan membayangkan tampak atas, mengurai bangun gabungan, serta menerapkan rumus volume dan luas
          permukaan pada miniatur arsitektur budaya.
        </p>
      </header>

      <div className="caution">
        <strong>Ketentuan pemodelan.</strong> Dimensi pada latihan adalah <strong>data miniatur hipotetis</strong> untuk
        matematika, bukan ukuran hasil survei bangunan sebenarnya. Candi nyata memiliki struktur dan ornamen yang lebih
        kompleks. Penggunaan balok dan limas merupakan <em>pendekatan geometri</em>, bukan klaim bahwa keseluruhan candi
        persis berbentuk bangun tersebut.
      </div>
      <div className="callout">
        <strong>Tujuan pembelajaran.</strong> Siswa dapat mengubah konteks arsitektur budaya menjadi model bangun
        gabungan; memprediksi proyeksi spasial; memilih dan menerapkan formula volume serta luas permukaan; dan memberi
        justifikasi terhadap penyederhanaan model matematika.
      </div>

      <div className="grid2 spaced">
        <section className="card">
          <h2>1. Pilih konteks budaya</h2>
          <Tabs options={TABS} value={which} onChange={selectCase} ariaLabel="Konteks candi" />
          <div className="scenario">
            <div className="tag">Studi kasus — {c.name}</div>
            <h3>{c.subtitle}</h3>
            <p className="sm">{c.description}</p>
            <p className="mini-note">
              <strong>Asumsi:</strong> komponen tersambung tepat dan luas yang dicat adalah permukaan luar yang
              terlihat, kecuali bidang bawah yang menempel pada alas/permukaan penyangga.
            </p>
          </div>
          <div className="spaced">
            <ShapeViewer
              meshes={meshes}
              label="Model gabungan hipotetis · dapat diputar"
              ariaLabel="Bangun gabungan model miniatur dua candi"
              views={[
                { view: 'bebas', label: 'Isometrik' },
                { view: 'depan', label: 'Tampak depan' },
                { view: 'atas', label: 'Tampak atas' },
                { view: 'samping', label: 'Tampak samping' },
              ]}
            />
          </div>
          <div className="hr" />
          <h3>Gambar proyeksi datar</h3>
          <p className="sm muted">Sebaiknya jawab soal proyeksi terlebih dahulu tanpa membuka gambar petunjuk ini.</p>
          <button
            type="button"
            className="secondary"
            aria-expanded={showTop}
            onClick={() => {
              if (!showTop) setUsedHint((u) => ({ ...u, [which]: true }));
              setShowTop(!showTop);
            }}
          >
            {showTop ? 'Sembunyikan sketsa tampak atas' : 'Perlihatkan sketsa tampak atas'}
          </button>
          {showTop && <div className="svgborder spaced">{c.projectionSvg}</div>}
        </section>

        <section className="card">
          <h2>2. Selesaikan misi secara berurutan</h2>
          <MissionTasks key={which} c={c} onAnswer={onAnswer} />
          <ScoreBar label={<strong>Kemajuan dua konteks budaya</strong>} done={done} total={10} />
          {done === 10 && (
            <Notice fb={{ msg: 'Semua sepuluh indikator penyelesaian pada dua model telah dicapai.', ok: true }} />
          )}
          <div className="button-row spaced">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                downloadJson('geonusa-aktivitas-3-hasil.json', {
                  modul: 'Aktivitas 3 — Pemodelan budaya dan pemecahan masalah spasial',
                  tanggal: new Date().toISOString(),
                  hasil: finished,
                  riwayatJawaban: responses,
                  penggunaanSketsa: usedHint,
                  refleksi: reflection,
                  catatan: 'Dimensi hipotetis bukan ukuran situs budaya; penilaian jawaban terbuka oleh guru.',
                })
              }
            >
              Unduh hasil (.json)
            </button>
          </div>
        </section>
      </div>

      <div className="card spaced">
        <h3>3. Refleksi kritis: model matematika dan budaya</h3>
        <p>
          Jelaskan <strong>mengapa bidang yang tertutup oleh tumpukan tidak dimasukkan sebagai permukaan yang dicat</strong>{' '}
          dan sebutkan satu keterbatasan memodelkan bagian candi sebagai kubus, balok, prisma, atau limas ideal.
        </p>
        <div className="field">
          <label htmlFor="a3-reflection">Penjelasan dan alasan</label>
          <textarea
            id="a3-reflection"
            rows={4}
            placeholder="Tuliskan alasan geometris dan keterbatasan model budaya..."
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
          />
        </div>
        <p className="mini-note">
          Jawaban refleksi perlu dinilai oleh guru menggunakan rubrik; sistem hanya memeriksa soal tertutup dan numerik.
        </p>
      </div>
      <div className="footerline">
        VR-GeoNusa · Prototipe aktivitas tahun pertama. Seluruh ukuran contoh merupakan data rekaan khusus latihan,
        bukan ukuran asli Borobudur atau Prambanan.
      </div>
    </>
  );
}
