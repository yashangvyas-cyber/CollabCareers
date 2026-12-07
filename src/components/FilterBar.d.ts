export interface FilterField { key: string; label: string; icon: string; options: string[]; ops?: string[]; get: (row: any) => any }
export interface FilterChip { field: string; op: string; values: string[] }
export const OPS: string[];
export function matchChips(chips: FilterChip[], fields: FilterField[], row: any): boolean;
export default function FilterBar(props: { fields: FilterField[]; chips: FilterChip[]; onApply: (chips: FilterChip[]) => void; quickPlaceholder?: string; onQuick?: (text: string) => void }): JSX.Element;
export function ListHead(props: { title: string; from: number; to: number; total: number; noun: string; children?: any }): JSX.Element;
export function FilterBand(props: { children?: any }): JSX.Element;
