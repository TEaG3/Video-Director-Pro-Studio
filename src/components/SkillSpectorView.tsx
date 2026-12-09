import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  ShieldAlert,
  ShieldCheck,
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
          <h2 className="text-lg font-bold text-neutral-900">
            فاحص SkillSpector للأمان والتوافق
          </h2>
          <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
            افحص أي ملف SKILL.md أو قواعد Cursor قبل تثبيتها لاكتشاف مخاطر حقن
            الأوامر أو الاعتماد على نموذج واحد، واحصل على نسخة محسّنة تعمل لكل النماذج.
          </p>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-neutral-700">
            أو حمّل مهارة من المكتبة للفحص:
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
          className="px-4 py-2.5 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري الفحص الأمني...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>فحص الأمان والتوافق</span>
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
            <div className="h-56 w-full bg-neutral-100 rounded-lg" />
          </div>
        ) : audit ? (
          <div className="flex flex-col divide-y divide-neutral-200">
            <div className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {audit.safetyStatus === "SAFE" ? (
                  <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                ) : audit.safetyStatus === "CAUTION" ? (
                  <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
                ) : (
                  <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0" />
                )}
                <div>
                  <div className="text-sm font-bold text-neutral-900">
                    حالة الفحص:{" "}
                    <span>
                      {audit.safetyStatus === "SAFE"
                        ? "آمن (SAFE)"
                        : audit.safetyStatus === "CAUTION"
                        ? "يتطلب انتباه (CAUTION)"
                        : "مخاطر مرتفعة (RISK)"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    {audit.universalCompatibility}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 flex flex-col gap-3">
              <h3 className="text-xs font-semibold text-neutral-900">
                الملاحظات المكتشفة ({audit.findings.length})
              </h3>
              <div className="flex flex-col gap-2.5">
                {audit.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border border-neutral-200 bg-neutral-50/70"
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
                        [{f.severity === "high" ? "عالي" : f.severity === "medium" ? "متوسط" : "معلومة"}]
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

            <div className="p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xs font-semibold text-neutral-900">
                  النسخة المحصّنة والمتوافقة مع كل النماذج
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyImproved}
                    className="px-3 py-1.5 text-xs font-medium border border-neutral-200 rounded-lg hover:border-neutral-400 flex items-center gap-1.5 cursor-pointer"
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
              الصق أي SKILL.md على اليمين أو اختر مهارة من القائمة لفحص الأمان،
              إزالة الارتباط بنموذج واحد، وتوليد نسخة محسّنة.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
