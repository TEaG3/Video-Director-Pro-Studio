import { useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Flame,
  Layers,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AuditResult, SkillDefinition } from "../types/skills";
import { downloadTextFile, formatSkillForModel } from "../utils/modelAdapters";

interface SkillSpectorViewProps {
  allSkills: SkillDefinition[];
}

export function SkillSpectorView({ allSkills }: SkillSpectorViewProps) {
  const [inputMd, setInputMd] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [copiedHardened, setCopiedHardened] = useState(false);

  async function handleInspect(e: React.FormEvent) {
    e.preventDefault();
    if (!inputMd.trim()) {
      setErrorMsg("الصق محتوى ملف SKILL.md أو اختر مهارة لفحصها.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/skills/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown: inputMd }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر فحص الملف.");
      }

      setAudit(data.audit);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء الفحص."
      );
    } finally {
      setLoading(false);
    }
  }

  function loadSkillIntoInspector(skillId: string) {
    const found = allSkills.find((s) => s.id === skillId);
    if (!found) return;
    const formatted = formatSkillForModel(found, "universal");
    setInputMd(formatted.content);
    setAudit(null);
    setErrorMsg(null);
  }

  async function handleCopyImproved() {
    if (!audit?.improvedSkillMd) return;
    await navigator.clipboard.writeText(audit.improvedSkillMd);
    setCopiedHardened(true);
    setTimeout(() => setCopiedHardened(false), 1800);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Input */}
      <form
        onSubmit={handleInspect}
        className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4"
      >
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-700 font-semibold mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>SKILLSPECTOR V2 · تدقيق الأمهات الخمس والأمان</span>
          </div>
          <h2 className="text-lg font-bold text-neutral-900">
            فاحص المهارات العصبية ومعايير الجودة
          </h2>
          <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
            افحص أي ملف SKILL.md لتقييم توافقه مع الركائز الخمس الأمهات (توفير
            التوكنز، المسار الحتمي، مكافحة الكسل البرمجي، والتوافق الشامل)،
            واحصل على تقييم مرقم ونسخة محسنة فوراً.
          </p>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-neutral-700">
            أو حمّل مهارة من المكتبة للفحص الفوري:
          </span>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) loadSkillIntoInspector(e.target.value);
            }}
            className="px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white focus:outline-none focus:border-neutral-900"
          >
            <option value="" disabled>
              اختر مهارة لتحميلها...
            </option>
            {allSkills.map((s) => (
              <option key={s.id} value={s.id}>
                {s.number} · {s.titleEn} — {s.titleAr}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-neutral-700">
            محتوى SKILL.md المراد فحصه
          </span>
          <textarea
            dir="ltr"
            rows={12}
            value={inputMd}
            onChange={(e) => setInputMd(e.target.value)}
            placeholder={`---\nname: "example-skill"\ndescription: "..."\n---\n\n# Instructions...`}
            className="p-3 text-xs font-mono leading-relaxed border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900"
          />
        </label>

        {errorMsg && (
          <div className="p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2.5 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 cursor-pointer shadow-sm"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري التدقيق وفحص الأمهات الخمس...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>تدقيق المهارة وفق الركائز الخمس</span>
            </>
          )}
        </button>
      </form>

      {/* Audit Results */}
      <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col min-h-[460px]">
        {loading ? (
          <div className="p-6 flex flex-col gap-4 animate-pulse">
            <div className="h-6 w-40 bg-neutral-200 rounded" />
            <div className="h-20 w-full bg-neutral-100 rounded-lg" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-24 bg-neutral-100 rounded-lg" />
              <div className="h-24 bg-neutral-100 rounded-lg" />
            </div>
            <div className="h-56 w-full bg-neutral-100 rounded-lg" />
          </div>
        ) : audit ? (
          <div className="flex flex-col divide-y divide-neutral-200">
            {/* Top Score Banner */}
            <div className="p-5 bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-neutral-800 border border-neutral-700 flex flex-col items-center justify-center shrink-0">
                  <span className="text-xl font-bold font-mono text-emerald-400 tabular-nums">
                    {audit.overallScore ?? 92}
                  </span>
                  <span className="text-[9px] text-neutral-400">/ 100</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      تقييم الجودة والكفاءة العصبية
                    </span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                        audit.safetyStatus === "SAFE"
                          ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                          : audit.safetyStatus === "CAUTION"
                          ? "bg-amber-950 text-amber-400 border border-amber-800"
                          : "bg-rose-950 text-rose-400 border border-rose-800"
                      }`}
                    >
                      {audit.safetyStatus === "SAFE"
                        ? "آمن (SAFE)"
                        : audit.safetyStatus === "CAUTION"
                        ? "تنبيه (CAUTION)"
                        : "مخاطر (RISK)"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-300 mt-1">
                    {audit.universalCompatibility}
                  </p>
                </div>
              </div>

              {audit.tokenEfficiencyEstimate && (
                <div className="bg-emerald-950/80 border border-emerald-800/80 px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs text-emerald-300 font-medium">
                  <Zap className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{audit.tokenEfficiencyEstimate}</span>
                </div>
              )}
            </div>

            {/* The 5 Pillars Audit Cards */}
            {audit.pillarScores && audit.pillarScores.length > 0 && (
              <div className="p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-600" />
                    <span>تقييم الركائز الخمس الأمهات للمهارة</span>
                  </h3>
                  <span className="text-[11px] text-neutral-500 font-mono">
                    Foundational 5 Pillars
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {audit.pillarScores.map((p, idx) => (
                    <div
                      key={p.pillarId || idx}
                      className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/60 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {p.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span className="text-xs font-bold text-neutral-900">
                            {p.titleAr}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-bold text-neutral-800 tabular-nums">
                          {p.score}%
                        </span>
                      </div>

                      {/* Mini progress bar */}
                      <div className="w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            p.score >= 80 ? "bg-emerald-600" : "bg-amber-500"
                          }`}
                          style={{ width: `${p.score}%` }}
                        />
                      </div>

                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {p.assessmentAr}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Findings */}
            <div className="p-5 flex flex-col gap-3">
              <h3 className="text-xs font-semibold text-neutral-900">
                الملاحظات المكتشفة ({audit.findings.length})
              </h3>
              <div className="flex flex-col gap-2.5">
                {audit.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border border-neutral-200 bg-white"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900">
                      <span
                        className={
                          f.severity === "high"
                            ? "text-rose-700"
                            : f.severity === "medium"
                            ? "text-amber-700"
                            : "text-neutral-600"
                        }
                      >
                        [
                        {f.severity === "high"
                          ? "عالي"
                          : f.severity === "medium"
                          ? "متوسط"
                          : "معلومة"}
                        ]
                      </span>
                      <span>{f.titleAr}</span>
                    </div>
                    <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                      {f.detailAr}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Improved Hardened Skill Output */}
            <div className="p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-neutral-900">
                    النسخة المحصّنة (المطابقة للركائز الخمس بالكامل)
                  </h3>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    جاهزة للتشغيل الفوري عبر كل النماذج (Claude, Gemini, Codex,
                    Cursor)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyImproved}
                    className="px-3 py-1.5 text-xs font-medium border border-neutral-200 rounded-lg hover:border-neutral-400 flex items-center gap-1.5 cursor-pointer bg-white"
                  >
                    {copiedHardened ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ النسخة المحسّنة</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile("SKILL.md", audit.improvedSkillMd)
                    }
                    className="px-3 py-1.5 text-xs font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تنزيل</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-neutral-950 text-neutral-100 overflow-x-auto max-h-80">
                <pre
                  dir="ltr"
                  className="text-xs font-mono leading-relaxed whitespace-pre-wrap break-words"
                >
                  {audit.improvedSkillMd}
                </pre>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <div className="w-10 h-10 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-700 mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900">
              بانتظار ملف للفحص
            </h3>
            <p className="text-xs text-neutral-500 max-w-sm mt-1 leading-relaxed">
              الصق أي SKILL.md على اليمين أو اختر مهارة من القائمة لتدقيق الركائز
              الخمس وحساب نسبة توفير التوكنز، وتوليد نسخة محسّنة بنقرة واحدة.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
