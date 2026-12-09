/** The PDFCraft mark from public/favicon.svg: a flat brand-blue tile with the P cut-out. */
export function BrandMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#3b82f6" />
      <path d="M9 8h10a4.5 4.5 0 010 9H9V8z" fill="#fff" />
      <path d="M9 17h6v7H9v-7z" fill="#fff" />
    </svg>
  );
}

export default BrandMark;
