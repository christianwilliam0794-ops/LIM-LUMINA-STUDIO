import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { deleteRsvp, toggleRsvpApproval } from '../lib/firestore';
import { type Invitation, type RsvpEntry } from '../types';

interface Props {
  invitation: Invitation;
  rsvps: RsvpEntry[];
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

function formatDate(ts: unknown): string {
  if (!ts) return 'Baru saja';
  const asObj = ts as { toDate?: () => Date };
  const date = typeof asObj.toDate === 'function' ? asObj.toDate() : ts instanceof Date ? ts : null;
  if (!date || Number.isNaN(date.getTime())) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function GuestbookManager({ invitation, rsvps, onNotify }: Props) {
  const handleToggle = async (entry: RsvpEntry) => {
    try {
      await toggleRsvpApproval(invitation.id, entry);
      onNotify(
        entry.approved
          ? `Ucapan dari ${entry.guestName} disembunyikan dari publik.`
          : `Ucapan dari ${entry.guestName} ditampilkan kembali.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui status.', 'error');
    }
  };

  const handleDelete = async (entry: RsvpEntry) => {
    try {
      await deleteRsvp(invitation.id, entry.id);
      onNotify(`Data RSVP dari ${entry.guestName} dihapus.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    }
  };

  const totalConfirmedGuests = rsvps
    .filter((r) => r.attendance === 'hadir')
    .reduce((sum, r) => sum + r.guestCount, 0);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6 sm:space-y-8">
      <div className="border-b border-[#E3DCD2] pb-5 sm:pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl text-[#1C1917]">Buku Tamu & Moderasi RSVP</h2>
          <p className="text-sm text-[#6B645C] mt-1">
            Seluruh konfirmasi kehadiran dan ucapan dari tautan publik masuk secara real-time di sini.
          </p>
        </div>
        <div className="text-xs text-[#6B645C] font-mono tabular-nums">
          {rsvps.length} kiriman · {totalConfirmedGuests} orang hadir
        </div>
      </div>

      {rsvps.length === 0 ? (
        <div className="border border-[#E3DCD2] bg-white py-14 px-6 text-center">
          <p className="font-serif text-2xl text-[#1C1917] mb-2">Belum ada RSVP masuk</p>
          <p className="text-sm text-[#6B645C] max-w-md mx-auto">
            Pastikan undangan berstatus Terbit lalu bagikan tautan publik atau tautan personal WhatsApp kepada tamu Anda.
          </p>
        </div>
      ) : (
        <div className="border border-[#E3DCD2] bg-white divide-y divide-[#E3DCD2]">
          {rsvps.map((entry) => (
            <article
              key={entry.id}
              className={`p-4 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 sm:gap-5 ${
                entry.approved ? '' : 'bg-[#F7F4EE]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs mb-2">
                  <span className="font-semibold text-sm text-[#1C1917]">{entry.guestName}</span>
                  <span aria-hidden="true" className="text-[#C7BEB2]">·</span>
                  <span
                    className={
                      entry.attendance === 'hadir'
                        ? 'text-[#166534] font-medium'
                        : 'text-[#991B1B] font-medium'
                    }
                  >
                    {entry.attendance === 'hadir'
                      ? `Hadir (${entry.guestCount} orang)`
                      : 'Tidak Hadir'}
                  </span>
                  <span aria-hidden="true" className="text-[#C7BEB2]">·</span>
                  <span className="text-[#6B645C] font-mono tabular-nums">
                    {formatDate(entry.createdAt)}
                  </span>
                  {!entry.approved && (
                    <>
                      <span aria-hidden="true" className="text-[#C7BEB2]">·</span>
                      <span className="text-[#92400E] font-medium">Disembunyikan</span>
                    </>
                  )}
                </div>
                {entry.message ? (
                  <p className="text-sm text-[#44403C] leading-relaxed">{entry.message}</p>
                ) : (
                  <p className="text-xs italic text-[#8A8278]">Tanpa pesan ucapan.</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggle(entry)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#44403C] border border-[#D9D0C3] bg-white hover:bg-[#F4F0E8] transition-colors whitespace-nowrap"
                >
                  {entry.approved ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Sembunyikan
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" /> Tampilkan
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(entry)}
                  aria-label={`Hapus ucapan ${entry.guestName}`}
                  className="p-2 text-[#991B1B]/80 hover:text-[#991B1B] hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
