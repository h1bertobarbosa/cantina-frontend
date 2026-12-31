const PREFIX = "#convite=";

// O codigo vai depois do "#": o navegador nao envia essa parte ao servidor,
// entao ele nao aparece nos logs de acesso
export const buildInviteLink = (token) =>
  `${window.location.origin}/signup${PREFIX}${token}`;

export const readInviteToken = (hash) =>
  hash?.startsWith(PREFIX) ? hash.slice(PREFIX.length) : "";
