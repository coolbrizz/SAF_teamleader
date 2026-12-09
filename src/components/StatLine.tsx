import { cn } from "@/lib/utils";

export function StatLine({
  label,
  done,
  total,
  tone,
}: {
  label: string;
  done: number;
  total: number;
  tone: "amber" | "green";
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="font-semibold text-primary">
          {pct}% · {done}/{total}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className={cn("h-full", tone === "green" ? "bg-emerald-500" : "bg-[#F5C518]")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
