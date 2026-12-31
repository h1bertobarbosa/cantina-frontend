const replaceInputSelection = (input, value) => {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  input.setRangeText(value, start, end, 'end');
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

// Aceita ponto (inclusive do teclado numerico) como virgula decimal nos campos de moeda
export const handleCurrencyDecimalKey = (event) => {
  if (
    !['.', 'Decimal'].includes(event.key) ||
    !(event.target instanceof HTMLInputElement)
  ) {
    return;
  }

  event.preventDefault();
  replaceInputSelection(event.target, ',');
};
