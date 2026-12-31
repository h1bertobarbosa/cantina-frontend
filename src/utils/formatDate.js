const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

// yyyy-mm-dd no fuso local. Em UTC, um horario a noite no Brasil ja cai no dia seguinte.
export function toInputDate(value) {
  // sem horario nao ha fuso a converter
  if (DATE_ONLY.test(value)) {
    return value;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Data inválida");
  }

  // vendas antigas gravaram so a data, como meia-noite exata em UTC
  if (date.getTime() % DAY_IN_MS === 0) {
    return date.toISOString().split("T")[0];
  }

  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Inicio do dia local de um yyyy-mm-dd, para filtrar pelo mesmo dia que a tela mostra
export function startOfLocalDay(inputDate) {
  return new Date(`${inputDate}T00:00:00`).toISOString();
}

export function formatDate(date) {
  const [year, month, day] = toInputDate(date).split("-");
  return `${day}/${month}/${year}`;
}
export function formatDateHour(date) {
  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Data e hora para exibir; vazio ou invalido vira o texto padrao
export function formatDateTimeLabel(value, fallback = "N/A") {
  if (!value || Number.isNaN(new Date(value).getTime())) {
    return fallback;
  }

  return formatDateHour(value);
}

// Dia local de hoje, no formato de <input type="date">
export function getTodayString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
