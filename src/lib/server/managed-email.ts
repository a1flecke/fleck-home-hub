export const MANAGED_EMAIL_DOMAIN = '@children.fleck.invalid';

export function isManagedEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(MANAGED_EMAIL_DOMAIN);
}
