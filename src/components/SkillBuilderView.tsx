import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileUp,
  Loader2,
  PenLine,
  Plus,
  Terminal,
  Wand2,
} from "lucide-react";
import { DEPARTMENTS, MODEL_TARGETS } from "../data/departments";
import { DepartmentId, ModelTargetId, SkillDefinition } from "../types/skills";
import {
  buildSelfContainedBashCommand,
  downloadTextFile,
  formatSkillForModel,
  parseRawSkillMarkdown,
} from "../utils/modelAdapters";

interface SkillBuilderViewProps {
  onSaveToLibrary: (skill: SkillDefinition) => void;
  selectedTarget: ModelTargetId;
  onSelectTarget: (target: ModelTargetId) => void;
}

type BuilderMode = "manual" | "import" | "ai";

const EXAMPLE_PROMPTS: Array<{ label: string; dept: DepartmentId; text: string }> = [
  {
    label: "مراجع أمان وأداء Next.js",
    dept: "build",
    text: "مهارة لمراجعة مشاريع Next.js و TypeScript قبل النشر: فحص تسريب المفاتيح، ثغرات API، استعلامات قاعدة البيانات البطيئة، وأخطاء React Hydration.",
  },
  {
    label: "مصمم واجهات عربية RTL",
    dept: "design",
    text: "مهارة تصميم واجهات عربية احترافية RTL بدون أخطاء اتجاه، مع اختيار خطوط عربية واضحة وتباين عالٍ وجداول أرقام نظيفة.",
  },
  {
    label: "محلل وثائق ومنافسين",
    dept: "research",
    text: "مهارة تحليل صفحات التسعير والوثائق التقنية للمنافسين واستخراج جدول مقارنة دقيق بالمميزات والقيود والأسعار.",
  },
  {
    label: "كاتب ريلز تقنية بالخليجي",
    dept: "make",
    text: "مهارة كتابة سكربتات فيديو قصيرة (30-45 ثانية) باللهجة الخليجية الطبيعية لشرح أدوات الذكاء الاصطناعي بهوك قوي في أول ثانيتين.",
  },
];

const DEFAULT_MANUAL_BODY = `# My Custom Skill

## Role & Objective
Act as a domain specialist focused on delivering deterministic, verified results.

## Execution Protocol
1. Inspect the user's goal, constraints, and existing files before making changes.
2. Execute step-by-step with clear validation after each stage.
3. Deliver concise, verified output without fabricated assumptions.

## Guardrails
- Never skip edge-case checks or leave broken placeholders.`;

export function SkillBuilderView({
  onSaveToLibrary,
  selectedTarget,
  onSelectTarget,
}: SkillBuilderViewProps) {
  const [builderMode, setBuilderMode] = useState<BuilderMode>("manual");

  // AI Builder state
  const [idea, setIdea] = useState("");
  const [department, setDepartment] = useState<DepartmentId>("build");
  const [language, setLanguage] = useState<"bilingual" | "ar" | "en">("bilingual");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedSkill, setGeneratedSkill] = useState<SkillDefinition | null>(null);

  // Manual Builder state (live-synced to preview)
  const [manualSlug, setManualSlug] = useState("custom-workflow");
  const [manualTitleEn, setManualTitleEn] = useState("Custom Workflow");
  const [manualTitleAr, setManualTitleAr] = useState("مهارة عمل مخصصة");
  const [manualDept, setManualDept] = useState<DepartmentId>("build");
  const [manualDescYaml, setManualDescYaml] = useState(
    "Structured step-by-step skill protocol for executing specialized workflows across any AI model."
  );
  const [manualTriggersText, setManualTriggersText] = useState(
    "When starting a specialized task in this domain\nWhen reviewing or standardizing outputs"
  );
  const [manualBody, setManualBody] = useState(DEFAULT_MANUAL_BODY);

  // Import raw SKILL.md state
  const [importRawText, setImportRawText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  // Preview toolbar state
  const [copied, setCopied] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const manualSkillObject: SkillDefinition = {
    id: `custom-manual`,
    number: "★",
    slug:
      manualSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .replace(/-+/g, "-") || "custom-skill",
    department: manualDept,
    titleEn: manualTitleEn.trim() || manualSlug || "Custom Skill",
    titleAr: manualTitleAr.trim() || "مهارة مخصصة",
    taglineAr: manualDescYaml.trim().slice(0, 120) || "مهارة مخصصة",
    sourceLabel: "Manual",
    descriptionYaml:
      manualDescYaml.trim() || "Custom universal skill specification.",
    triggers: manualTriggersText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
    markdownBody: manualBody,
    isCustom: true,
    updatedAt: new Date().toISOString(),
  };

  const activePreviewSkill =
    builderMode === "manual" ? manualSkillObject : generatedSkill;

  const formatted = activePreviewSkill
    ? formatSkillForModel(activePreviewSkill, selectedTarget)
    : null;

  async function handleGenerateAi(e: React.FormEvent) {
    e.preventDefault();
    if (!idea.trim()) {
      setErrorMsg("اكتب وصف المهارة أو المهمة التي تريد تحويلها إلى SKILL.md.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSavedFlag(false);

    try {
      const res = await fetch("/api/skills/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: idea.trim(),
          department,
          language,
          targetModels: MODEL_TARGETS.map((m) => m.name),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر توليد المهارة.");
      }

      const raw = data.skill;
      const newSkill: SkillDefinition = {
        id: `custom-${Date.now()}`,
        number: "★",
        slug: (raw.slug || "custom-skill")
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")
          .replace(/-+/g, "-"),
        department,
        titleEn: raw.titleEn || raw.slug || "Custom Skill",
        titleAr: raw.titleAr || "مهارة مخصصة",
        taglineAr: raw.summaryAr || idea.trim().slice(0, 90),
        sourceLabel: "AI Built",
        descriptionYaml: raw.descriptionYaml || raw.summaryAr || idea.trim(),
        triggers: Array.isArray(raw.triggers) ? raw.triggers : [],
        markdownBody: raw.markdownBody || "",
        isCustom: true,
        updatedAt: new Date().toISOString(),
      };

      setGeneratedSkill(newSkill);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء التوليد."
      );
    } finally {
      setLoading(false);
    }
  }

  function parseAndLoadImported(rawText: string) {
    if (!rawText.trim()) {
      setImportError("الصق محتوى ملف SKILL.md أو ارفع ملفاً أولاً.");
      return;
    }
    setImportError(null);
    const parsed = parseRawSkillMarkdown(rawText);
    setManualSlug(parsed.slug);
    setManualTitleEn(parsed.titleEn);
    setManualTitleAr(parsed.titleAr);
    setManualDept(parsed.department);
    setManualDescYaml(parsed.descriptionYaml);
    setManualBody(parsed.markdownBody);
    setBuilderMode("manual");
    setSavedFlag(false);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setImportRawText(content);
      parseAndLoadImported(content);
    };
    reader.readAsText(file);
  }

  async function handleCopy() {
    if (!formatted) return;
    await navigator.clipboard.writeText(formatted.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleCopyCli() {
    if (!activePreviewSkill) return;
    const cmd = buildSelfContainedBashCommand(
      [activePreviewSkill],
      selectedTarget,
      "project"
    );
    await navigator.clipboard.writeText(cmd);
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 1800);
  }

  function handleSave() {
    if (!activePreviewSkill) return;
    const skillToSave: SkillDefinition = {
      ...activePreviewSkill,
      id:
        builderMode === "manual"
          ? `custom-${activePreviewSkill.slug}-${Date.now()}`
          : activePreviewSkill.id,
      updatedAt: new Date().toISOString(),
    };
    onSaveToLibrary(skillToSave);
    setSavedFlag(true);
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Mode Switcher Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setBuilderMode("manual");
              setSavedFlag(false);
            }}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              builderMode === "manual"
                ? "bg-neutral-900 text-white"
                : "text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>إضافة يدوية مباشرة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBuilderMode("import");
              setSavedFlag(false);
            }}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              builderMode === "import"
                ? "bg-neutral-900 text-white"
                : "text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>استيراد / لصق ملف SKILL.md</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBuilderMode("ai");
              setSavedFlag(false);
            }}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              builderMode === "ai"
                ? "bg-neutral-900 text-white"
                : "text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>توليد بالذكاء الاصطناعي</span>
          </button>
        </div>

        <span className="text-xs text-neutral-500 px-2">
          تُحفظ المهارات المضافة في مكتبتك المحلية ويمكن تصديرها أو تنصيبها عبر الطرفية فوراً
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Pane */}
        {builderMode === "manual" && (
          <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4">
            <div>
              <h2 className="text-base font-bold text-neutral-900">
                إضافة مهارة جديدة يدوياً
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                أدخل تفاصيل المهارة والتعليمات، وستتحدث المعاينة وصيغ النماذج تلقائياً.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-neutral-700">
                  المعرّف (slug بالإنجليزية)
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={manualSlug}
                  onChange={(e) => {
                    setManualSlug(e.target.value);
                    setSavedFlag(false);
                  }}
                  placeholder="my-custom-skill"
                  className="px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-neutral-700">القسم</span>
                <select
                  value={manualDept}
                  onChange={(e) => {
                    setManualDept(e.target.value as DepartmentId);
                    setSavedFlag(false);
                  }}
                  className="px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none focus:border-neutral-900"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameAr} ({d.nameEn})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-neutral-700">
                  الاسم بالإنجليزية
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={manualTitleEn}
                  onChange={(e) => {
                    setManualTitleEn(e.target.value);
                    setSavedFlag(false);
                  }}
                  className="px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-neutral-700">
                  العنوان بالعربية
                </span>
                <input
                  type="text"
                  value={manualTitleAr}
                  onChange={(e) => {
                    setManualTitleAr(e.target.value);
                    setSavedFlag(false);
                  }}
                  className="px-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-neutral-700">
                وصف التفعيل في YAML (متى يفعّل النموذج المهارة؟)
              </span>
              <input
                type="text"
                dir="ltr"
                value={manualDescYaml}
                onChange={(e) => {
                  setManualDescYaml(e.target.value);
                  setSavedFlag(false);
                }}
                className="px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-neutral-700">
                شروط التفعيل (سطر لكل شرط)
              </span>
              <textarea
                dir="ltr"
                rows={2}
                value={manualTriggersText}
                onChange={(e) => {
                  setManualTriggersText(e.target.value);
                  setSavedFlag(false);
                }}
                className="p-2.5 text-xs font-mono border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-neutral-700">
                تعليمات المهارة (Markdown Body)
              </span>
              <textarea
                dir="ltr"
                rows={10}
                value={manualBody}
                onChange={(e) => {
                  setManualBody(e.target.value);
                  setSavedFlag(false);
                }}
                className="p-3 text-xs font-mono leading-relaxed border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900"
              />
            </label>

            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2.5 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة وحفظ المهارة في المكتبة</span>
            </button>
          </div>
        )}

        {builderMode === "import" && (
          <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4">
            <div>
              <h2 className="text-base font-bold text-neutral-900">
                استيراد ملف SKILL.md أو لصقه مباشرة
              </h2>
              <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                ارفع ملف <code dir="ltr">.md</code> أو <code dir="ltr">.mdc</code>{" "}
                أو الصق محتواه وسيتم استخراج بيانات YAML تلقائياً وتحويلها لكل النماذج.
              </p>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 p-5 border border-dashed border-neutral-300 rounded-xl bg-neutral-50 hover:bg-neutral-100/70 transition-colors cursor-pointer text-center">
              <FileUp className="w-5 h-5 text-neutral-700" />
              <span className="text-xs font-medium text-neutral-800">
                اختر ملف SKILL.md أو .mdc من جهازك
              </span>
              <span className="text-[11px] text-neutral-500">
                يدعم ملفات Markdown / MDC / TXT
              </span>
              <input
                type="file"
                accept=".md,.mdc,.txt,.markdown"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-neutral-700">
                أو الصق محتوى المهارة هنا:
              </span>
              <textarea
                dir="ltr"
                rows={11}
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                placeholder={`---\nname: "my-skill"\ndescription: "When to activate this skill"\n---\n\n# My Skill\n\n## Protocol\n1. ...`}
                className="p-3 text-xs font-mono leading-relaxed border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900"
              />
            </label>

            {importError && (
              <div className="p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                {importError}
              </div>
            )}

            <button
              type="button"
              onClick={() => parseAndLoadImported(importRawText)}
              className="px-4 py-2.5 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileUp className="w-4 h-4" />
              <span>تحليل وتحميل المهارة للمعاينة</span>
            </button>
          </div>
        )}

        {builderMode === "ai" && (
          <form
            onSubmit={handleGenerateAi}
            className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4"
          >
            <div>
              <h2 className="text-base font-bold text-neutral-900">
                توليد مهارة SKILL.md بالذكاء الاصطناعي
              </h2>
              <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                صف أي مهمة تريدها، وسيبني لك النظام ملف SKILL.md متكاملاً متوافقاً
                مع Gemini وClaude وCodex وCursor وWindsurf.
              </p>
            </div>

            <div>
              <span className="text-xs font-medium text-neutral-700 block mb-2">
                أمثلة سريعة للتجربة:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      setIdea(ex.text);
                      setDepartment(ex.dept);
                    }}
                    className="px-2.5 py-1.5 text-xs bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-neutral-700">
                ماذا تريد أن تتقن المهارة؟
              </span>
              <textarea
                rows={5}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="مثال: مهارة مراجعة عقود أو تحليل ملفات CSV وإخراج تقارير تنفيذية بدون أخطاء حسابية..."
                className="p-3 text-sm border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900 leading-relaxed"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-neutral-700">القسم</span>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as DepartmentId)}
                  className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white focus:outline-none focus:border-neutral-900"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameAr} ({d.nameEn})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-neutral-700">
                  لغة التعليمات داخل الملف
                </span>
                <select
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as "bilingual" | "ar" | "en")
                  }
                  className="px-3 py-2 text-sm border border-neutral-200 rounded-lg bg-white focus:outline-none focus:border-neutral-900"
                >
                  <option value="bilingual">ثنائي اللغة (عربي + إنجليزي)</option>
                  <option value="ar">عربي (مع مصطلحات تقنية)</option>
                  <option value="en">إنجليزي قياسي (أدق للنماذج)</option>
                </select>
              </label>
            </div>

            {errorMsg && (
              <div className="p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري بناء المهارة...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>توليد SKILL.md بالذكاء الاصطناعي</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* Right Live Preview & Actions */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col min-h-[480px]">
          {loading ? (
            <div className="p-6 flex flex-col gap-4 animate-pulse">
              <div className="h-5 w-48 bg-neutral-200 rounded" />
              <div className="h-4 w-72 bg-neutral-100 rounded" />
              <div className="h-64 w-full bg-neutral-100 rounded-lg mt-2" />
            </div>
          ) : activePreviewSkill && formatted ? (
            <>
              <div className="p-5 border-b border-neutral-200 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        dir="ltr"
                        className="text-sm font-bold font-mono text-neutral-900"
                      >
                        {activePreviewSkill.titleEn}
                      </span>
                      <span className="text-xs text-neutral-500">·</span>
                      <span className="text-xs font-medium text-neutral-700">
                        {activePreviewSkill.titleAr}
                      </span>
                    </div>
                    <span dir="ltr" className="text-xs font-mono text-neutral-500">
                      {formatted.path}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={savedFlag}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      savedFlag
                        ? "bg-emerald-600 text-white"
                        : "bg-neutral-900 text-white hover:bg-neutral-800"
                    }`}
                  >
                    {savedFlag ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>حُفظت في المكتبة</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>حفظ في مكتبتي</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Model format switcher */}
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100 rounded-lg">
                  {MODEL_TARGETS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectTarget(t.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedTarget === t.id
                          ? "bg-white text-neutral-900 shadow-sm"
                          : "text-neutral-600 hover:text-neutral-900"
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCli}
                    className="px-3 py-1.5 text-xs font-medium border border-neutral-200 rounded-lg hover:border-neutral-400 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCli ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تم نسخ أمر الطرفية</span>
                      </>
                    ) : (
                      <>
                        <Terminal className="w-3.5 h-3.5" />
                        <span>نسخ أمر تنصيب الطرفية</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-1.5 text-xs font-medium border border-neutral-200 rounded-lg hover:border-neutral-400 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ الملف</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(formatted.filename, formatted.content)
                    }
                    className="px-3 py-1.5 text-xs font-medium border border-neutral-200 rounded-lg hover:border-neutral-400 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تنزيل</span>
                  </button>
                </div>
              </div>

              <div className="p-5 bg-neutral-950 text-neutral-100 flex-1 overflow-x-auto">
                <pre
                  dir="ltr"
                  className="text-xs sm:text-[13px] font-mono leading-relaxed whitespace-pre-wrap break-words"
                >
                  {formatted.content}
                </pre>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-700 mb-3">
                <Wand2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-neutral-900">
                مساحة المعاينة جاهزة
              </h3>
              <p className="text-xs text-neutral-500 max-w-sm mt-1 leading-relaxed">
                اختر «إضافة يدوية» أو «استيراد ملف» أو «توليد بالذكاء الاصطناعي»
                لتجهيز ملف SKILL.md وتنصيبه مباشرة عبر الطرفية.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
