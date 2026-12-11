import { useEffect, useMemo, useState } from "react";
import { Check, Film, Plus, Search, Sparkles } from "lucide-react";
import { DepartmentStrip } from "./components/DepartmentStrip";
import { SkillInspectorPane } from "./components/SkillInspectorPane";
import { SkillBuilderView } from "./components/SkillBuilderView";
import { VideoDirectorStudio } from "./components/VideoDirectorStudio";
import { SkillSpectorView } from "./components/SkillSpectorView";
import { BundleExporterView } from "./components/BundleExporterView";
import { DEPARTMENTS } from "./data/departments";
import { CURATED_SKILLS } from "./data/skillsLibrary";
import { DepartmentId, ModelTargetId, SkillDefinition } from "./types/skills";

type AppTab = "library" | "builder" | "director" | "spector" | "export";

const STORAGE_CUSTOM_KEY = "skillforge_custom_skills_v1";
const STORAGE_EDITED_KEY = "skillforge_edited_builtins_v1";
const STORAGE_BUNDLE_KEY = "skillforge_bundle_ids_v1";

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("library");
  const [activeDepartment, setActiveDepartment] = useState<DepartmentId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<ModelTargetId>("universal");

  const [customSkills, setCustomSkills] = useState<SkillDefinition[]>(() =>
    safeParseJson<SkillDefinition[]>(
      typeof window !== "undefined" ? localStorage.getItem(STORAGE_CUSTOM_KEY) : null,
      []
    )
  );

  const [editedBuiltins, setEditedBuiltins] = useState<
    Record<string, SkillDefinition>
  >(() =>
    safeParseJson<Record<string, SkillDefinition>>(
      typeof window !== "undefined" ? localStorage.getItem(STORAGE_EDITED_KEY) : null,
      {}
    )
  );

  const [bundleIds, setBundleIds] = useState<string[]>(() =>
    safeParseJson<string[]>(
      typeof window !== "undefined" ? localStorage.getItem(STORAGE_BUNDLE_KEY) : null,
      CURATED_SKILLS.map((s) => s.id)
    )
  );

  const [selectedSkillId, setSelectedSkillId] = useState<string>(
    CURATED_SKILLS[0].id
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(customSkills));
  }, [customSkills]);

  useEffect(() => {
    localStorage.setItem(STORAGE_EDITED_KEY, JSON.stringify(editedBuiltins));
  }, [editedBuiltins]);

  useEffect(() => {
    localStorage.setItem(STORAGE_BUNDLE_KEY, JSON.stringify(bundleIds));
  }, [bundleIds]);

  const allSkills = useMemo(() => {
    const mergedBuiltins = CURATED_SKILLS.map(
      (s) => editedBuiltins[s.id] ?? s
    );
    return [...mergedBuiltins, ...customSkills];
  }, [editedBuiltins, customSkills]);

  const countsByDept = useMemo(() => {
    const counts: Record<DepartmentId, number> = {
      build: 0,
      design: 0,
      research: 0,
      make: 0,
      run: 0,
    };
    for (const s of allSkills) {
      counts[s.department] = (counts[s.department] ?? 0) + 1;
    }
    return counts;
  }, [allSkills]);

  const filteredSkills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSkills.filter((s) => {
      if (activeDepartment !== "all" && s.department !== activeDepartment) {
        return false;
      }
      if (!q) return true;
      return (
        s.titleEn.toLowerCase().includes(q) ||
        s.titleAr.toLowerCase().includes(q) ||
        s.taglineAr.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.sourceLabel.toLowerCase().includes(q)
      );
    });
  }, [allSkills, activeDepartment, searchQuery]);

  const selectedSkill =
    allSkills.find((s) => s.id === selectedSkillId) ??
    filteredSkills[0] ??
    allSkills[0];

  function handleToggleBundle(skillId: string) {
    setBundleIds((prev) =>
      prev.includes(skillId)
        ? prev.filter((id) => id !== skillId)
        : [...prev, skillId]
    );
  }

  function handleUpdateSkill(updated: SkillDefinition) {
    if (updated.isCustom) {
      setCustomSkills((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
    } else {
      setEditedBuiltins((prev) => ({ ...prev, [updated.id]: updated }));
    }
  }

  function handleResetBuiltin(skillId: string) {
    setEditedBuiltins((prev) => {
      const next = { ...prev };
      delete next[skillId];
      return next;
    });
  }

  function handleDeleteCustomSkill(skillId: string) {
    setCustomSkills((prev) => prev.filter((s) => s.id !== skillId));
    setBundleIds((prev) => prev.filter((id) => id !== skillId));
    if (selectedSkillId === skillId) {
      setSelectedSkillId(CURATED_SKILLS[0].id);
    }
  }

  function handleSaveNewSkill(newSkill: SkillDefinition) {
    setCustomSkills((prev) => [newSkill, ...prev]);
    setBundleIds((prev) =>
      prev.includes(newSkill.id) ? prev : [newSkill.id, ...prev]
    );
    setSelectedSkillId(newSkill.id);
    setActiveDepartment("all");
    setActiveTab("library");
  }

  const activeDeptMeta =
    activeDepartment !== "all"
      ? DEPARTMENTS.find((d) => d.id === activeDepartment)
      : null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#fafaf8]/95 backdrop-blur-sm border-b border-neutral-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("library");
            }}
            className="text-lg font-bold tracking-tight text-neutral-900 whitespace-nowrap shrink-0"
          >
            SkillForge
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab("library")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === "library"
                  ? "text-neutral-900 border-neutral-900"
                  : "text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              مكتبة المهارات
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("builder")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === "builder"
                  ? "text-neutral-900 border-neutral-900"
                  : "text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              إضافة وبناء المهارات
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("director")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === "director"
                  ? "text-neutral-900 border-neutral-900"
                  : "text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              استوديو المخرج السينمائي
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("spector")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === "spector"
                  ? "text-neutral-900 border-neutral-900"
                  : "text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              فاحص SkillSpector
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("export")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 tabular-nums ${
                activeTab === "export"
                  ? "text-neutral-900 border-neutral-900"
                  : "text-neutral-600 border-transparent hover:text-neutral-900"
              }`}
            >
              التنصيب والتصدير ({bundleIds.length})
            </button>
          </nav>

          {/* Zone 3: Single primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("builder")}
              className="px-4 py-2 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>مهارة جديدة</span>
            </button>
          </div>
        </div>

        {/* Mobile sub-nav row */}
        <div className="md:hidden border-t border-neutral-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              { id: "library", label: "المكتبة" },
              { id: "builder", label: "المهارات" },
              { id: "director", label: "استوديو الفيديو" },
              { id: "spector", label: "فاحص الأمان" },
              { id: "export", label: `التصدير (${bundleIds.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-600 bg-white border border-neutral-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-8">
        {/* Editorial Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-neutral-200 pb-6">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 tracking-tight [text-wrap:balance]">
              منظومة مهارات <span dir="ltr" className="font-mono">SKILL.md</span>{" "}
              الشاملة لجميع نماذج الذكاء الاصطناعي
            </h1>
            <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
              <span className="tabular-nums">{allSkills.length}</span> مهارة
              احترافية مرتّبة في ٥ أقسام متكاملة — جاهزة للتشغيل على{" "}
              <span dir="ltr" className="font-medium text-neutral-800">
                Gemini · Claude · OpenAI Codex · Cursor · Windsurf
              </span>{" "}
              بصيغة قياسية قابلة للتخصيص والتصدير بضغطة زر.
            </p>
          </div>
        </section>

        {activeTab === "library" && (
          <>
            <DepartmentStrip
              activeDepartment={activeDepartment}
              onSelectDepartment={setActiveDepartment}
              countsByDept={countsByDept}
            />

            {/* Quick Discovery Banner: Image-to-Script & Audio Engineering */}
            <div className="p-4 bg-gradient-to-l from-emerald-50 via-white to-white border border-emerald-200/90 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Film className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-neutral-900">
                      استوديو المخرج: ارفع صورك لإنشاء سكربت سينمائي وهندسة صوتية متطابقة
                    </h3>
                    <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                      جديد
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    يتعرف الذكاء الاصطناعي على ألوان الصورة وإضاءتها ويبني سكربت المشاهد مع تشغيل صوتي حي (TTS) وميكسر القنوات الصوتية.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("director")}
                className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>رفع الصور وهندسة الصوت ←</span>
              </button>
            </div>

            {/* Selected Department Banner (mirrors the clean header banners in screenshots) */}
            {activeDeptMeta && (
              <div
                className={`p-4 rounded-xl border ${activeDeptMeta.softBgClass} ${activeDeptMeta.borderClass} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-neutral-900">
                      قسم {activeDeptMeta.nameAr}
                    </h2>
                    <span
                      dir="ltr"
                      className={`text-xs font-mono font-semibold ${activeDeptMeta.textClass}`}
                    >
                      {activeDeptMeta.nameEn} · {activeDeptMeta.subtitleAr}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-700 mt-0.5">
                    {activeDeptMeta.leadAr}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDepartment("all")}
                  className="px-3 py-1.5 text-xs font-medium bg-white border border-neutral-200 rounded-lg hover:border-neutral-400 cursor-pointer"
                >
                  عرض جميع الأقسام
                </button>
              </div>
            )}

            {/* Main 2-column Workspace */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Skills List */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن أداة أو مهارة (مثال: Playwright, Humanizer, صوت)..."
                    className="w-full pr-10 pl-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-xl focus:outline-none focus:border-neutral-900"
                  />
                </div>

                {filteredSkills.length === 0 ? (
                  <div className="p-8 text-center bg-white border border-neutral-200 rounded-xl">
                    <p className="text-sm font-medium text-neutral-800">
                      لم يتم العثور على مهارات مطابقة للبحث.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setActiveDepartment("all");
                      }}
                      className="mt-3 px-3.5 py-1.5 text-xs font-medium text-white bg-neutral-900 rounded-lg cursor-pointer"
                    >
                      إعادة ضبط الفلتر
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {filteredSkills.map((skill) => {
                      const dept = DEPARTMENTS.find(
                        (d) => d.id === skill.department
                      )!;
                      const isSelected = selectedSkill?.id === skill.id;
                      const inBundle = bundleIds.includes(skill.id);

                      return (
                        <div
                          key={skill.id}
                          onClick={() => setSelectedSkillId(skill.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedSkillId(skill.id);
                            }
                          }}
                          className={`group flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-all duration-150 cursor-pointer bg-white ${
                            isSelected
                              ? "border-neutral-900 ring-1 ring-neutral-900"
                              : "border-neutral-200 hover:border-neutral-400"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {/* Number Box matching screenshot aesthetic */}
                            <div
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-mono font-bold shrink-0 tabular-nums"
                              style={{ backgroundColor: dept.accentHex }}
                            >
                              {skill.number}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  dir="ltr"
                                  className="text-sm font-bold font-mono text-neutral-900 truncate"
                                >
                                  {skill.titleEn}
                                </span>
                                <span className="text-xs text-neutral-400">
                                  ·
                                </span>
                                <span
                                  dir="ltr"
                                  className="text-[11px] font-mono text-neutral-500 shrink-0"
                                >
                                  {skill.sourceLabel}
                                </span>
                              </div>
                              <p className="text-xs text-neutral-600 mt-0.5 truncate">
                                {skill.taglineAr}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            title={
                              inBundle
                                ? "إزالة من حزمة التصدير"
                                : "إضافة لحزمة التصدير"
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleBundle(skill.id);
                            }}
                            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              inBundle
                                ? "bg-neutral-900 text-white border-neutral-900"
                                : "bg-neutral-50 text-neutral-400 border-neutral-200 hover:text-neutral-800 hover:border-neutral-400"
                            }`}
                          >
                            {inBundle ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Inspector / Editor */}
              <div className="lg:col-span-7 lg:sticky lg:top-20">
                {selectedSkill && (
                  <SkillInspectorPane
                    skill={selectedSkill}
                    selectedTarget={selectedTarget}
                    onSelectTarget={setSelectedTarget}
                    isSelectedInBundle={bundleIds.includes(selectedSkill.id)}
                    onToggleBundle={handleToggleBundle}
                    onUpdateSkill={handleUpdateSkill}
                    onResetSkill={handleResetBuiltin}
                    onDeleteCustomSkill={handleDeleteCustomSkill}
                    isEditedBuiltin={Boolean(editedBuiltins[selectedSkill.id])}
                  />
                )}
              </div>
            </section>
          </>
        )}

        {activeTab === "builder" && (
          <SkillBuilderView
            onSaveToLibrary={handleSaveNewSkill}
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
          />
        )}

        {activeTab === "director" && (
          <VideoDirectorStudio
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
            onSaveToLibrary={handleSaveNewSkill}
          />
        )}

        {activeTab === "spector" && <SkillSpectorView allSkills={allSkills} />}

        {activeTab === "export" && (
          <BundleExporterView
            allSkills={allSkills}
            bundleIds={bundleIds}
            onSetBundleIds={setBundleIds}
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
          />
        )}
      </main>

      <footer className="border-t border-neutral-200 bg-white/70 mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
          <span>
            SkillForge — صيغة SKILL.md المفتوحة لجميع نماذج الذكاء الاصطناعي
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("library")}
              className="hover:text-neutral-900 cursor-pointer"
            >
              المكتبة
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("builder")}
              className="hover:text-neutral-900 cursor-pointer"
            >
              منشئ المهارات
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("export")}
              className="hover:text-neutral-900 cursor-pointer"
            >
              تصدير ZIP
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
