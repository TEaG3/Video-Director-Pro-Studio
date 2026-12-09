import { Code2, Contrast, Search, Play, Settings } from "lucide-react";
import { DEPARTMENTS } from "../data/departments";
import { DepartmentId } from "../types/skills";

interface DepartmentStripProps {
  activeDepartment: DepartmentId | "all";
  onSelectDepartment: (dept: DepartmentId | "all") => void;
  countsByDept: Record<DepartmentId, number>;
}

const DEPT_ICONS: Record<DepartmentId, typeof Code2> = {
  build: Code2,
  design: Contrast,
  research: Search,
  make: Play,
  run: Settings,
};

export function DepartmentStrip({
  activeDepartment,
  onSelectDepartment,
  countsByDept,
}: DepartmentStripProps) {
  return (
    <section aria-label="الأقسام الخمسة" className="w-full">
      <div className="flex items-center justify-between mb-3 gap-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">
            أقسام المهارات الخمسة
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            اختر قسماً لتصفية الأدوات أو اعرض الحزمة الكاملة بصيغة SKILL.md لكل النماذج
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectDepartment("all")}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeDepartment === "all"
              ? "bg-neutral-900 text-white border-neutral-900"
              : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300"
          }`}
        >
          عرض الكل ({Object.values(countsByDept).reduce((a, b) => a + b, 0)})
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {DEPARTMENTS.map((dept) => {
          const Icon = DEPT_ICONS[dept.id];
          const isActive = activeDepartment === dept.id;
          const count = countsByDept[dept.id] ?? 0;

          return (
            <button
              key={dept.id}
              type="button"
              onClick={() =>
                onSelectDepartment(isActive ? "all" : dept.id)
              }
              className={`group relative flex flex-col items-center justify-center text-center p-4 rounded-xl border transition-all duration-150 cursor-pointer min-h-[124px] ${
                dept.softBgClass
              } ${
                isActive
                  ? "border-neutral-900 ring-1 ring-neutral-900"
                  : `${dept.borderClass} hover:border-neutral-400`
              }`}
            >
              <div
                className="mb-2 flex items-center justify-center w-8 h-8 rounded-lg bg-white/80 border border-black/5"
                style={{ color: dept.accentHex }}
              >
                <Icon className="w-4 h-4" />
              </div>

              <span className="text-base font-bold text-neutral-900 leading-tight">
                {dept.nameAr}
              </span>
              <span
                dir="ltr"
                className={`text-[11px] font-mono font-semibold tracking-wider mt-0.5 ${dept.textClass}`}
              >
                {dept.nameEn}
              </span>
              <span className="text-xs text-neutral-600 mt-1.5 tabular-nums">
                {count} {count === 1 ? "أداة" : count <= 10 ? "أدوات" : "أداة"}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
