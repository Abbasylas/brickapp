export const STORE_NAMES: Record<string, string> = { dbayeh: 'ABC Dbayeh', achrafieh: 'ABC Achrafieh', verdun: 'ABC Verdun' };
export function relTime(iso: string | null | undefined): string {
  if (!iso) return 'a while ago';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}
