export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  conference: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  sports: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  theatre: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

export function getCategoryBadgeClass(category: string): string {
  return (
    CATEGORY_STYLES[category.toLowerCase()] ??
    'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
  );
}
