import { formatDateHour } from './formatDate';

const paymentMethodLabelMap = Object.freeze({
  PIX: 'PIX',
  CREDIT_CARD: 'Cartao de credito',
  DEBIT_CARD: 'Cartao de debito',
  BOLETO: 'Boleto',
  CASH: 'Dinheiro',
  TO_RECEIVE: 'A receber',
});

export const paymentMethodOptions = [
  { label: 'PIX', value: 'PIX' },
  { label: 'Cartao de credito', value: 'CREDIT_CARD' },
  { label: 'Cartao de debito', value: 'DEBIT_CARD' },
  { label: 'Boleto', value: 'BOLETO' },
  { label: 'Dinheiro', value: 'CASH' },
  { label: 'A receber', value: 'TO_RECEIVE' },
];

// Sem "A receber": opcoes para registrar um pagamento ja recebido
export const receivedPaymentMethodOptions = paymentMethodOptions.filter(
  (option) => option.value !== 'TO_RECEIVE',
);

export const currency = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'R$ 0,00';
  }

  return Number(value).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
};

// Quanto o pagamento passa do saldo, em centavos inteiros para evitar erro de arredondamento
export const getOverpaidAmount = (amount, balance) => (
  Math.max(0, Math.round(Number(amount || 0) * 100) - Math.round(Number(balance || 0) * 100)) / 100
);

export const formatAmount = (amount, type) => {
  let normalizedAmount = Number(amount) || 0;

  if (type === 'CREDIT' && normalizedAmount > 0) {
    normalizedAmount *= -1;
  }

  return currency(normalizedAmount);
};

export const formatDateTimeLabel = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  try {
    return formatDateHour(value);
  } catch (error) {
    return fallback;
  }
};

export const getPaymentMethodText = (methodValue) => (
  paymentMethodLabelMap[methodValue] || methodValue || 'N/A'
);

export const getPaymentMethodSeverity = (methodValue) => {
  switch (methodValue) {
    case 'PIX':
      return 'info';
    case 'CASH':
      return 'success';
    case 'CREDIT_CARD':
      return 'contrast';
    case 'DEBIT_CARD':
      return 'help';
    case 'BOLETO':
      return 'warn';
    case 'TO_RECEIVE':
      return 'secondary';
    default:
      return 'secondary';
  }
};

export const getBillingStatusKey = (billing) => {
  if (billing?.status) return billing.status.toLowerCase();
  if (billing?.payedAt) {
    return 'paid';
  }

  if (Number(billing?.amountPayed || 0) > 0) {
    return 'partial';
  }

  return 'open';
};

export const getBillingStatusMeta = (billing) => {
  switch (getBillingStatusKey(billing)) {
    case 'credit_balance':
      return { label: 'Saldo credor', severity: 'info' };
    case 'paid':
      return { label: 'Paga', severity: 'success' };
    case 'partial':
      return { label: 'Parcial', severity: 'warn' };
    default:
      return { label: 'Em aberto', severity: 'danger' };
  }
};
