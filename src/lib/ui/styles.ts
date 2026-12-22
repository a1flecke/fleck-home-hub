export type NoticeTone = 'status' | 'warning' | 'alert';
export type CardTone = 'default' | 'warm' | 'subtle' | 'sunken';
export type CardPadding = 'none' | 'compact' | 'default' | 'spacious';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger' | 'dangerSolid';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'parent';
export type ChoreVisualStatus = 'todo' | 'pending_verification' | 'needs_rework' | 'verified';

export function noticeRole(tone: NoticeTone): 'status' | 'alert' {
  return tone === 'alert' ? 'alert' : 'status';
}

export function noticeClasses(tone: NoticeTone): string {
  const base = 'rounded-2xl border px-4 py-3.5 text-sm font-medium leading-relaxed shadow-2xs';
  if (tone === 'alert') return `${base} border-rose-200 bg-rose-50 text-rose-950`;
  if (tone === 'warning') return `${base} border-amber-200 bg-amber-50 text-amber-950`;
  return `${base} border-teal-200/80 bg-teal-50 text-teal-950`;
}

const CARD_PADDING: Record<CardPadding, string> = {
  none: '',
  compact: 'p-4',
  default: 'p-5 sm:p-6',
  spacious: 'p-6 sm:p-8'
};

export function cardClasses(tone: CardTone = 'default', padding: CardPadding = 'default'): string {
  const pad = CARD_PADDING[padding];
  const base = 'rounded-2xl border transition-shadow';
  if (tone === 'warm') {
    return `${base} border-amber-200/80 bg-amber-50/90 shadow-2xs ${pad}`.trim();
  }
  if (tone === 'subtle') {
    return `${base} border-teal-200/80 bg-teal-50/85 shadow-2xs ${pad}`.trim();
  }
  if (tone === 'sunken') {
    return `${base} border-stone-200/90 bg-stone-100/80 ${pad}`.trim();
  }
  return `${base} border-stone-200/90 bg-white shadow-[var(--shadow-card)] ${pad}`.trim();
}

const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-9 rounded-lg px-3 py-1.5 text-xs',
  md: 'min-h-11 rounded-xl px-4 py-2.5 text-sm',
  lg: 'min-h-12 rounded-xl px-5 py-3 text-base'
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  const base =
    'inline-flex cursor-pointer items-center justify-center gap-2 font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 active:translate-y-px disabled:pointer-events-none disabled:opacity-50';
  const sizing = BUTTON_SIZE[size];

  if (variant === 'secondary') {
    return `${base} ${sizing} border border-teal-700/85 bg-white text-teal-900 shadow-2xs hover:bg-teal-50/70`;
  }
  if (variant === 'ghost') {
    return `${base} ${sizing} border border-transparent bg-transparent text-stone-700 hover:bg-stone-200/60 hover:text-stone-950`;
  }
  if (variant === 'soft') {
    return `${base} ${sizing} border border-teal-200/80 bg-teal-50 text-teal-900 hover:bg-teal-100/80`;
  }
  if (variant === 'danger') {
    return `${base} ${sizing} border border-rose-700/80 bg-white text-rose-800 shadow-2xs hover:bg-rose-50`;
  }
  if (variant === 'dangerSolid') {
    return `${base} ${sizing} border border-rose-700 bg-rose-700 text-white shadow-xs hover:bg-rose-800`;
  }
  return `${base} ${sizing} border border-teal-700 bg-teal-700 font-bold text-white shadow-xs hover:bg-teal-800`;
}

export function badgeClasses(tone: BadgeTone = 'neutral'): string {
  const base = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight';
  if (tone === 'primary') return `${base} border-teal-200/80 bg-teal-50 text-teal-900`;
  if (tone === 'success') return `${base} border-emerald-200/90 bg-emerald-50 text-emerald-900`;
  if (tone === 'warning') return `${base} border-amber-300/80 bg-amber-100 text-amber-950`;
  if (tone === 'danger') return `${base} border-rose-200 bg-rose-100 text-rose-900`;
  if (tone === 'parent') return `${base} border-amber-200/90 bg-amber-50 text-amber-900`;
  return `${base} border-stone-200/90 bg-stone-100 text-stone-700`;
}

export function chipClasses(active: boolean): string {
  const base =
    'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
  if (active) {
    return `${base} border-teal-700 bg-teal-700 text-white shadow-2xs`;
  }
  return `${base} border-stone-300/90 bg-white text-stone-700 hover:border-stone-400 hover:bg-stone-50 hover:text-stone-950`;
}

export function segmentedTrackClasses(): string {
  return 'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-stone-200/90 bg-stone-100/90 p-1';
}

export function segmentedTabClasses(active: boolean): string {
  const base =
    'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
  if (active) {
    return `${base} bg-white font-semibold text-teal-950 shadow-xs`;
  }
  return `${base} font-medium text-stone-700 hover:bg-white/60 hover:text-stone-950`;
}

export function inputClasses(invalid = false): string {
  const base =
    'block min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-stone-900 shadow-2xs transition-colors placeholder:text-stone-400 focus:outline-none focus:ring-2';
  if (invalid) {
    return `${base} border-rose-600 focus:border-rose-700 focus:ring-rose-600/20`;
  }
  return `${base} border-stone-300 hover:border-stone-400 focus:border-teal-700 focus:ring-teal-700/20`;
}

export function choreStatusBadge(
  status: ChoreVisualStatus,
  isOverdue = false
): { label: string; tone: BadgeTone } {
  if (status === 'verified') return { label: 'Verified', tone: 'success' };
  if (status === 'pending_verification') return { label: 'Waiting for review', tone: 'warning' };
  if (status === 'needs_rework') return { label: 'Needs rework', tone: 'danger' };
  if (isOverdue) return { label: 'Overdue', tone: 'danger' };
  return { label: 'To do', tone: 'neutral' };
}
