// Aceita texto, lista de textos ou objeto com `message` (Error ou corpo da API)
export function normalizeMessages(error, fallbackMessage) {
  const messages = error?.message || error;

  if (Array.isArray(messages) && messages.length) {
    return messages;
  }

  if (typeof messages === "string" && messages) {
    return [messages];
  }

  return [fallbackMessage];
}
