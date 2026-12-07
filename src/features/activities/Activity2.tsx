import { useEffect, useMemo, useState } from 'react';
import ShapeViewer from './ShapeViewer';
import { cuboid, downloadJson, fmt, isClose, num, prism, pyramid, SHAPE_COLORS, type Mesh } from './geometry';
import { AnswerInline, Notice, ScoreBar, Tabs, type ActivityProps, type Feedback } from './ui';

type ShapeKey = 'kubus' | 'balok' | 'prisma' | 'limas';
type Dims = Record<string, number>;
type Section = 'formula' | 'volume' | 'area';

const SPEC: Record<
  ShapeKey,
  { name: string; dims: [key: string, label: string, min: number, max: number][]; choices: [string, boolean][]; note: string }
> = {
  kubus: {
    name: 'Kubus',
    dims: [['s', 'Panjang rusuk s', 1, 8]],
    choices: [['s×s×s', true], ['6×s²', false], ['s×s', false]],
    note: 'Seluruh rusuk sama panjang. Setiap lapisan persegi memuat s × s kubus satuan dan terdapat s lapisan.',
  },
  balok: {
    name: 'Balok',
    dims: [['p', 'Panjang p', 2, 10], ['l', 'Lebar l', 2, 9], ['t', 'Tinggi t', 1, 8]],
    choices: [['p×l×t', true], ['p+l+t', false], ['2×(p×l+p×t+l×t)', false]],
    note: 'Banyak kubus satuan dalam satu lapisan adalah p × l. Banyaknya lapisan mengikuti tinggi t.',
  },
  prisma: {
    name: 'Prisma segitiga siku-siku',
    dims: [['a', 'Kaki alas a', 2, 10], ['b', 'Kaki alas b', 2, 10], ['t', 'Tinggi prisma t', 2, 12]],
    choices: [['(a×b÷2)×t', true], ['(a+b)×t', false], ['a×b×t', false]],
    note: 'Dua segitiga siku-siku kongruen membentuk persegi panjang a × b. Luas satu segitiga adalah setengah a × b, kemudian diekstrusi sepanjang tinggi prisma.',
  },
  limas: {
    name: 'Limas segiempat beraturan',
    dims: [['s', 'Sisi alas s', 2, 10], ['t', 'Tinggi tegak t', 2, 12]],
    choices: [['(s²×t)÷3', true], ['s²×t', false], ['4×s×t', false]],
    note: 'Bandingkan limas dengan prisma beralas dan bertinggi sama. Volume limas sepertiga volume prisma tersebut; tinggi yang digunakan untuk volume adalah tinggi tegak, bukan tinggi sisi miring.',
  },
};

const DEFAULT_VALUES: Record<ShapeKey, Dims> = {
  kubus: { s: 3 },
  balok: { p: 6, l: 4, t: 3 },
  prisma: { a: 3, b: 4, t: 6 },
  limas: { s: 6, t: 4 },
};

const TABS: { key: ShapeKey; label: string }[] = [
  { key: 'kubus', label: 'Kubus' },
  { key: 'balok', label: 'Balok' },
  { key: 'prisma', label: 'Prisma segitiga' },
  { key: 'limas', label: 'Limas segiempat' },
];

function maths(shape: ShapeKey, v: Dims) {
  if (shape === 'kubus') {
    const base = v.s * v.s;
    return {
      base, height: v.s, volume: base * v.s, area: 6 * base,
      ratio: `${v.s} lapisan`, ratioLabel: 'Jumlah lapisan',
      formula: 'V = s × s × s = s³', areaFormula: 'L = 6s²',
      info: 'Enam persegi kongruen, masing-masing seluas s².',
    };
  }
  if (shape === 'balok') {
    const base = v.p * v.l;
    return {
      base, height: v.t, volume: base * v.t, area: 2 * (v.p * v.l + v.p * v.t + v.l * v.t),
      ratio: `${v.t} lapisan`, ratioLabel: 'Jumlah lapisan',
      formula: 'V = p × l × t', areaFormula: 'L = 2(pl + pt + lt)',
      info: 'Ada tiga pasangan persegi panjang kongruen: p×l, p×t, dan l×t.',
    };
  }
  if (shape === 'prisma') {
    const base = (v.a * v.b) / 2;
    const c = Math.hypot(v.a, v.b);
    return {
      base, height: v.t, volume: base * v.t, area: 2 * base + (v.a + v.b + c) * v.t,
      ratio: `c = ${fmt(c)}`, ratioLabel: 'Sisi miring alas',
      formula: 'V = (½ × a × b) × t', areaFormula: 'L = 2A_alas + (a + b + c) × t',
      info: 'Dua alas segitiga dan tiga sisi tegak berupa persegi panjang. Keliling alas = a + b + c; c = √(a² + b²).',
    };
  }
  const base = v.s * v.s;
  const l = Math.hypot(v.t, v.s / 2);
  return {
    base, height: v.t, volume: (base * v.t) / 3, area: base + 2 * v.s * l,
    ratio: `ℓ = ${fmt(l)}`, ratioLabel: 'Tinggi sisi ℓ',
    formula: 'V = ⅓ × s² × t', areaFormula: 'L = s² + 2sℓ',
    info: 'Permukaan terdiri dari alas persegi dan empat segitiga. Tinggi sisi miring ℓ = √(t² + (s/2)²).',
  };
}

function model(shape: ShapeKey, v: Dims): Mesh {
  if (shape === 'kubus') return cuboid(v.s, v.s, v.s, SHAPE_COLORS.green);
  if (shape === 'balok') return cuboid(v.p, v.t, v.l, SHAPE_COLORS.sky);
  if (shape === 'prisma') return prism(v.a, v.b, v.t, SHAPE_COLORS.green);
  return pyramid(v.s, v.t, SHAPE_COLORS.amber);
}

/** Ilustrasi penurunan rumus (SVG) sesuai bangun & dimensi. */
function VisualProof({ shape, v, height }: { shape: ShapeKey; v: Dims; height: number }) {
  if (shape === 'kubus' || shape === 'balok') {
    const p = shape === 'kubus' ? v.s : v.p;
    const l = shape === 'kubus' ? v.s : v.l;
    const dx = 200 / p;
    const dy = 102 / l;
    const cells = [];
    for (let i = 0; i < p; i++)
      for (let j = 0; j < l; j++)
        cells.push(
          <rect key={`${i}-${j}`} x={25 + i * dx} y={30 + j * dy} width={dx} height={dy}
            fill={(i + j) % 2 ? '#A7F3D0' : '#D1FAE5'} stroke="#059669" strokeWidth={1} />
        );
    return (
      <svg viewBox="0 0 340 155" role="img" aria-label="Susunan unit satu lapis alas">
        <text x={14} y={16} fill="#475569" fontSize={12}>
          Satu lapis alas: {p} × {l} = {p * l} unit persegi
        </text>
        {cells}
        <text x={255} y={75} textAnchor="middle" fill="#047857" fontSize={15} fontWeight="bold">× {height}</text>
        <text x={255} y={95} textAnchor="middle" fill="#64748B" fontSize={11}>lapisan</text>
      </svg>
    );
  }
  if (shape === 'prisma') {
    return (
      <svg viewBox="0 0 340 155" role="img" aria-label="Alas prisma adalah setengah persegi panjang">
        <text x={12} y={18} fontSize={12} fill="#475569">Luas alas segitiga = ½ luas persegi panjang</text>
        <rect x={40} y={35} width={125} height={92} fill="#ECFDF5" stroke="#059669" strokeWidth={2} />
        <polygon points="40,127 165,127 40,35" fill="#6EE7B7" opacity={0.88} />
        <path d="M40 35 L165 127" stroke="#047857" strokeWidth={2} />
        <text x={102} y={141} fill="#475569" textAnchor="middle" fontSize={12}>a = {v.a}</text>
        <text x={11} y={86} fill="#475569" fontSize={12}>b</text>
        <text x={215} y={65} fontSize={16} fill="#047857" fontWeight="bold">× t = {v.t}</text>
        <text x={215} y={91} fontSize={11} fill="#64748B">ekstrusi alas</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 340 155" role="img" aria-label="Perbandingan volume limas dan prisma dengan alas serta tinggi sama">
      <text x={9} y={18} fontSize={12} fill="#475569">Alas dan tinggi sama → V limas = ⅓ V prisma</text>
      <rect x={53} y={38} width={83} height={77} rx={3} fill="#6EE7B7" />
      <path d="M202 115 L244 38 L286 115 Z" fill="#FCD34D" stroke="#B45309" />
      <text x={95} y={132} textAnchor="middle" fontSize={12} fill="#475569">Prisma (3)</text>
      <text x={244} y={132} textAnchor="middle" fontSize={12} fill="#475569">Limas (1)</text>
      <text x={170} y={151} textAnchor="middle" fill="#64748B" fontSize={9}>
        Ilustrasi skematis, bukan bentuk yang sebangun atau berskala
      </text>
    </svg>
  );
}

const NEUTRAL: Feedback = { msg: 'Amati model dan nyatakan alasanmu.', ok: null };

/** Langkah A–C. Di-remount saat bangun/dimensi berubah, persis seperti reset di versi HTML. */
function FormulaTasks({
  shape,
  v,
  onAnswer,
}: {
  shape: ShapeKey;
  v: Dims;
  /** Catat jawaban; kembalikan true bila ketiga langkah bangun ini sudah selesai. */
  onAnswer: (section: Section, answer: string | number, ok: boolean) => boolean;
}) {
  const s = SPEC[shape];
  const m = maths(shape, v);
  const [choice, setChoice] = useState('');
  const [volume, setVolume] = useState('');
  const [area, setArea] = useState('');
  const [fb, setFb] = useState<Record<Section, Feedback>>({ formula: NEUTRAL, volume: NEUTRAL, area: NEUTRAL });
  const [derived, setDerived] = useState(false);

  const set = (k: Section, msg: string, ok: boolean | null) => setFb((f) => ({ ...f, [k]: { msg, ok } }));
  const answer = (k: Section, a: string | number, ok: boolean) => {
    if (onAnswer(k, a, ok)) setDerived(true);
  };

  function checkFormula() {
    const ok = choice !== '' && s.choices[+choice][1];
    answer('formula', choice, ok);
    if (ok) set('formula', 'Tepat. Hubungan volume telah sesuai dengan luas alas, tinggi, dan bentuk bangun.', true);
    else set('formula', 'Belum tepat. Perhatikan berapa luas satu lapisan alas dan berapa kali lapisan itu diperhitungkan.', false);
  }
  function checkVolume() {
    const a = num(volume);
    const ok = volume.trim() !== '' && isClose(a, m.volume, 0.08);
    answer('volume', a, ok);
    if (ok) set('volume', `Benar, volume = ${fmt(m.volume)} satuan³. ${m.formula}.`, true);
    else set('volume', 'Belum tepat. Gunakan luas alas dan tinggi; untuk limas perhatikan faktor ⅓.', false);
  }
  function checkArea() {
    const a = num(area);
    const ok = area.trim() !== '' && isClose(a, m.area, 0.11);
    answer('area', a, ok);
    if (ok) set('area', `Tepat, luas permukaan = ${fmt(m.area)} satuan². ${m.areaFormula}.`, true);
    else set('area', 'Periksa semua sisi, bukan hanya alas. Untuk limas, gunakan tinggi sisi segitiga, bukan tinggi tegak limas.', false);
  }

  return (
    <>
      <div className="question">
        <h3>Langkah A · Ajukan dugaan</h3>
        <p>
          Dengan memperhatikan bentuk alas dan tingginya, pilih hubungan yang benar untuk menentukan <strong>volume</strong>.
        </p>
        <div className="field">
          <label htmlFor="a2-formula">Dugaan rumus volume</label>
          <select id="a2-formula" value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">Pilih hubungan yang paling tepat...</option>
            {s.choices.map(([label], i) => (
              <option key={label} value={i}>{label}</option>
            ))}
          </select>
        </div>
        <button type="button" className="primary" onClick={checkFormula}>Uji dugaan</button>
        <Notice fb={fb.formula} />
      </div>

      <div className="question">
        <h3>Langkah B · Hitung volume</h3>
        <p>Dengan ukuran yang dipilih, hitung volume {s.name.toLowerCase()}.</p>
        <AnswerInline value={volume} onChange={setVolume} placeholder="Nilai volume" ariaLabel="Jawaban volume" unit="satuan³" onCheck={checkVolume} />
        <Notice fb={fb.volume} />
      </div>

      <div className="question">
        <h3>Langkah C · Susun permukaan</h3>
        <p>Hitung luas seluruh bidang luar bangun. {m.info}</p>
        <AnswerInline value={area} onChange={setArea} placeholder="Luas permukaan" ariaLabel="Jawaban luas permukaan" unit="satuan²" onCheck={checkArea} />
        <Notice fb={fb.area} />
        <button type="button" className="secondary spaced" onClick={() => set('area', m.info, null)}>
          Petunjuk menghitung luas
        </button>
      </div>

      {derived && (
        <div className="formula" role="status">
          Rumus ditemukan — {m.formula}; {m.areaFormula}. Dengan data sekarang, V = {fmt(m.volume)} satuan³ dan L ={' '}
          {fmt(m.area)} satuan².
        </div>
      )}
    </>
  );
}

export default function Activity2({ initialSubmission, onSnapshotChange }: ActivityProps = {}) {
  const savedPayload = initialSubmission?.payload;
  const [shape, setShape] = useState<ShapeKey>('kubus');
  const [values, setValues] = useState(DEFAULT_VALUES);
  const [completed, setCompleted] = useState<Partial<Record<ShapeKey, Partial<Record<Section, true>>>>>(() =>
    savedPayload && typeof savedPayload.selesai === 'object' && savedPayload.selesai !== null
      ? (savedPayload.selesai as Partial<Record<ShapeKey, Partial<Record<Section, true>>>>)
      : {}
  );
  const [attempts, setAttempts] = useState<unknown[]>(() =>
    savedPayload && Array.isArray(savedPayload.riwayatJawaban) ? savedPayload.riwayatJawaban : []
  );
  const [reflection, setReflection] = useState(() => initialSubmission?.reflection ?? '');

  const v = values[shape];
  const m = maths(shape, v);
  const meshes = useMemo(() => [model(shape, v)], [shape, v]);
  const done = Object.values(completed).reduce((s, c) => s + Object.keys(c ?? {}).length, 0);

  useEffect(() => {
    onSnapshotChange?.({
      completed_indicators: done,
      total_indicators: 12,
      reflection: reflection.trim() || null,
      payload: {
        modul: 'Aktivitas 2 — Menemukan volume dan luas permukaan',
        selesai: completed,
        riwayatJawaban: attempts,
      },
    });
  }, [done, completed, attempts, reflection, onSnapshotChange]);

  function onAnswer(section: Section, answer: string | number, ok: boolean) {
    setAttempts((a) => [
      ...a,
      { waktu: new Date().toISOString(), bangun: shape, dimensi: { ...v }, langkah: section === 'area' ? 'luas permukaan' : section, jawaban: answer, benar: ok },
    ]);
    if (!ok) return false;
    const next = { ...completed[shape], [section]: true as const };
    setCompleted((c) => ({ ...c, [shape]: { ...c[shape], [section]: true } }));
    return Boolean(next.formula && next.volume && next.area);
  }

  return (
    <>
      <header className="act-head">
        <div className="act-kicker">Aktivitas 2 · Manipulasi — Dugaan — Pembuktian</div>
        <h1>Menemukan rumus volume dan luas permukaan</h1>
        <p>
          Perubahan dimensi bangun akan mengubah luas alas, banyak lapisan, dan bidang permukaan. Temukan hubungan
          tersebut sebelum menggunakan rumus.
        </p>
      </header>

      <div className="callout">
        <strong>Tujuan pembelajaran.</strong> Siswa dapat menurunkan dan menjelaskan rumus volume serta luas permukaan
        kubus, balok, prisma segitiga siku-siku, dan limas segiempat beraturan menggunakan representasi spasial, luas
        alas, tinggi, serta susunan bidang-bidangnya.
      </div>

      <div className="grid2">
        <section className="card">
          <h2>1. Ubah bentuk, amati akibatnya</h2>
          <Tabs options={TABS} value={shape} onChange={setShape} ariaLabel="Pilihan bangun" />
          <ShapeViewer
            meshes={meshes}
            label="Model matematika ideal · geser untuk memutar"
            hint="Model proporsional"
            ariaLabel="Model bangun ruang yang dimensinya dapat berubah"
            views={[
              { view: 'bebas', label: 'Isometrik' },
              { view: 'atas', label: 'Lihat alas' },
              { view: 'depan', label: 'Tampak depan' },
              { view: 'samping', label: 'Tampak samping' },
            ]}
          />
          <div className="spaced" aria-label="Pengubah dimensi bangun">
            {SPEC[shape].dims.map(([key, label, min, max]) => (
              <div className="dim" key={key}>
                <label htmlFor={`a2-r-${key}`}>{label}</label>
                <input
                  type="range"
                  id={`a2-r-${key}`}
                  min={min}
                  max={max}
                  step={1}
                  value={v[key]}
                  onChange={(e) => setValues((all) => ({ ...all, [shape]: { ...all[shape], [key]: +e.target.value } }))}
                />
                <span className="rangeval">{v[key]}</span>
              </div>
            ))}
          </div>
          <div className="hr" />
          <h3>Eksperimen visual</h3>
          <div className="svgborder">
            <VisualProof shape={shape} v={v} height={m.height} />
          </div>
          <p className="muted sm">{SPEC[shape].note}</p>
          <div className="cols">
            <div className="metric"><div className="key">Luas alas</div><div className="value">{fmt(m.base)} satuan²</div></div>
            <div className="metric"><div className="key">Tinggi bangun</div><div className="value">{m.height} satuan</div></div>
            <div className="metric"><div className="key">{m.ratioLabel}</div><div className="value">{m.ratio}</div></div>
          </div>
        </section>

        <section className="card">
          <h2>2. Rumus apa yang kamu temukan?</h2>
          <FormulaTasks key={`${shape}:${JSON.stringify(v)}`} shape={shape} v={v} onAnswer={onAnswer} />
          <h3>Kemajuan penemuan</h3>
          <ScoreBar label={<span className="muted sm">3 langkah × 4 bangun</span>} done={done} total={12} />
          <div className="button-row spaced">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                downloadJson('geonusa-aktivitas-2-hasil.json', {
                  modul: 'Aktivitas 2 — Menemukan volume dan luas permukaan',
                  tanggal: new Date().toISOString(),
                  selesai: completed,
                  riwayatJawaban: attempts,
                  refleksi: reflection,
                  catatan: 'Eksplorasi formatif, bukan instrumen baku untuk penelitian.',
                })
              }
            >
              Unduh hasil (.json)
            </button>
          </div>
        </section>
      </div>

      <div className="card spaced">
        <h3>Refleksi penemuan rumus</h3>
        <p className="muted sm">
          Mengapa volume prisma adalah luas alas dikalikan tinggi, sedangkan volume limas dengan luas alas dan tinggi
          yang sama hanya sepertiganya? Jelaskan hubungan melalui ilustrasi perbandingan.
        </p>
        <div className="field">
          <textarea
            aria-label="Refleksi penemuan rumus"
            rows={3}
            placeholder="Tuliskan hubungan yang kamu temukan..."
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
          />
        </div>
        <p className="mini-note">
          Semua dimensi adalah ukuran model hipotetis dalam satuan panjang. Untuk prisma digunakan alas segitiga
          siku-siku; untuk limas digunakan alas persegi dan puncak tepat di atas pusat alas.
        </p>
      </div>
      <div className="footerline">
        VR-GeoNusa · Prototipe aktivitas penelitian tahun pertama · Rumus dinyatakan dalam satuan luas (satuan²) dan
        volume (satuan³).
      </div>
    </>
  );
}
