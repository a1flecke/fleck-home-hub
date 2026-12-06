export type NoticeTone = 'status' | 'warning' | 'alert';
export type CardTone = 'default' | 'warm' | 'subtle';
export type ButtonVariant = 'primary' | 'secondary' | 'danger';

export function noticeRole(tone: NoticeTone): 'status' | 'alert' {
  return tone === 'alert' ? 'alert' : 'status';
}

export function noticeClasses(tone: NoticeTone): string {
  if (tone === 'alert') return 'rounded-xl bg-rose-50 p-4 text-rose-950';
  if (tone === 'warning') return 'rounded-xl bg-amber-50 p-4 text-amber-950';
  return 'rounded-xl bg-teal-50 p-4 text-teal-900';
}

export function cardClasses(tone: CardTone = 'default'): string {
  if (tone === 'warm') return 'rounded-2xl bg-amber-50 p-5 shadow-sm';
  if (tone === 'subtle') return 'rounded-2xl bg-teal-50 p-5 shadow-sm';
  return 'rounded-2xl bg-white p-5 shadow-sm';
}

export function buttonClasses(variant: ButtonVariant = 'primary'): string {
  if (variant === 'secondary') return 'rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800';
  if (variant === 'danger') return 'rounded-xl border border-rose-700 px-4 py-3 font-semibold text-rose-800';
  return 'rounded-xl bg-teal-700 px-4 py-3 font-bold text-white';
}
