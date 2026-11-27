"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface Period { id: string; year: number; month: number; status: string }

interface Props {
  periods: Period[];
  currentYear: number;
  currentMonth: number;
}

export function ReportsPeriodSelector({ periods, currentYear, currentMonth }: Props) {
  const router = useRouter();

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const [year, month] = e.target.value.split("-");
    router.push(`/reports?year=${year}&month=${month}`);
  };

  return (
    <div className="relative">
      <select
        value={`${currentYear}-${currentMonth}`}
        onChange={handleChange}
        className="appearance-none rounded-xl border border-border bg-card px-3 h-9 text-sm outline-none focus:border-primary pr-8"
      >
        {periods.map((p) => (
          <option key={p.id} value={`${p.year}-${p.month}`}>
            {MONTHS[p.month - 1]} {p.year}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
    </div>
  );
}
