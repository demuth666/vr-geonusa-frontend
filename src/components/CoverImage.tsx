import { useState } from 'react';

/** Foto bawaan per situs di public/assets/images — dipakai bila URL backend gagal dimuat. */
const LOCAL_COVERS: Record<string, string> = {
  borobudur: '/assets/images/borobudur.jpg',
  prambanan: '/assets/images/prambanan.jpg',
};

function localCover(slug?: string): string {
  return (slug && LOCAL_COVERS[slug]) || LOCAL_COVERS.borobudur;
}

/**
 * <img> untuk cover situs. `cover_image_url` datang dari backend (object
 * storage); kalau berkasnya hilang/404, jatuh ke foto lokal supaya kartu
 * tidak tampil kosong dengan ikon gambar rusak.
 */
export default function CoverImage({
  src,
  slug,
  alt,
  className,
}: {
  src?: string | null;
  slug?: string;
  alt: string;
  className?: string;
}) {
  const fallback = localCover(slug);
  const [failed, setFailed] = useState(false);
  const url = !src || failed ? fallback : src;
  return (
    <img
      className={className}
      src={url}
      alt={alt}
      onError={() => {
        if (url !== fallback) setFailed(true);
      }}
    />
  );
}
