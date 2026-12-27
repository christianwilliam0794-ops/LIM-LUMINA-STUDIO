import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { addGuest, deleteGuest, toggleGuestSent } from '../lib/firestore';
import { buildInvitationUrl, copyToClipboard } from '../lib/shareUrl';
import {
  type Guest,
  type Invitation,
  type RsvpEntry,
  SCHEMA_LIMITS,
} from '../types';
import { ShareLinkBar } from './ShareLinkBar';

interface Props {
  invitation: Invitation;
  guests: Guest[];
  rsvps: RsvpEntry[];
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

type FilterStatus = 'all' | 'hadir' | 'tidak_hadir' | 'menunggu';

export function GuestManager({ invitation, guests, rsvps, onNotify }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [group, setGroup] = useState('Keluarga');
  const [quota, setQuota] = useState(2);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const rsvpByName = useMemo(() => {
    const map = new Map<string, RsvpEntry>();
    for (const r of rsvps) {
      const key = r.guestName.trim().toLowerCase();
      if (!map.has(key)) map.set(key, r);
    }
    return map;
  }, [rsvps]);

  const enrichedRows = useMemo(() => {
    return guests.map((g) => {
      const match = rsvpByName.get(g.name.trim().toLowerCase()) || null;
      const status: Exclude<FilterStatus, 'all'> = match ? match.attendance : 'menunggu';
      return { guest: g, rsvp: match, status };
    });
  }, [guests, rsvpByName]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRows.filter((row) => {
      if (filter !== 'all' && row.status !== filter) return false;
      if (!q) return true;
      return (
        row.guest.name.toLowerCase().includes(q) ||
        row.guest.group.toLowerCase().includes(q) ||
        row.guest.phone.toLowerCase().includes(q)
      );
    });
  }, [enrichedRows, search, filter]);

  const stats = useMemo(() => {
    const invitedPeople = guests.reduce((acc, g) => acc + g.quota, 0);
    const confirmedPeople = rsvps
      .filter((r) => r.attendance === 'hadir')
      .reduce((acc, r) => acc + r.guestCount, 0);
    const declinedCount = rsvps.filter((r) => r.attendance === 'tidak_hadir').length;
    const sentCount = guests.filter((g) => g.sent).length;
    return { invitedPeople, confirmedPeople, declinedCount, sentCount };
  }, [guests, rsvps]);

  const buildPersonalUrl = (guestName: string) =>
    buildInvitationUrl(invitation.slug, guestName);

  const handleCopyWhatsapp = async (guest: Guest) => {
    const link = buildPersonalUrl(guest.name);
    const text = (invitation.whatsappTemplate || 'Halo {nama}, silakan buka {tautan}')
      .replaceAll('{nama}', guest.name)
      .replaceAll('{judul}', invitation.title)
      .replaceAll('{acara}', invitation.primaryNames)
      .replaceAll('{tautan}', link);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(guest.id);
      onNotify(`Pesan WhatsApp untuk ${guest.name} disalin.`);
      window.setTimeout(() => setCopiedId(null), 2000);
    } else {
      onNotify('Gagal menyalin pesan otomatis.', 'error');
    }
  };

  const handleCopyLink = async (guest: Guest) => {
    const ok = await copyToClipboard(buildPersonalUrl(guest.name));
    if (ok) {
      onNotify(`Tautan personal untuk ${guest.name} disalin.`);
    } else {
      onNotify('Gagal menyalin tautan.', 'error');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      await addGuest(invitation.id, { name, phone, group, quota });
      setName('');
      setPhone('');
      setQuota(2);
      onNotify('Tamu berhasil ditambahkan.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menambah tamu.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Nama', 'Grup', 'Telepon', 'Kuota', 'Terkirim', 'Status RSVP', 'Jumlah Hadir', 'Tautan'];
    const lines = enrichedRows.map(({ guest, rsvp, status }) => [
      guest.name,
      guest.group,
      guest.phone,
      String(guest.quota),
      guest.sent ? 'Ya' : 'Belum',
      status === 'hadir' ? 'Hadir' : status === 'tidak_hadir' ? 'Tidak Hadir' : 'Menunggu',
      rsvp && rsvp.attendance === 'hadir' ? String(rsvp.guestCount) : '0',
      buildPersonalUrl(guest.name),
    ]);
    const csv = [headers, ...lines]
      .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daftar-tamu-${invitation.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('File CSV daftar tamu berhasil diunduh.');
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6 sm:space-y-8">
      {/* Header + Export */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3DCD2] pb-5 sm:pb-6">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1917]">Manajemen Tamu & RSVP</h2>
          <p className="text-sm text-[#6B645C] mt-1">
            Daftar tamu bersifat privat. Bagikan tautan personal agar sapaan otomatis tampil di sampul undangan.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={guests.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white text-[#1C1917] border border-[#D9D0C3] hover:bg-[#F4F0E8] disabled:opacity-50 transition-colors whitespace-nowrap self-start"
        >
          <Download className="w-3.5 h-3.5" />
          Ekspor CSV
        </button>
      </div>

      {/* General Share Link */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[#44403C]">Tautan Undangan Umum</p>
        <ShareLinkBar
          slug={invitation.slug}
          status={invitation.status}
          title={invitation.title}
          primaryNames={invitation.primaryNames}
          whatsappTemplate={invitation.whatsappTemplate}
          onNotify={onNotify}
        />
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E3DCD2] bg-white divide-x divide-y lg:divide-y-0 divide-[#E3DCD2]">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#6B645C] mb-1">Total Undangan Tamu</p>
          <p className="font-mono text-2xl tabular-nums text-[#1C1917]">{guests.length}</p>
          <p className="text-xs text-[#6B645C] mt-0.5 font-mono tabular-nums">
            {stats.invitedPeople} kuota orang
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#6B645C] mb-1">Sudah Dikirim</p>
          <p className="font-mono text-2xl tabular-nums text-[#1C1917]">{stats.sentCount}</p>
          <p className="text-xs text-[#6B645C] mt-0.5">ditandai terkirim</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#6B645C] mb-1">Konfirmasi Hadir</p>
          <p className="font-mono text-2xl tabular-nums text-[#166534]">{stats.confirmedPeople}</p>
          <p className="text-xs text-[#6B645C] mt-0.5">total orang hadir</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#6B645C] mb-1">Tidak Hadir</p>
          <p className="font-mono text-2xl tabular-nums text-[#991B1B]">{stats.declinedCount}</p>
          <p className="text-xs text-[#6B645C] mt-0.5">konfirmasi berhalangan</p>
        </div>
      </div>

      {/* Add Guest Form */}
      <form
        onSubmit={handleAdd}
        className="border border-[#E3DCD2] bg-white p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-2 md:col-span-4">
          <label className="block text-xs font-medium text-[#44403C] mb-1">Nama Tamu</label>
          <input
            type="text"
            required
            maxLength={SCHEMA_LIMITS.GUEST_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Bpk. Arif & Keluarga"
            className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-[#44403C] mb-1">No. WhatsApp (opsional)</label>
          <input
            type="text"
            maxLength={SCHEMA_LIMITS.GUEST_PHONE_MAX}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0812..."
            className="w-full px-3 py-2 text-sm font-mono border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#44403C] mb-1">Grup</label>
          <input
            type="text"
            maxLength={SCHEMA_LIMITS.GUEST_GROUP_MAX}
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            placeholder="Keluarga"
            className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
          />
        </div>
        <div className="md:col-span-1">
          <label className="block text-xs font-medium text-[#44403C] mb-1">Kuota</label>
          <input
            type="number"
            min={1}
            max={10}
            value={quota}
            onChange={(e) => setQuota(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm font-mono border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={adding}
            className="w-full py-2 px-4 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah
          </button>
        </div>
      </form>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative max-w-xs w-full">
          <Search className="w-4 h-4 text-[#6B645C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau grup..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#D9D0C3] bg-white focus:outline-none focus:border-[#1C1917]"
          />
        </div>

        <div className="max-w-full overflow-x-auto self-start">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F1EDE6] border border-[#E3DCD2]">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'hadir', label: 'Hadir' },
                { id: 'tidak_hadir', label: 'Tidak Hadir' },
                { id: 'menunggu', label: 'Menunggu' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 min-h-[36px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === f.id ? 'bg-white text-[#1C1917]' : 'text-[#6B645C] hover:text-[#1C1917]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table (desktop) & Cards (mobile) */}
      <div className="border border-[#E3DCD2] bg-white">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="font-serif text-2xl text-[#1C1917] mb-1">
              {guests.length === 0 ? 'Daftar tamu masih kosong' : 'Tidak ada tamu yang cocok'}
            </p>
            <p className="text-sm text-[#6B645C]">
              {guests.length === 0
                ? 'Tambahkan nama tamu pada formulir di atas untuk mulai membuat tautan undangan personal.'
                : 'Coba ubah kata kunci pencarian atau filter status.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#EFEAE2]">
              {filtered.map(({ guest, rsvp, status }) => (
                <article key={guest.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#1C1917] truncate">{guest.name}</h3>
                      <p className="text-xs text-[#6B645C] mt-0.5">
                        {guest.group} · <span className="font-mono tabular-nums">{guest.quota}</span> kuota
                        {guest.phone ? ` · ${guest.phone}` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        status === 'hadir'
                          ? 'text-[#166534]'
                          : status === 'tidak_hadir'
                            ? 'text-[#991B1B]'
                            : 'text-[#92400E]'
                      }`}
                    >
                      {status === 'hadir'
                        ? `Hadir (${rsvp?.guestCount || 1})`
                        : status === 'tidak_hadir'
                          ? 'Tidak Hadir'
                          : 'Menunggu'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleGuestSent(invitation.id, guest)}
                      className={`font-medium underline underline-offset-4 ${
                        guest.sent ? 'text-[#166534]' : 'text-[#6B645C]'
                      }`}
                    >
                      {guest.sent ? 'Sudah dikirim' : 'Tandai terkirim'}
                    </button>
                  </div>

                  <div className="grid grid-cols-[1fr_1fr_auto] gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(guest)}
                      className="min-h-[40px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#44403C] border border-[#D9D0C3] bg-white hover:bg-[#F1EDE6]"
                    >
                      <Copy className="w-3.5 h-3.5" /> Tautan
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyWhatsapp(guest)}
                      className="min-h-[40px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#1B3B2B] border border-[#1B3B2B]/30 bg-[#EEF2EF]/60 hover:bg-[#EEF2EF]"
                    >
                      {copiedId === guest.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Disalin
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" /> Salin WA
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${guest.name}`}
                      onClick={() => {
                        void deleteGuest(invitation.id, guest.id).then(() =>
                          onNotify(`${guest.name} dihapus dari daftar.`),
                        );
                      }}
                      className="w-10 min-h-[40px] inline-flex items-center justify-center text-[#991B1B]/85 border border-[#E3DCD2] bg-white hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E3DCD2] bg-[#FBF9F5] text-xs font-medium text-[#6B645C]">
                    <th className="px-4 py-3">Nama Tamu</th>
                    <th className="px-4 py-3">Grup</th>
                    <th className="px-4 py-3 text-right">Kuota</th>
                    <th className="px-4 py-3">Status RSVP</th>
                    <th className="px-4 py-3">Terkirim</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE2] text-sm">
                  {filtered.map(({ guest, rsvp, status }) => (
                    <tr key={guest.id} className="hover:bg-[#FBF9F5]/80 transition-colors">
                      <td className="px-4 py-3 font-medium text-[#1C1917]">
                        {guest.name}
                        {guest.phone && (
                          <span className="block text-xs font-mono font-normal text-[#6B645C]">
                            {guest.phone}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#57534E]">{guest.group}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#44403C]">
                        {guest.quota}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {status === 'hadir' ? (
                          <span className="text-[#166534] font-medium">
                            Hadir ({rsvp?.guestCount || 1} orang)
                          </span>
                        ) : status === 'tidak_hadir' ? (
                          <span className="text-[#991B1B] font-medium">Tidak Hadir</span>
                        ) : (
                          <span className="text-[#92400E]">Menunggu</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleGuestSent(invitation.id, guest)}
                          className={`text-xs font-medium hover:underline whitespace-nowrap ${
                            guest.sent ? 'text-[#166534]' : 'text-[#6B645C]'
                          }`}
                        >
                          {guest.sent ? 'Sudah dikirim' : 'Tandai terkirim'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyLink(guest)}
                            title="Salin Tautan Personal"
                            className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F1EDE6] transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyWhatsapp(guest)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1B3B2B] border border-[#1B3B2B]/25 hover:bg-[#EEF2EF] transition-colors whitespace-nowrap"
                          >
                            {copiedId === guest.id ? (
                              <>
                                <Check className="w-3 h-3" /> Disalin
                              </>
                            ) : (
                              <>
                                <Send className="w-3 h-3" /> Salin WA
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void deleteGuest(invitation.id, guest.id).then(() =>
                                onNotify(`${guest.name} dihapus dari daftar.`),
                              );
                            }}
                            title="Hapus Tamu"
                            className="p-1.5 text-[#991B1B]/80 hover:text-[#991B1B] hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
