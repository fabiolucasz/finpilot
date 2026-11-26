export function formatMoneyInput(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  const cents = Number(digits);
  if (!Number.isSafeInteger(cents)) return '';
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function moneyInputToCents(value: string): number {
  const digits = value.replace(/\D/g, '');
  if (!digits) return 0;
  const cents = Number(digits);
  if (!Number.isSafeInteger(cents)) throw new Error('O valor informado é muito alto.');
  return cents;
}

export function centsToMoneyInput(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
