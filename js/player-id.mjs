export const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SPECIAL_PLAYER_ID = 'CX-CAR0-LlNA--01';
export const ID_RE = /^CX-[A-HJ-NP-Z0-9]{4}-[A-HJ-NP-Z0-9]{4}$/;
export const ID_ANY_RE = /^(?:CX-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}|CX-CAR0-LlNA--01)$/;

export function isValidGeneratedPlayerId(value) {
  return typeof value === 'string' && ID_RE.test(value);
}

export function isValidPlayerId(value) {
  return typeof value === 'string' && ID_ANY_RE.test(value);
}
