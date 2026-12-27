export function buildInvitationUrl(slug: string, guestName?: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const cleanSlug = (slug || '').trim();
  if (!cleanSlug) return origin;
  const base = `${origin}/?u=${encodeURIComponent(cleanSlug)}`;
  const cleanGuest = (guestName || '').trim();
  if (!cleanGuest) return base;
  return `${base}&tamu=${encodeURIComponent(cleanGuest)}`;
}

export function buildShareMessage(params: {
  template?: string;
  guestName?: string;
  title: string;
  primaryNames: string;
  url: string;
}): string {
  const guest = params.guestName?.trim() || 'Bapak/Ibu/Saudara/i';
  const raw =
    params.template?.trim() ||
    'Assalamu’alaikum / Salam hangat {nama},\n\nDengan penuh syukur, kami mengundang Anda menghadiri {judul} {acara}. Informasi lengkap dapat dibuka melalui tautan berikut:\n{tautan}';
  return raw
    .replaceAll('{nama}', guest)
    .replaceAll('{judul}', params.title)
    .replaceAll('{acara}', params.primaryNames)
    .replaceAll('{tautan}', params.url);
}

export function buildWhatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback for restricted iframe contexts
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
