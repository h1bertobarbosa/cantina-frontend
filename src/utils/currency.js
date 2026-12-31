// Valor em reais; vazio ou invalido vira R$ 0,00
export const currency = (value) => (
  (Number(value) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
);
