import Link from "next/link";

export default function NotFound() {
  return (
    <div className="studio-grid grid min-h-dvh place-items-center bg-canvas p-6 text-center">
      <div className="relative w-full max-w-sm rounded-[24px] border border-line bg-white px-8 py-10 shadow-soft">
        <span aria-hidden className="pointer-events-none absolute left-3 top-3 size-3 border-l-[1.5px] border-t-[1.5px] border-ink/20" />
        <span aria-hidden className="pointer-events-none absolute right-3 top-3 size-3 border-r-[1.5px] border-t-[1.5px] border-ink/20" />
        <span aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-3 border-b-[1.5px] border-l-[1.5px] border-ink/20" />
        <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 size-3 border-b-[1.5px] border-r-[1.5px] border-ink/20" />
        <div className="text-6xl font-bold tracking-[-0.04em] text-brand tabular-nums">404</div>
        <h1 className="mt-3 text-lg font-semibold text-ink">Không tìm thấy trang này</h1>
        <p className="mt-1.5 text-sm text-ink-3">Liên kết có thể đã thay đổi hoặc chiến dịch đã kết thúc.</p>
        <Link href="/" className="mt-6 inline-flex h-10 items-center rounded-xl bg-ink px-5 text-sm font-medium text-white transition hover:bg-ink-2">
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
