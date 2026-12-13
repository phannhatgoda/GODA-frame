import type { TemplateId } from "@/lib/types";

/** Tiny visual mock of each guest-page template. */
export function TemplateThumb({ id }: { id: TemplateId }) {
  if (id === "aura")
    return (
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-orange-200/60 bg-gradient-to-b from-[#FFF8F4] to-[#FDEEE6] p-2">
        <div className="absolute inset-x-0 top-0 h-12 bg-[radial-gradient(circle_at_50%_0%,rgba(255,90,31,0.22),transparent_70%)]" />
        <div className="relative mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-stone-800/75" />
        <div className="relative mx-auto mt-3 aspect-square w-[64%] rounded-full border-[3px] border-orange-500 bg-white/90 shadow-sm" />
        <div className="relative mx-auto mt-3 h-3.5 w-[64%] rounded-lg bg-orange-500 shadow-xs" />
      </div>
    );
  if (id === "bold")
    return (
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-line bg-white">
        <div className="h-[42%] bg-gradient-to-br from-[#2346FF] to-[#1D4ED8] p-2">
          <div className="mt-2 h-1.5 w-2/3 rounded-full bg-white/90" />
          <div className="mt-1 h-1 w-1/2 rounded-full bg-white/45" />
        </div>
        <div className="mx-auto -mt-4 aspect-square w-[56%] rounded-xl border border-black/10 bg-white shadow-md" />
        <div className="mx-auto mt-2.5 h-3.5 w-[56%] rounded-lg bg-[#0B1233]" />
      </div>
    );
  if (id === "custom")
    return (
      <div className="relative grid aspect-[3/4] place-items-center overflow-hidden rounded-xl border border-dashed border-stone-300 bg-canvas">
        <div className="text-center text-ink-3">
          <div className="text-xl font-light">+</div>
          <div className="mt-0.5 text-[10px] font-medium">Tự thiết kế</div>
        </div>
      </div>
    );
  if (id === "glass")
    return (
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-500 p-2">
        <div className="mx-auto mt-2 h-1.5 w-2/3 rounded-full bg-white/90" />
        <div className="mx-auto mt-3 aspect-square w-[66%] rounded-2xl border border-white/40 bg-white/20 backdrop-blur" />
        <div className="mx-auto mt-2.5 h-3.5 w-[66%] rounded-lg bg-white/85" />
      </div>
    );
  if (id === "festive")
    return (
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-gradient-to-b from-[#9B0D22] to-[#5F0614] p-2">
        <div className="h-full rounded-lg border border-amber-300/45 p-1.5">
          <div className="mx-auto mt-1 h-1.5 w-2/3 rounded-full bg-amber-300" />
          <div className="mx-auto mt-2.5 aspect-square w-[64%] rounded-full border-2 border-amber-300 bg-red-950/70" />
          <div className="mx-auto mt-2 h-3.5 w-[64%] rounded-lg bg-amber-400" />
        </div>
      </div>
    );
  if (id === "mono")
    return (
      <div className="studio-grid relative aspect-[3/4] overflow-hidden rounded-xl border border-line bg-white p-2.5">
        <div className="mt-1 h-2 w-3/4 bg-ink" />
        <div className="mt-1 h-1 w-1/2 bg-stone-300" />
        <div className="mt-3 aspect-square w-full border border-ink/25 bg-surface-2" />
        <div className="mt-2 h-3.5 w-full bg-ink" />
      </div>
    );
  if (id === "neon")
    return (
      <div className="studio-grid-dark relative aspect-[3/4] overflow-hidden rounded-xl bg-[#070312] p-2">
        <div className="absolute -left-6 top-4 size-16 rounded-full bg-cyan-400/35 blur-xl" />
        <div className="absolute -right-6 bottom-4 size-16 rounded-full bg-fuchsia-400/35 blur-xl" />
        <div className="relative mx-auto mt-2 h-1.5 w-2/3 rounded-full bg-cyan-300" />
        <div className="relative mx-auto mt-3 aspect-square w-[64%] rounded-xl border border-cyan-300/80 bg-black/40 shadow-[0_0_12px_rgba(34,211,238,0.45)]" />
        <div className="relative mx-auto mt-2.5 h-3.5 w-[64%] rounded-lg bg-fuchsia-400" />
      </div>
    );
  if (id === "studio")
    return (
      <div className="studio-grid-dark relative aspect-[3/4] overflow-hidden rounded-xl bg-[#111110] p-2">
        <div className="h-full rounded-lg border border-white/15 p-2">
          <div className="mx-auto mt-1 h-1.5 w-1/2 rounded-full bg-white/85" />
          <div className="mx-auto mt-3 aspect-square w-[66%] rounded-xl border border-white/20 bg-white/[0.08]" />
          <div className="mx-auto mt-2.5 h-3.5 w-[66%] rounded-lg bg-orange-500" />
        </div>
      </div>
    );
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-amber-900/15 bg-[#FAF5EC] p-2">
      <div className="h-full rounded-lg border border-amber-800/30 p-2">
        <div className="mx-auto mt-1 h-1 w-8 rounded-full bg-amber-800/45" />
        <div className="mx-auto mt-1.5 h-2 w-3/4 rounded-full bg-stone-800/75" />
        <div className="mx-auto mt-2.5 aspect-[4/5] w-[60%] rounded border border-amber-900/15 bg-white shadow-xs" />
        <div className="mx-auto mt-2 h-3 w-[60%] rounded-full bg-amber-800" />
      </div>
    </div>
  );
}
