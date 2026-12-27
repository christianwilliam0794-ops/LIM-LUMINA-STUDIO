export type EventType = 'wedding' | 'birthday' | 'general';
export type ThemeId =
  | 'monograph'
  | 'gallery'
  | 'botanical'
  | 'atelier'
  | 'nocturne'
  | 'archway'
  | 'solstice'
  | 'velin';
export type AccentColor = 'forest' | 'bronze' | 'lapis';
export type MusicTrackId =
  | 'senandung_pagi'
  | 'malam_hangat'
  | 'ruang_teduh'
  | 'senja_abadi'
  | 'irama_janji'
  | 'custom';
export type InvitationStatus = 'draft' | 'published';
export type AttendanceStatus = 'hadir' | 'tidak_hadir';

export interface EventSession {
  title: string;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  address: string;
  mapUrl: string;
}

export interface GiftAccount {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export type GalleryLayout = 'editorial' | 'grid' | 'carousel';

export interface GalleryItem {
  url: string;
  caption: string;
}

export type SectionKey =
  | 'quote'
  | 'story'
  | 'gallery'
  | 'sessions'
  | 'gift'
  | 'rsvp'
  | 'guestbook';

export interface SectionConfig {
  key: SectionKey;
  enabled: boolean;
  label: string;
}

export interface Invitation {
  id: string;
  ownerId: string;
  slug: string;
  eventType: EventType;
  themeId: ThemeId;
  accentColor: AccentColor;
  status: InvitationStatus;
  title: string;
  subtitle: string;
  primaryNames: string;
  secondaryNames: string;
  eventDateIso: string;
  city: string;
  quote: string;
  quoteSource: string;
  story: string;
  coverImage: string;
  secondaryImage: string;
  sessions: EventSession[];
  giftAccounts: GiftAccount[];
  whatsappTemplate: string;
  allowRsvp: boolean;
  allowGuestbook: boolean;
  musicEnabled?: boolean;
  musicTrack?: MusicTrackId;
  musicUrl?: string;
  musicFileName?: string;
  galleryTitle?: string;
  gallerySubtitle?: string;
  galleryLayout?: GalleryLayout;
  galleryImages?: GalleryItem[];
  sectionsConfig?: SectionConfig[];
  createdAt: unknown;
  updatedAt: unknown;
}

export type InvitationDraft = Omit<Invitation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface Guest {
  id: string;
  name: string;
  phone: string;
  group: string;
  quota: number;
  sent: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface RsvpEntry {
  id: string;
  guestName: string;
  attendance: AttendanceStatus;
  guestCount: number;
  message: string;
  approved: boolean;
  createdAt: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  businessName?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  SLUG_MIN: 3,
  SLUG_MAX: 80,
  SLUG_REGEX: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  TITLE_MAX: 120,
  SUBTITLE_MAX: 180,
  PRIMARY_NAMES_MAX: 120,
  SECONDARY_NAMES_MAX: 240,
  CITY_MAX: 100,
  QUOTE_MAX: 400,
  QUOTE_SOURCE_MAX: 100,
  STORY_MAX: 1500,
  URL_MAX: 500,
  MUSIC_FILE_NAME_MAX: 150,
  WHATSAPP_TEMPLATE_MAX: 1000,
  SESSIONS_MAX: 6,
  GIFT_ACCOUNTS_MAX: 4,
  GALLERY_IMAGES_MAX: 12,
  GALLERY_CAPTION_MAX: 120,
  GALLERY_TITLE_MAX: 80,
  GALLERY_SUBTITLE_MAX: 140,
  SECTION_LABEL_MAX: 80,
  GUEST_NAME_MAX: 100,
  GUEST_PHONE_MAX: 30,
  GUEST_GROUP_MAX: 60,
  RSVP_NAME_MAX: 100,
  RSVP_MESSAGE_MAX: 500,
} as const;

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, SCHEMA_LIMITS.SLUG_MAX);
}
