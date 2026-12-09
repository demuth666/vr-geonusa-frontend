import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AssessmentQuestion from './AssessmentQuestion';

describe('AssessmentQuestion', () => {
  it('renders temple photo, schematic diagram, and visual options for spatial items', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <AssessmentQuestion
        item={{
          id: '101',
          prompt: 'Jika seluruh candi dipandang lurus dari atas (denah), gambar yang benar adalah…',
          photo_url: '/images/assessments/spatial/q01-photo.jpg',
          photo_caption: 'F-01 · Candi Borobudur',
          diagram_url: '/images/assessments/spatial/q01-diagram.png',
          diagram_caption: null,
          options: [
            { id: '1', text: 'Pilihan A', image_url: '/images/assessments/spatial/q01-opt-a.png' },
            { id: '2', text: 'Pilihan B', image_url: '/images/assessments/spatial/q01-opt-b.png' },
          ],
        }}
        value={null}
        onChange={onChange}
      />
    );

    expect(screen.getByAltText('F-01 · Candi Borobudur').getAttribute('src')).toBe(
      '/images/assessments/spatial/q01-photo.jpg'
    );
    expect(screen.getByAltText('Gambar skema bangun ruang').getAttribute('src')).toBe(
      '/images/assessments/spatial/q01-diagram.png'
    );
    expect(screen.getByAltText('Pilihan B').getAttribute('src')).toBe(
      '/images/assessments/spatial/q01-opt-b.png'
    );

    await user.click(screen.getByAltText('Pilihan B'));
    expect(onChange).toHaveBeenCalledWith('2');
  });

  it('renders text-only questions cleanly without media block', () => {
    render(
      <AssessmentQuestion
        item={{
          id: '201',
          prompt: 'Saya yakin dapat mengenali bangun ruang.',
          options: [
            { id: '10', text: 'Tidak yakin' },
            { id: '11', text: 'Sangat yakin' },
          ],
        }}
        value="11"
        onChange={vi.fn()}
      />
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect((screen.getByLabelText('Sangat yakin') as HTMLInputElement).checked).toBe(true);
  });
});
