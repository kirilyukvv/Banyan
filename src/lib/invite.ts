const KEY = "banyan.invite";
const PARAM = "invite";

/** The address a relative opens to join a tree. */
export function inviteLink(token: string): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set(PARAM, token);
  return url.toString();
}

/**
 * Moves an invite from the address bar into storage. Signing up leads away
 * to the mailbox and back to a clean address, so the invite has to wait
 * somewhere that survives the trip.
 */
export function keepInviteFromAddress(): void {
  const url = new URL(window.location.href);
  const token = url.searchParams.get(PARAM);
  if (!token) return;
  window.localStorage.setItem(KEY, token);
  url.searchParams.delete(PARAM);
  window.history.replaceState(null, "", url);
}

export const pendingInvite = (): string | null =>
  window.localStorage.getItem(KEY);

export const forgetInvite = (): void => window.localStorage.removeItem(KEY);
