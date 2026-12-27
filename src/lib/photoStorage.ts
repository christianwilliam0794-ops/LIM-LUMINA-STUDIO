import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebase';

export const CLOUD_PHOTO_SCHEME = 'cloud-photo://';
export const MAX_RAW_PHOTO_BYTES = 12 * 1024 * 1024; // 12 MB raw upload before compression
const MAX_COMPRESSED_BYTES = 680 * 1024; // safely below 700 KB rule limit
const MAX_DIMENSION = 1080;
const PHOTO_CACHE_NAME = 'lim-lumina-media-v1';

const resolvedPhotoCache = new Map<string, string>();
const inflightPhotoResolves = new Map<string, Promise<string>>();

export function isCloudPhotoUrl(url?: string): boolean {
  return Boolean(url && url.startsWith(CLOUD_PHOTO_SCHEME));
}

function parseCloudPhotoUrl(url: string): { invitationId: string; photoId: string } | null {
  if (!isCloudPhotoUrl(url)) return null;
  const rest = url.slice(CLOUD_PHOTO_SCHEME.length).trim();
  const [invitationId, photoId] = rest.split('/');
  if (!invitationId || !photoId) return null;
  return { invitationId, photoId };
}

function getCacheKey(invitationId: string, photoId: string): string {
  return `https://lim-lumina.local/media/${encodeURIComponent(invitationId)}/${encodeURIComponent(photoId)}`;
}

export function validatePhotoFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const isImageExt = /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(lower);
  const isImageMime = file.type ? file.type.startsWith('image/') : false;
  if (!isImageExt && !isImageMime) {
    return 'Format gambar belum didukung. Gunakan JPG, PNG, atau WEBP.';
  }
  if (file.size <= 0) {
    return 'File gambar kosong atau tidak dapat dibaca.';
  }
  if (file.size > MAX_RAW_PHOTO_BYTES) {
    return 'Ukuran gambar terlalu besar (maks. 12 MB sebelum kompresi).';
  }
  return null;
}

async function compressImageToBytes(file: File): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gambar tidak dapat diproses oleh browser ini.'));
      el.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      if (width >= height) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Kanvas kompresi gambar tidak tersedia.');
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Prefer WebP for smaller footprint; fallback to JPEG
    const qualities = [0.82, 0.72, 0.6];
    for (const mimeType of ['image/webp', 'image/jpeg']) {
      for (const q of qualities) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mimeType, q),
        );
        if (blob && blob.size > 0 && blob.size <= MAX_COMPRESSED_BYTES) {
          return {
            bytes: new Uint8Array(await blob.arrayBuffer()),
            mimeType: blob.type || mimeType,
          };
        }
      }
    }

    // Final tighter resize fallback
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(1, Math.round(canvas.width * 0.7));
    smallCanvas.height = Math.max(1, Math.round(canvas.height * 0.7));
    const smallCtx = smallCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        smallCanvas.toBlob(resolve, 'image/jpeg', 0.65),
      );
      if (blob && blob.size > 0 && blob.size <= MAX_COMPRESSED_BYTES) {
        return {
          bytes: new Uint8Array(await blob.arrayBuffer()),
          mimeType: 'image/jpeg',
        };
      }
    }

    throw new Error('Ukuran gambar masih terlalu besar setelah kompresi. Gunakan foto lebih kecil.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function cachePhotoBlob(
  invitationId: string,
  photoId: string,
  blob: Blob,
  mimeType: string,
): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(PHOTO_CACHE_NAME);
    await cache.put(
      getCacheKey(invitationId, photoId),
      new Response(blob, { headers: { 'Content-Type': mimeType } }),
    );
  } catch {
    // Ignore CacheStorage restrictions
  }
}

async function readCachedPhotoBlob(invitationId: string, photoId: string): Promise<Blob | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(PHOTO_CACHE_NAME);
    const res = await cache.match(getCacheKey(invitationId, photoId));
    if (!res) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export async function uploadGalleryPhoto(
  invitationId: string,
  file: File,
): Promise<{ url: string; previewUrl: string; caption: string }> {
  const errorMsg = validatePhotoFile(file);
  if (errorMsg) {
    throw new Error(errorMsg);
  }

  const { bytes, mimeType } = await compressImageToBytes(file);
  const photoId = `p${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  await setDoc(doc(db, 'invitations', invitationId, 'media', photoId), {
    mimeType,
    data: Bytes.fromUint8Array(bytes),
    createdAt: serverTimestamp(),
  });

  const url = `${CLOUD_PHOTO_SCHEME}${invitationId}/${photoId}`;
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  const previewUrl = URL.createObjectURL(blob);
  resolvedPhotoCache.set(url, previewUrl);
  void cachePhotoBlob(invitationId, photoId, blob, mimeType);

  const friendlyCaption = file.name
    .replace(/\.(jpe?g|png|webp|gif|heic|heif)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .slice(0, 60);

  return { url, previewUrl, caption: friendlyCaption };
}

export async function resolvePhotoUrl(url?: string): Promise<string> {
  const clean = (url || '').trim();
  if (!clean) return '';
  if (!isCloudPhotoUrl(clean)) return clean;

  const existing = resolvedPhotoCache.get(clean);
  if (existing) return existing;

  const inflight = inflightPhotoResolves.get(clean);
  if (inflight) return inflight;

  const parsed = parseCloudPhotoUrl(clean);
  if (!parsed) return '';

  const promise = (async (): Promise<string> => {
    try {
      const cached = await readCachedPhotoBlob(parsed.invitationId, parsed.photoId);
      if (cached && cached.size > 0) {
        const blobUrl = URL.createObjectURL(cached);
        resolvedPhotoCache.set(clean, blobUrl);
        return blobUrl;
      }

      const snap = await getDoc(doc(db, 'invitations', parsed.invitationId, 'media', parsed.photoId));
      if (!snap.exists()) return '';
      const data = snap.data() as { mimeType: string; data: Bytes };
      const mimeType = data.mimeType || 'image/jpeg';
      const rawBytes = data.data.toUint8Array();
      const copy = new Uint8Array(rawBytes.byteLength);
      copy.set(rawBytes);
      const blob = new Blob([copy.buffer], { type: mimeType });
      void cachePhotoBlob(parsed.invitationId, parsed.photoId, blob, mimeType);

      const blobUrl = URL.createObjectURL(blob);
      resolvedPhotoCache.set(clean, blobUrl);
      return blobUrl;
    } catch {
      return '';
    } finally {
      inflightPhotoResolves.delete(clean);
    }
  })();

  inflightPhotoResolves.set(clean, promise);
  return promise;
}

export async function deleteCloudPhoto(url?: string): Promise<void> {
  if (!url || !isCloudPhotoUrl(url)) return;
  resolvedPhotoCache.delete(url);
  const parsed = parseCloudPhotoUrl(url);
  if (!parsed) return;
  try {
    await deleteDoc(doc(db, 'invitations', parsed.invitationId, 'media', parsed.photoId));
  } catch {
    // Ignore cleanup errors
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(PHOTO_CACHE_NAME);
      await cache.delete(getCacheKey(parsed.invitationId, parsed.photoId));
    } catch {
      // Ignore cache delete errors
    }
  }
}

export async function deleteAllCloudPhotos(invitationId: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'invitations', invitationId, 'media'), limit(50)),
    );
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch {
    // Ignore cleanup errors
  }
}
