export const pinCategories = ['general', 'emergency', 'wifi', 'school', 'medical', 'home'] as const;
export type PinCategory = (typeof pinCategories)[number];

export const pinCategoryLabels: Record<PinCategory, string> = {
  general: 'General',
  emergency: 'Emergency',
  wifi: 'Wi-Fi & Tech',
  school: 'School',
  medical: 'Medical',
  home: 'Home & Utilities'
};

export const pinVisibilities = ['family', 'parents'] as const;
export type PinVisibility = (typeof pinVisibilities)[number];

export function isPinCategory(value: string): value is PinCategory {
  return (pinCategories as readonly string[]).includes(value);
}

export function normalizePinCategory(raw: string | undefined | null): PinCategory {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (!trimmed) return 'general';
  if (!isPinCategory(trimmed)) throw new Error('Invalid pin category');
  return trimmed;
}

export function isPinVisibility(value: string): value is PinVisibility {
  return (pinVisibilities as readonly string[]).includes(value);
}

export function normalizePinVisibility(raw: string | undefined | null): PinVisibility {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (!trimmed) return 'family';
  if (!isPinVisibility(trimmed)) throw new Error('Invalid pin visibility');
  return trimmed;
}
