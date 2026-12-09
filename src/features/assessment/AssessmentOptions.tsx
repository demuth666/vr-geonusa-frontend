import type { QuizOption } from '@/types/api';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function AssessmentOptions({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: QuizOption[];
  value: string | null;
  onChange: (optionId: string) => void;
}) {
  const hasVisualOptions = options.some((opt) => Boolean(opt.image_url));

  return (
    <div
      className={`assess-options${hasVisualOptions ? ' is-visual-grid' : ''}`}
      role="radiogroup"
      aria-label="Pilihan jawaban"
    >
      {options.map((opt, idx) => {
        const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
        const isSelected = value === opt.id;

        if (opt.image_url) {
          return (
            <label
              key={opt.id}
              className={`assess-option assess-option-visual${isSelected ? ' is-selected' : ''}`}
            >
              <div className="assess-option-visual-head">
                <input
                  type="radio"
                  name={name}
                  checked={isSelected}
                  onChange={() => onChange(opt.id)}
                />
                <span className="assess-option-letter">{letter}</span>
                <span className="assess-option-visual-label">{opt.text}</span>
              </div>
              <div className="assess-option-img-box">
                <img src={opt.image_url} alt={opt.text} className="assess-option-img" />
              </div>
            </label>
          );
        }

        return (
          <label key={opt.id} className={`assess-option${isSelected ? ' is-selected' : ''}`}>
            <input type="radio" name={name} checked={isSelected} onChange={() => onChange(opt.id)} />
            <span>{opt.text}</span>
          </label>
        );
      })}
    </div>
  );
}
