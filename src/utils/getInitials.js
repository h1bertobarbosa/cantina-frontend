// Iniciais das duas primeiras palavras, para o avatar das listas
export const getInitials = (value, fallback) => (
  String(value || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || fallback
);
