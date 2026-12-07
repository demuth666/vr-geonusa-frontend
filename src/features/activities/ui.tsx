import { useId } from 'react';

export interface ActivitySnapshot {
  completed_indicators: number;
  total_indicators: number;
  reflection: string | null;
  payload: Record<string, unknown>;
}

export interface ActivityProps {
  initialSubmission?: {
    reflection: string | null;
    payload: Record<string, unknown> | null;
  };
  onSnapshotChange?: (snapshot: ActivitySnapshot) => void;
}

/** Umpan balik soal: netral (null), benar (true), atau salah (false). */
export type Feedback = { msg: string; ok: boolean | null };

export function Notice({ fb, className = '' }: { fb: Feedback; className?: string }) {
  const tone = fb.ok === true ? ' good' : fb.ok === false ? ' bad' : '';
  return (
    <div className={`notice${tone}${className ? ` ${className}` : ''}`} role="status" aria-live="polite">
      {fb.msg}
    </div>
  );
}

export function Tabs<K extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
  ariaLabel: string;
}) {
  return (
    <div className="shape-tabs" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          className={o.key === value ? 'selected' : undefined}
          aria-pressed={o.key === value}
          onClick={() => onChange(o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Choices({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly string[];
  value: number | null;
  onChange: (i: number) => void;
  ariaLabel: string;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={ariaLabel}>
      {options.map((label, i) => (
        <label key={label} className="choice">
          <input type="radio" name={name} checked={value === i} onChange={() => onChange(i)} />
          {label}
        </label>
      ))}
    </div>
  );
}

export function ScoreBar({ label, done, total }: { label: React.ReactNode; done: number; total: number }) {
  return (
    <>
      <div className="progressinfo">
        {label}
        <span className="score">
          {done} / {total}
        </span>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Kemajuan aktivitas"
      >
        <div className="progress-fill" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </>
  );
}

export function AnswerInline({
  value,
  onChange,
  placeholder,
  ariaLabel,
  unit,
  onCheck,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  ariaLabel: string;
  unit: string;
  onCheck: () => void;
}) {
  return (
    <div className="answer-inline">
      <input
        type="text"
        inputMode="decimal"
        placeholder={placeholder}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="sm">{unit}</span>
      <button type="button" className="primary" onClick={onCheck}>
        Periksa
      </button>
    </div>
  );
}
