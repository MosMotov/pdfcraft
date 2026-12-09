import { Download, GripVertical, HardDrive } from 'lucide-react';

interface PreviewFile {
  name: string;
  pages: number;
  size: string;
  /** Visual hint for the thumbnail: which page furniture to draw */
  kind: 'contract' | 'report' | 'plan';
}

const FILES: PreviewFile[] = [
  { name: 'lease-agreement.pdf', pages: 4, size: '312 KB', kind: 'contract' },
  { name: 'inspection-report.pdf', pages: 6, size: '1.1 MB', kind: 'report' },
  { name: 'floor-plan.pdf', pages: 2, size: '840 KB', kind: 'plan' },
];

/** A paper page drawn in CSS: text lines, and per kind a signature, a figure or a plan. */
function Page({ kind, className = '' }: { kind: PreviewFile['kind']; className?: string }) {
  return (
    <div
      className={`overflow-hidden rounded-[3px] bg-[#fbfaf7] shadow-[0_1px_2px_rgba(0,0,0,0.12),0_4px_12px_rgba(0,0,0,0.08)] ring-1 ring-black/5 ${className}`}
      aria-hidden="true"
    >
      <div className="absolute inset-x-[14%] top-[12%] space-y-[6%]">
        <div className="h-[3px] w-1/2 rounded-full bg-[#2b2a27]/70" />
        {kind === 'plan' ? (
          <div className="mt-[10%] aspect-[4/3] w-full rounded-[1px] border border-[#2b2a27]/40">
            <div className="ml-[40%] h-full border-l border-[#2b2a27]/40" />
          </div>
        ) : (
          <>
            {[92, 100, 84, 96, 70].map((w, i) => (
              <div key={i} className="h-[2px] rounded-full bg-[#2b2a27]/25" style={{ width: `${w}%` }} />
            ))}
            {kind === 'report' && <div className="mt-[8%] h-[22%] w-full rounded-[1px] bg-[#2b2a27]/10" />}
          </>
        )}
      </div>
      {kind === 'contract' && (
        <svg className="absolute bottom-[10%] left-[14%] w-[44%]" viewBox="0 0 60 16" fill="none">
          <path
            d="M2 11c4-7 7-8 8-4s-2 6 1 4 5-9 8-6-1 7 3 5 4-5 7-3 3 3 8 1 6-3 9-2 5 1 8 0"
            stroke="#2563eb"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path d="M1 14.5h56" stroke="#2b2a27" strokeOpacity=".3" strokeWidth=".6" />
        </svg>
      )}
    </div>
  );
}

/**
 * Hero moment: three files merged into one packet, drawn as real paper,
 * with the file meta in the mono slug style.
 */
export function MergePreview({ title, downloadLabel, deviceLabel }: { title: string; downloadLabel: string; deviceLabel: string }) {
  const totalPages = FILES.reduce((n, f) => n + f.pages, 0);

  return (
    <figure className="surface-card rounded-2xl p-2 shadow-[var(--shadow-lg)]" aria-label={title}>
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-sm font-medium text-[hsl(var(--color-foreground))]">{title}</span>
        <span className="slug flex items-center gap-1.5">
          <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
          {deviceLabel}
        </span>
      </div>

      <ul className="rounded-xl border border-[hsl(var(--color-border))] bg-[hsl(var(--color-background))] divide-y divide-[hsl(var(--color-border))]">
        {FILES.map((file) => (
          <li key={file.name} className="flex items-center gap-3 px-3 py-2.5">
            <GripVertical className="h-4 w-4 text-[hsl(var(--color-muted-foreground)/0.6)]" aria-hidden="true" />
            <Page kind={file.kind} className="relative h-11 w-8 shrink-0" />
            <span className="flex-1 truncate text-sm text-[hsl(var(--color-foreground))]">{file.name}</span>
            <span className="slug whitespace-nowrap">
              {file.pages} pp · {file.size}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex items-center gap-4 rounded-xl bg-[hsl(var(--color-muted))] px-4 py-4">
        <div className="relative h-[92px] w-[104px] shrink-0" aria-hidden="true">
          <Page kind="plan" className="absolute left-0 top-3 h-[76px] w-[56px] -rotate-6" />
          <Page kind="report" className="absolute left-6 top-1 h-[76px] w-[56px] rotate-2" />
          <Page kind="contract" className="absolute left-12 top-2 h-[76px] w-[56px] rotate-[7deg]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[hsl(var(--color-foreground))]">lease-packet.pdf</p>
          <p className="slug mt-1">{totalPages} pp · 2.1 MB</p>
        </div>
        <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[hsl(var(--color-primary))] px-3 text-sm font-medium text-[hsl(var(--color-primary-foreground))]">
          <Download className="h-4 w-4" aria-hidden="true" />
          {downloadLabel}
        </span>
      </div>
    </figure>
  );
}

export default MergePreview;
