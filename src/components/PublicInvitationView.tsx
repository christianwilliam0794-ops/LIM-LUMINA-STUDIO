import { useEffect, useState } from 'react';
import { getPublishedInvitationBySlug, submitPublicRsvp, subscribeRsvps } from '../lib/firestore';
import { type AttendanceStatus, type Invitation, type RsvpEntry } from '../types';
import { InvitationPreview } from './InvitationPreview';

interface Props {
  slug: string;
  guestName: string;
  onGoHome: () => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

export function PublicInvitationView({ slug, guestName, onGoHome, onNotify }: Props) {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [rsvps, setRsvps] = useState<RsvpEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    void getPublishedInvitationBySlug(slug)
      .then((inv) => {
        if (!active) return;
        if (!inv) {
          setNotFound(true);
        } else {
          setInvitation(inv);
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!invitation?.id) return;
    return subscribeRsvps(invitation.id, true, setRsvps);
  }, [invitation?.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <p className="font-serif text-3xl text-[#1C1917]">Membuka undangan...</p>
          <p className="text-xs text-[#6B645C] font-mono">/?u={slug}</p>
        </div>
      </div>
    );
  }

  if (notFound || !invitation) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E3DCD2] p-8 text-center">
          <h1 className="font-serif text-3xl text-[#1C1917] mb-3">
            Undangan tidak ditemukan
          </h1>
          <p className="text-sm text-[#6B645C] leading-relaxed mb-6">
            Tautan <span className="font-mono">{slug}</span> belum dipublikasikan atau telah berubah. Pastikan Anda membuka tautan resmi dari penyelenggara acara.
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="px-5 py-2.5 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors whitespace-nowrap"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (entry: {
    guestName: string;
    attendance: AttendanceStatus;
    guestCount: number;
    message: string;
  }) => {
    await submitPublicRsvp(invitation.id, entry);
  };

  return (
    <InvitationPreview
      invitation={invitation}
      guestName={guestName}
      rsvps={rsvps}
      mode="public"
      onSubmitRsvp={handleSubmit}
      onNotify={onNotify}
    />
  );
}
