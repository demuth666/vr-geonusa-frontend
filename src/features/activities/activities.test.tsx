import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Activity1 from './Activity1';
import Activity2 from './Activity2';
import Activity3 from './Activity3';

beforeAll(() => {
  // jsdom tidak punya canvas 2D; viewer cukup tidak menggambar.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

const score = () => document.querySelector('.score')?.textContent?.replace(/\s+/g, ' ').trim();

describe('Aktivitas 1 — sifat bangun', () => {
  it('menilai sisi/rusuk/titik sudut dan reset saat bangun berganti', async () => {
    const user = userEvent.setup();
    render(<Activity1 />);
    await user.type(screen.getByLabelText('Jumlah sisi'), '6');
    await user.type(screen.getByLabelText('Jumlah rusuk'), '12');
    await user.type(screen.getByLabelText('Titik sudut'), '8');
    await user.click(screen.getByRole('button', { name: 'Periksa penemuan' }));
    expect(screen.getByText(/uji Euler: 8 − 12 \+ 6 = 2/)).toBeTruthy();
    expect(score()).toBe('1 / 8');

    await user.click(screen.getByRole('button', { name: 'Limas segiempat' }));
    expect((screen.getByLabelText('Jumlah sisi') as HTMLInputElement).value).toBe('');
    await user.click(screen.getByLabelText('Segitiga'));
    await user.click(screen.getByRole('button', { name: 'Periksa penerapan' }));
    expect(screen.getByText(/^Belum tepat/)).toBeTruthy();
    await user.click(screen.getByLabelText('Persegi'));
    await user.click(screen.getByRole('button', { name: 'Periksa penerapan' }));
    expect(screen.getByText(/^Benar\. Dari atas/)).toBeTruthy();
    expect(score()).toBe('2 / 8');
  });
});

describe('Aktivitas 2 — penemuan rumus', () => {
  it('menghitung volume & luas kubus sesuai slider dan memunculkan rumus setelah 3 langkah', async () => {
    const user = userEvent.setup();
    render(<Activity2 />);
    await user.selectOptions(screen.getByLabelText('Dugaan rumus volume'), 's×s×s');
    await user.click(screen.getByRole('button', { name: 'Uji dugaan' }));
    await user.type(screen.getByLabelText('Jawaban volume'), '27');
    await user.click(screen.getAllByRole('button', { name: 'Periksa' })[0]);
    await user.type(screen.getByLabelText('Jawaban luas permukaan'), '54');
    await user.click(screen.getAllByRole('button', { name: 'Periksa' })[1]);
    expect(screen.getByText(/Rumus ditemukan — V = s × s × s = s³/)).toBeTruthy();
    expect(score()).toBe('3 / 12');
  });

  it('limas memakai faktor ⅓ dan menerima koma desimal', async () => {
    const user = userEvent.setup();
    render(<Activity2 />);
    await user.click(screen.getByRole('button', { name: 'Limas segiempat' }));
    // s = 6, t = 4 → V = 48; L = 36 + 2·6·5 = 96
    await user.type(screen.getByLabelText('Jawaban volume'), '48,0');
    await user.click(screen.getAllByRole('button', { name: 'Periksa' })[0]);
    expect(screen.getByText(/Benar, volume = 48 satuan³/)).toBeTruthy();
  });
});

describe('Aktivitas 3 — tantangan candi', () => {
  it('menilai volume & luas Borobudur dan faktor skala', async () => {
    const user = userEvent.setup();
    render(<Activity3 />);
    await user.type(screen.getByLabelText('Jawaban volume total'), '384');
    await user.click(screen.getAllByRole('button', { name: 'Periksa' })[0]);
    await user.type(screen.getByLabelText('Jawaban luas bidang yang dicat'), '300');
    await user.click(screen.getAllByRole('button', { name: 'Periksa' })[1]);
    expect(screen.getByText(/^Hasilnya belum tepat/)).toBeTruthy();
    await user.type(screen.getByLabelText('Pengali volume saat dimensi digandakan'), '8');
    await user.click(screen.getAllByRole('button', { name: 'Periksa' })[2]);
    expect(score()).toBe('2 / 10');

    await user.click(screen.getByRole('button', { name: 'Miniatur Prambanan' }));
    expect(screen.getByText(/Bangun ruang apa saja yang membentuk model miniatur Prambanan/)).toBeTruthy();
    await user.type(screen.getByLabelText('Jawaban volume total'), '700');
    await user.click(screen.getAllByRole('button', { name: 'Periksa' })[0]);
    expect(score()).toBe('3 / 10');
  });
});
