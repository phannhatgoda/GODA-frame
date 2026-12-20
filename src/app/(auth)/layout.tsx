import Link from "next/link";
import { Logo } from "@/components/ui";
import { getSite } from "@/lib/site";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  const l = site.login;

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-10">{children}</div>
      </div>

      <div
        className="relative hidden overflow-hidden lg:block"
        style={{ backgroundColor: l.bgColor, color: l.textColor }}
      >
        <div aria-hidden className="studio-grid-dark pointer-events-none absolute inset-0 opacity-70" />
        <span aria-hidden className="pointer-events-none absolute left-8 top-8 size-5 border-l-[1.5px] border-t-[1.5px] opacity-30" style={{ borderColor: l.textColor }} />
        <span aria-hidden className="pointer-events-none absolute right-8 top-8 size-5 border-r-[1.5px] border-t-[1.5px] opacity-30" style={{ borderColor: l.textColor }} />
        <span aria-hidden className="pointer-events-none absolute bottom-8 left-8 size-5 border-b-[1.5px] border-l-[1.5px] opacity-30" style={{ borderColor: l.textColor }} />
        <span aria-hidden className="pointer-events-none absolute bottom-8 right-8 size-5 border-b-[1.5px] border-r-[1.5px] opacity-30" style={{ borderColor: l.textColor }} />

        <div className="relative flex h-full flex-col justify-between p-14">
          {l.badge ? (
            <div className="flex items-center gap-2 text-xs font-medium opacity-75">
              <span className="size-2 rounded-full" style={{ backgroundColor: l.accentColor }} />
              <span>{l.badge}</span>
            </div>
          ) : (
            <div />
          )}

          <div className="my-auto py-8">
            {l.imageUrl ? (
              <div className="overflow-hidden rounded-[24px] border border-white/15 bg-white/[0.06] p-3 backdrop-blur-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.imageUrl} alt={l.title || site.brand.name} className="max-h-[380px] w-full rounded-[18px] object-cover" />
              </div>
            ) : (
              <div className="flex items-center gap-5">
                {[
                  { src: "/samples/avatar-ring.svg", label: "Frame avatar" },
                  { src: "/samples/avatar-badge.svg", label: "Sự kiện nội bộ" },
                ].map((item, i) => (
                  <div
                    key={item.src}
                    className={`rounded-[24px] border border-white/12 bg-white/[0.06] p-3 backdrop-blur-md ${i ? "translate-y-6" : ""}`}
                  >
                    <div className="overflow-hidden rounded-[18px] bg-gradient-to-b from-stone-200 to-stone-300 p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.src} alt="" className="size-40 object-contain" />
                    </div>
                    <div className="mt-2.5 px-1 text-xs font-medium opacity-70">{item.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            {l.title && (
              <p className="max-w-md text-[28px] font-semibold leading-[1.18] tracking-[-0.025em]">
                {l.title}
              </p>
            )}
            {l.desc && (
              <p className="mt-3.5 max-w-md text-[15px] leading-relaxed opacity-75">
                {l.desc}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
