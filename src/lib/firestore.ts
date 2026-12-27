import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { type User as FirebaseUser } from 'firebase/auth';
import {
  type AttendanceStatus,
  type Guest,
  type Invitation,
  type InvitationDraft,
  OperationType,
  type RsvpEntry,
  SCHEMA_LIMITS,
  slugify,
  type UserProfile,
} from '../types';
import { deleteCloudAudioChunks } from './audioStorage';
import { db, handleFirestoreError } from './firebase';
import { deleteAllCloudPhotos } from './photoStorage';

function trimStr(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

function sanitizeDraft(draft: InvitationDraft): InvitationDraft {
  const safeSlug = slugify(draft.slug);
  return {
    slug: safeSlug,
    eventType: draft.eventType,
    themeId: draft.themeId,
    accentColor: draft.accentColor,
    status: draft.status,
    title: trimStr(draft.title, SCHEMA_LIMITS.TITLE_MAX) || 'Undangan Baru',
    subtitle: trimStr(draft.subtitle, SCHEMA_LIMITS.SUBTITLE_MAX),
    primaryNames: trimStr(draft.primaryNames, SCHEMA_LIMITS.PRIMARY_NAMES_MAX) || 'Nama Utama',
    secondaryNames: trimStr(draft.secondaryNames, SCHEMA_LIMITS.SECONDARY_NAMES_MAX),
    eventDateIso: trimStr(draft.eventDateIso, 40) || new Date().toISOString().slice(0, 16),
    city: trimStr(draft.city, SCHEMA_LIMITS.CITY_MAX),
    quote: trimStr(draft.quote, SCHEMA_LIMITS.QUOTE_MAX),
    quoteSource: trimStr(draft.quoteSource, SCHEMA_LIMITS.QUOTE_SOURCE_MAX),
    story: trimStr(draft.story, SCHEMA_LIMITS.STORY_MAX),
    coverImage: trimStr(draft.coverImage, SCHEMA_LIMITS.URL_MAX),
    secondaryImage: trimStr(draft.secondaryImage, SCHEMA_LIMITS.URL_MAX),
    sessions: (draft.sessions || []).slice(0, SCHEMA_LIMITS.SESSIONS_MAX).map((s) => ({
      title: trimStr(s.title, 80),
      dateLabel: trimStr(s.dateLabel, 80),
      timeLabel: trimStr(s.timeLabel, 60),
      venue: trimStr(s.venue, 120),
      address: trimStr(s.address, 220),
      mapUrl: trimStr(s.mapUrl, 300),
    })),
    giftAccounts: (draft.giftAccounts || []).slice(0, SCHEMA_LIMITS.GIFT_ACCOUNTS_MAX).map((g) => ({
      bankName: trimStr(g.bankName, 60),
      accountNumber: trimStr(g.accountNumber, 50),
      accountHolder: trimStr(g.accountHolder, 100),
    })),
    whatsappTemplate: trimStr(draft.whatsappTemplate, SCHEMA_LIMITS.WHATSAPP_TEMPLATE_MAX),
    allowRsvp: Boolean(draft.allowRsvp),
    allowGuestbook: Boolean(draft.allowGuestbook),
    musicEnabled: draft.musicEnabled ?? true,
    musicTrack: draft.musicTrack || 'senandung_pagi',
    musicUrl: trimStr(draft.musicUrl || '', SCHEMA_LIMITS.URL_MAX),
    musicFileName: trimStr(draft.musicFileName || '', SCHEMA_LIMITS.MUSIC_FILE_NAME_MAX),
    galleryTitle: trimStr(draft.galleryTitle || 'Galeri Momen', SCHEMA_LIMITS.GALLERY_TITLE_MAX),
    gallerySubtitle: trimStr(
      draft.gallerySubtitle || 'Potret Perjalanan',
      SCHEMA_LIMITS.GALLERY_SUBTITLE_MAX,
    ),
    galleryLayout:
      draft.galleryLayout === 'grid' || draft.galleryLayout === 'carousel'
        ? draft.galleryLayout
        : 'editorial',
    galleryImages: (draft.galleryImages || [])
      .slice(0, SCHEMA_LIMITS.GALLERY_IMAGES_MAX)
      .filter((img) => Boolean(img?.url?.trim()))
      .map((img) => ({
        url: trimStr(img.url, SCHEMA_LIMITS.URL_MAX),
        caption: trimStr(img.caption || '', SCHEMA_LIMITS.GALLERY_CAPTION_MAX),
      })),
    sectionsConfig: (draft.sectionsConfig || []).slice(0, 10).map((sec) => ({
      key: sec.key,
      enabled: Boolean(sec.enabled),
      label: trimStr(sec.label || '', SCHEMA_LIMITS.SECTION_LABEL_MAX),
    })),
  };
}

export async function ensureUserProfile(user: FirebaseUser): Promise<UserProfile | null> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profilePayload = {
      uid: user.uid,
      displayName: trimStr(user.displayName || user.email?.split('@')[0] || 'Pengguna Lim Lumina Studio', 120),
      email: trimStr(user.email || '', 200),
      photoURL: trimStr(user.photoURL || '', 500),
      businessName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return profilePayload as unknown as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkSlugAvailability(slug: string, currentInvitationId?: string): Promise<boolean> {
  const clean = slugify(slug);
  if (clean.length < SCHEMA_LIMITS.SLUG_MIN || !SCHEMA_LIMITS.SLUG_REGEX.test(clean)) {
    return false;
  }
  const path = `slugs/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'slugs', clean));
    if (!snap.exists()) return true;
    const data = snap.data();
    return Boolean(currentInvitationId && data?.invitationId === currentInvitationId);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createInvitationWithSlug(
  ownerId: string,
  draft: InvitationDraft,
): Promise<Invitation> {
  const clean = sanitizeDraft(draft);
  if (clean.slug.length < SCHEMA_LIMITS.SLUG_MIN || !SCHEMA_LIMITS.SLUG_REGEX.test(clean.slug)) {
    throw new Error('Alamat tautan (slug) minimal 3 karakter dan hanya boleh huruf kecil, angka, atau tanda hubung.');
  }

  const available = await checkSlugAvailability(clean.slug);
  if (!available) {
    throw new Error(`Tautan "${clean.slug}" sudah digunakan. Silakan pilih alamat lain.`);
  }

  const invRef = doc(collection(db, 'invitations'));
  const slugRef = doc(db, 'slugs', clean.slug);
  const path = `invitations/${invRef.id}`;

  const payload = {
    ...clean,
    ownerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(invRef, payload);
    batch.set(slugRef, {
      slug: clean.slug,
      invitationId: invRef.id,
      ownerId,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      ...clean,
      id: invRef.id,
      ownerId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateInvitationWithSlug(
  existing: Invitation,
  draft: InvitationDraft,
): Promise<Invitation> {
  const clean = sanitizeDraft(draft);
  if (clean.slug.length < SCHEMA_LIMITS.SLUG_MIN || !SCHEMA_LIMITS.SLUG_REGEX.test(clean.slug)) {
    throw new Error('Alamat tautan (slug) minimal 3 karakter dan hanya boleh huruf kecil, angka, atau tanda hubung.');
  }

  const slugChanged = clean.slug !== existing.slug;
  if (slugChanged) {
    const available = await checkSlugAvailability(clean.slug, existing.id);
    if (!available) {
      throw new Error(`Tautan "${clean.slug}" sudah digunakan. Silakan pilih alamat lain.`);
    }
  }

  const invRef = doc(db, 'invitations', existing.id);
  const path = `invitations/${existing.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(invRef, {
      ...clean,
      updatedAt: serverTimestamp(),
    });

    if (slugChanged) {
      batch.set(doc(db, 'slugs', clean.slug), {
        slug: clean.slug,
        invitationId: existing.id,
        ownerId: existing.ownerId,
        createdAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'slugs', existing.slug));
    }
    await batch.commit();

    return {
      ...existing,
      ...clean,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInvitation(invitation: Invitation): Promise<void> {
  const path = `invitations/${invitation.id}`;
  try {
    await deleteCloudAudioChunks(invitation.id);
    await deleteAllCloudPhotos(invitation.id);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'invitations', invitation.id));
    batch.delete(doc(db, 'slugs', invitation.slug));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserInvitations(ownerId: string): Promise<Invitation[]> {
  const path = 'invitations';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', ownerId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<Invitation, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getPublishedInvitationBySlug(slug: string): Promise<Invitation | null> {
  const clean = slugify(slug);
  if (!clean) return null;
  const slugPath = `slugs/${clean}`;
  try {
    const slugSnap = await getDoc(doc(db, 'slugs', clean));
    if (!slugSnap.exists()) return null;
    const invitationId = slugSnap.data()?.invitationId as string | undefined;
    if (!invitationId) return null;

    const invSnap = await getDoc(doc(db, 'invitations', invitationId));
    if (!invSnap.exists()) return null;
    return {
      ...(invSnap.data() as Omit<Invitation, 'id'>),
      id: invSnap.id,
    };
  } catch (error) {
    // Public read may be denied for drafts owned by someone else
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, slugPath);
  }
}

// --- Guests (private subcollection) ---
export function subscribeGuests(
  invitationId: string,
  onData: (guests: Guest[]) => void,
): Unsubscribe {
  const path = `invitations/${invitationId}/guests`;
  const q = query(collection(db, 'invitations', invitationId, 'guests'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<Guest, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'id'));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function addGuest(
  invitationId: string,
  input: { name: string; phone: string; group: string; quota: number },
): Promise<void> {
  const colRef = collection(db, 'invitations', invitationId, 'guests');
  const guestRef = doc(colRef);
  const path = `invitations/${invitationId}/guests/${guestRef.id}`;
  try {
    await setDoc(guestRef, {
      name: trimStr(input.name, SCHEMA_LIMITS.GUEST_NAME_MAX),
      phone: trimStr(input.phone, SCHEMA_LIMITS.GUEST_PHONE_MAX),
      group: trimStr(input.group || 'Umum', SCHEMA_LIMITS.GUEST_GROUP_MAX),
      quota: Math.min(10, Math.max(1, Math.round(input.quota || 2))),
      sent: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleGuestSent(invitationId: string, guest: Guest): Promise<void> {
  const path = `invitations/${invitationId}/guests/${guest.id}`;
  try {
    await updateDoc(doc(db, 'invitations', invitationId, 'guests', guest.id), {
      sent: !guest.sent,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGuest(invitationId: string, guestId: string): Promise<void> {
  const path = `invitations/${invitationId}/guests/${guestId}`;
  try {
    await deleteDoc(doc(db, 'invitations', invitationId, 'guests', guestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- RSVPs & Guestbook ---
export function subscribeRsvps(
  invitationId: string,
  onlyApproved: boolean,
  onData: (entries: RsvpEntry[]) => void,
): Unsubscribe {
  const path = `invitations/${invitationId}/rsvps`;
  const baseCol = collection(db, 'invitations', invitationId, 'rsvps');
  const q = onlyApproved
    ? query(baseCol, where('approved', '==', true), limit(100))
    : query(baseCol, limit(200));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<RsvpEntry, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => {
          const tA = (a.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
          const tB = (b.createdAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
          return tB - tA;
        });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function submitPublicRsvp(
  invitationId: string,
  input: { guestName: string; attendance: AttendanceStatus; guestCount: number; message: string },
): Promise<void> {
  const rsvpRef = doc(collection(db, 'invitations', invitationId, 'rsvps'));
  const path = `invitations/${invitationId}/rsvps/${rsvpRef.id}`;
  try {
    await setDoc(rsvpRef, {
      guestName: trimStr(input.guestName, SCHEMA_LIMITS.RSVP_NAME_MAX),
      attendance: input.attendance,
      guestCount: Math.min(5, Math.max(1, Math.round(input.guestCount || 1))),
      message: trimStr(input.message, SCHEMA_LIMITS.RSVP_MESSAGE_MAX),
      approved: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleRsvpApproval(invitationId: string, entry: RsvpEntry): Promise<void> {
  const path = `invitations/${invitationId}/rsvps/${entry.id}`;
  try {
    await updateDoc(doc(db, 'invitations', invitationId, 'rsvps', entry.id), {
      approved: !entry.approved,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRsvp(invitationId: string, rsvpId: string): Promise<void> {
  const path = `invitations/${invitationId}/rsvps/${rsvpId}`;
  try {
    await deleteDoc(doc(db, 'invitations', invitationId, 'rsvps', rsvpId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
