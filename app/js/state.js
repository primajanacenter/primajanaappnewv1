/** state.js: data sesi yang dipakai bersama antarhalaman aplikasi. */
import { api, session } from '/assets/pj/pj.js';

export const state = { session: null, catalog: null };

export async function refreshSession() {
  const s = await api('getSession', {});
  state.session = s;
  session.updateUser(s.user);
  window.dispatchEvent(new Event('pj:session'));
  return s;
}

export function hasScope(scopes) {
  const list = Array.isArray(scopes) ? scopes : [scopes];
  if (state.session?.staff) return true;
  return (state.session?.access || []).some(a => a.active && list.includes(a.scope));
}

export function can(perm) { return Boolean(state.session?.perms?.[perm]); }
