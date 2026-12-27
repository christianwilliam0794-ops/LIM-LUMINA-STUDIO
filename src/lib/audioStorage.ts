import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, storage } from './firebase';

export const CLOUD_AUDIO_SCHEME = 'cloud-audio://';
export const MAX_STORAGE_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB when Firebase Storage is active
export const MAX_CLOUD_AUDIO_BYTES = 6 * 1024 * 1024; // 6 MB chunked cloud fallback
export const AUDIO_CHUNK_SIZE = 700 * 1024; // 700 KB binary per doc (< 750 KB rule limit & 1 MB doc cap)
const AUDIO_CACHE_NAME = 'lim-lumina-audio-v1';

const ALLOWED_EXTENSIONS = ['mp3', 'm4a', 'wav', 'ogg', 'aac', 'webm'];

const ALLOWED_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/webm',
]);

export interface AudioUploadResult {
  downloadUrl: string;
  fileName: string;
  storagePath: string;
  provider: 'storage' | 'cloud';
}

let storageBucketStatus: 'unknown' | 'available' | 'unavailable' = 'unknown';
const resolvedUrlCache = new Map<string, string>();
const inflightResolves = new Map<string, Promise<string>>();

export function isCloudAudioUrl(url?: string): boolean {
  return Boolean(url && url.startsWith(CLOUD_AUDIO_SCHEME));
}

export function isUploadedAudioUrl(url?: string): boolean {
  return Boolean(
    url &&
      (url.startsWith(CLOUD_AUDIO_SCHEME) || url.includes('firebasestorage.googleapis.com')),
  );
}

function parseCloudAudioUrl(url: string): { invitationId: string; version: string } | null {
  if (!isCloudAudioUrl(url)) return null;
  const rest = url.slice(CLOUD_AUDIO_SCHEME.length).trim();
  const [invitationId, version] = rest.split('/');
  if (!invitationId || !version) return null;
  return { invitationId, version };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getAudioExtension(file: File): string {
  const parts = file.name.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts.pop() || '' : '';
  if (ALLOWED_EXTENSIONS.includes(ext)) return ext;
  if (file.type === 'audio/mpeg' || file.type === 'audio/mp3') return 'mp3';
  if (file.type === 'audio/mp4' || file.type === 'audio/m4a' || file.type === 'audio/x-m4a') return 'm4a';
  if (file.type === 'audio/wav' || file.type === 'audio/x-wav') return 'wav';
  if (file.type === 'audio/ogg') return 'ogg';
  if (file.type === 'audio/aac') return 'aac';
  if (file.type === 'audio/webm') return 'webm';
  return 'mp3';
}

export function resolveAudioMimeType(file: File): string {
  if (file.type && file.type.startsWith('audio/')) {
    return file.type.toLowerCase();
  }
  const ext = getAudioExtension(file);
  if (ext === 'mp3') return 'audio/mpeg';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'ogg') return 'audio/ogg';
  if (ext === 'aac') return 'audio/aac';
  if (ext === 'webm') return 'audio/webm';
  return 'audio/mpeg';
}

export function validateAudioFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(`.${ext}`));
  const hasAllowedMime = file.type
    ? ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) || file.type.startsWith('audio/')
    : false;

  if (!hasAllowedExt && !hasAllowedMime) {
    return 'Format file belum didukung. Gunakan file audio MP3, M4A, WAV, OGG, AAC, atau WEBM.';
  }

  if (file.size <= 0) {
    return 'File audio kosong atau tidak dapat dibaca.';
  }

  const maxBytes =
    storageBucketStatus === 'available' ? MAX_STORAGE_AUDIO_BYTES : MAX_CLOUD_AUDIO_BYTES;
  if (file.size > maxBytes) {
    const label = storageBucketStatus === 'available' ? '10 MB' : '6 MB';
    return `Ukuran file terlalu besar (${formatFileSize(file.size)}). Maksimal ${label}.`;
  }

  return null;
}

async function checkStorageBucketAvailable(): Promise<boolean> {
  if (storageBucketStatus === 'available') return true;
  if (storageBucketStatus === 'unavailable') return false;

  const bucket = firebaseConfig.storageBucket;
  if (!bucket) {
    storageBucketStatus = 'unavailable';
    return false;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`https://firebasestorage.googleapis.com/v0/b/${bucket}/o`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (res.status === 404) {
      storageBucketStatus = 'unavailable';
      return false;
    }
    storageBucketStatus = 'available';
    return true;
  } catch {
    storageBucketStatus = 'unavailable';
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

function uploadViaFirebaseStorage(
  ownerId: string,
  invitationId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<AudioUploadResult> {
  const ext = getAudioExtension(file);
  const storagePath = `invitations/${ownerId}/${invitationId}/audio-${Date.now()}.${ext}`;
  const storageRef = ref(storage, storagePath);
  const contentType = resolveAudioMimeType(file);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType,
      customMetadata: {
        originalName: file.name.slice(0, 150),
      },
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({
            downloadUrl,
            fileName: file.name.slice(0, 150),
            storagePath,
            provider: 'storage',
          });
        } catch (error) {
          reject(error);
        }
      },
    );
  });
}

async function uploadViaFirestoreCloud(
  invitationId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<AudioUploadResult> {
  if (file.size > MAX_CLOUD_AUDIO_BYTES) {
    throw new Error(
      `Ukuran file (${formatFileSize(file.size)}) melebihi batas unggah cloud langsung 6 MB. Kompres lagu di bawah 6 MB atau tempel tautan MP3.`,
    );
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const totalChunks = Math.ceil(buffer.byteLength / AUDIO_CHUNK_SIZE);
  const version = String(Date.now());
  const mimeType = resolveAudioMimeType(file);

  onProgress?.(5);

  for (let i = 0; i < totalChunks; i += 1) {
    const start = i * AUDIO_CHUNK_SIZE;
    const end = Math.min(buffer.byteLength, start + AUDIO_CHUNK_SIZE);
    const chunkBytes = buffer.slice(start, end);
    const chunkId = `v${version}_c${i}`;

    await setDoc(doc(db, 'invitations', invitationId, 'audio', chunkId), {
      index: i,
      total: totalChunks,
      version,
      mimeType,
      data: Bytes.fromUint8Array(chunkBytes),
      createdAt: serverTimestamp(),
    });

    const progress = Math.min(98, Math.round(((i + 1) / totalChunks) * 95));
    onProgress?.(progress);
  }

  // Best-effort cleanup of older audio versions so storage stays compact
  void deleteCloudAudioChunks(invitationId, version);

  const downloadUrl = `${CLOUD_AUDIO_SCHEME}${invitationId}/${version}`;
  // Pre-seed browser cache so instant playback works with zero re-reads
  void cacheAudioBlob(invitationId, version, new Blob([buffer], { type: mimeType }), mimeType);

  onProgress?.(100);
  return {
    downloadUrl,
    fileName: file.name.slice(0, 150),
    storagePath: `invitations/${invitationId}/audio/${version}`,
    provider: 'cloud',
  };
}

export async function uploadCustomAudio(
  ownerId: string,
  invitationId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<AudioUploadResult> {
  const canUseStorage = await checkStorageBucketAvailable();
  if (canUseStorage) {
    try {
      return await uploadViaFirebaseStorage(ownerId, invitationId, file, onProgress);
    } catch {
      storageBucketStatus = 'unavailable';
    }
  }

  try {
    return await uploadViaFirestoreCloud(invitationId, file, onProgress);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('6 MB')) {
      throw err;
    }
    if (msg.toLowerCase().includes('quota')) {
      throw new Error(
        'Kuota cloud harian sedang penuh. Coba lagi besok atau tempel tautan MP3 langsung.',
      );
    }
    if (msg.toLowerCase().includes('permission')) {
      throw new Error(
        'Izin unggah ditolak. Pastikan Anda sudah masuk dengan akun Google pemilik undangan ini.',
      );
    }
    throw new Error(
      'Gagal mengunggah lagu ke cloud. Pastikan koneksi stabil dan ukuran file maksimal 6 MB.',
    );
  }
}

export async function deleteCloudAudioChunks(
  invitationId: string,
  keepVersion?: string,
): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'invitations', invitationId, 'audio'), limit(50)),
    );
    const targets = snap.docs.filter((d) => !keepVersion || d.data()?.version !== keepVersion);
    await Promise.all(targets.map((d) => deleteDoc(d.ref)));
  } catch {
    // Ignore cleanup errors
  }
}

export async function deleteCustomAudioByUrl(url: string, invitationId?: string): Promise<void> {
  if (!url) return;
  resolvedUrlCache.delete(url);

  if (isCloudAudioUrl(url)) {
    const parsed = parseCloudAudioUrl(url);
    const targetInvId = parsed?.invitationId || invitationId;
    if (targetInvId) {
      await deleteCloudAudioChunks(targetInvId);
    }
    if (parsed && typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        await cache.delete(getCacheKey(parsed.invitationId, parsed.version));
      } catch {
        // Ignore cache delete failure
      }
    }
    return;
  }

  if (url.includes('firebasestorage.googleapis.com')) {
    try {
      const storageRef = ref(storage, url);
      await deleteObject(storageRef);
    } catch {
      // Ignore cleanup errors for deleted or inaccessible external objects
    }
  }
}

function getCacheKey(invitationId: string, version: string): string {
  return `https://lim-lumina.local/audio/${encodeURIComponent(invitationId)}/${encodeURIComponent(version)}`;
}

async function cacheAudioBlob(
  invitationId: string,
  version: string,
  blob: Blob,
  mimeType: string,
): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const response = new Response(blob, {
      headers: { 'Content-Type': mimeType || 'audio/mpeg' },
    });
    await cache.put(getCacheKey(invitationId, version), response);
  } catch {
    // CacheStorage may be unavailable in restricted private browsing modes
  }
}

async function readCachedAudioBlob(invitationId: string, version: string): Promise<Blob | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const res = await cache.match(getCacheKey(invitationId, version));
    if (!res) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export async function resolveAudioPlayableUrl(musicUrl?: string): Promise<string> {
  const clean = (musicUrl || '').trim();
  if (!clean) return '';
  if (!isCloudAudioUrl(clean)) return clean;

  const existing = resolvedUrlCache.get(clean);
  if (existing) return existing;

  const inflight = inflightResolves.get(clean);
  if (inflight) return inflight;

  const parsed = parseCloudAudioUrl(clean);
  if (!parsed) return '';

  const promise = (async (): Promise<string> => {
    try {
      // 1. Check browser CacheStorage first (0 Firestore reads on repeat opens)
      const cachedBlob = await readCachedAudioBlob(parsed.invitationId, parsed.version);
      if (cachedBlob && cachedBlob.size > 0) {
        const blobUrl = URL.createObjectURL(cachedBlob);
        resolvedUrlCache.set(clean, blobUrl);
        return blobUrl;
      }

      // 2. Fetch binary chunks from Firestore subcollection
      const q = query(
        collection(db, 'invitations', parsed.invitationId, 'audio'),
        where('version', '==', parsed.version),
        limit(12),
      );
      const snap = await getDocs(q);
      if (snap.empty) return '';

      const chunks = snap.docs
        .map((d) => d.data() as { index: number; total: number; mimeType: string; data: Bytes })
        .sort((a, b) => a.index - b.index);

      const byteArrays = chunks.map((c) => c.data.toUint8Array());
      const totalLen = byteArrays.reduce((sum, arr) => sum + arr.byteLength, 0);
      const combined = new Uint8Array(totalLen);
      let offset = 0;
      for (const arr of byteArrays) {
        combined.set(arr, offset);
        offset += arr.byteLength;
      }

      const mimeType = chunks[0]?.mimeType || 'audio/mpeg';
      const blob = new Blob([combined], { type: mimeType });
      void cacheAudioBlob(parsed.invitationId, parsed.version, blob, mimeType);

      const blobUrl = URL.createObjectURL(blob);
      resolvedUrlCache.set(clean, blobUrl);
      return blobUrl;
    } catch {
      return '';
    } finally {
      inflightResolves.delete(clean);
    }
  })();

  inflightResolves.set(clean, promise);
  return promise;
}

export function formatTrackDisplayName(fileName?: string): string {
  const clean = (fileName || '').trim();
  if (!clean) return 'Lagu Kustom';
  return clean.replace(/\.(mp3|m4a|wav|ogg|aac|webm)$/i, '').slice(0, 48);
}
