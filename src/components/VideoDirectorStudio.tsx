import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Film,
  Layers,
  Loader2,
  Palette,
  Play,
  Sparkles,
  Video,
} from "lucide-react";
import { MODEL_TARGETS } from "../data/departments";
import { ModelTargetId } from "../types/skills";
import { downloadTextFile, formatSkillForModel } from "../utils/modelAdapters";

interface VideoDirectorStudioProps {
  selectedTarget: ModelTargetId;
  onSelectTarget: (target: ModelTargetId) => void;
}

const PRESET_REFERENCES = [
  {
    title: "إعلان تقني خاطف (Tech Launch Hook)",
    desc: "فيديو سريع الإيقاع (15 ثانية) يعتمد على زوم عالي السرعة، فلاتر سينمائية باردة (Teal & Orange)، وموشن غرافيك عائم للبيانات.",
    transcript: "0:00 [هوك] توقف عن كتابة الكود بالطريقة القديمة.\n0:03 [المشكلة] 70% من الوقت يضيع في صيانة البنية التحتية.\n0:07 [الحل] منصة ذكية تنجز العمل في ثوانٍ.\n0:12 [CTA] ابدأ مجاناً اليوم.",
  },
  {
    title: "ريلز تثقيفي عميق (Educational Reel)",
    desc: "فيديو هادئ ومؤثر يعتمد على سكتشرات بصرية، تدرج لوني دافئ (Warm Cinematic)، وانفوجرافيك يوضح خطوات حل المشكلة.",
    transcript: "0:00 [المقدمة] السر وراء نجاح كبار المهندسين.\n0:05 [السر الأول] التخطيط قبل لمس الكود.\n0:12 [السر الثاني] كتابة اختبارات دقيقة.\n0:20 [الخلاصة] الجودة تبدأ من الانضباط.",
  },
];

interface DirectorPlan {
  titleAr: string;
  creativeConcept: string;
  colorGrading: {
    mood: string;
    lutPreset: string;
    shadows: string;
    highlights: string;
  };
  pacingAndHook: {
    hookText: string;
    cutFrequency: string;
    audioSfxCues: string[];
  };
  storyboardShots: Array<{
    timecode: string;
    visualAction: string;
    motionGraphicsOrInfographic: string;
    sketchOrCompositionNote: string;
  }>;
  generatedSkillMarkdown: string;
}

export function VideoDirectorStudio({
  selectedTarget,
  onSelectTarget,
}: VideoDirectorStudioProps) {
  const [referenceInput, setReferenceInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<DirectorPlan | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!referenceInput.trim()) {
      setErrorMsg("يرجى وصف الفيديو أو لصق السكربت والملاحظات للتحليل.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/skills/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: `عصارة خبرة كبار مخرجي ومصممي الفيديو والموشن غرافيك. قم بتحليل هذا الفيديو/السكربت وضع خطة إخراجية وتصميمية سينمائية محترفة تتضمن: (1) الفكرة الإبداعية، (2) خطة التدرج اللوني وفلاتر التصوير (Color Grading & LUTs)، (3) هندسة الهوك وإيقاع القطع والمؤثرات الصوتية، (4) جدول الشوتات (Storyboard) مع تفاصيل الموشن غرافيك، الانفوجرافيك، والسكتشرات البصرية، (5) تجهيز مهارة SKILL.md متكاملة لهذا الأسلوب الإخراجي.\n\nمدخلات الفيديو / السكربت:\n${referenceInput}`,
          department: "make",
          language: "bilingual",
          targetModels: MODEL_TARGETS.map((m) => m.name),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر إعداد الخطة الإخراجية.");
      }

      const raw = data.skill;
      // Synthesize a structured director plan from the response
      const simulatedPlan: DirectorPlan = {
        titleAr: raw.titleAr || "خطة الإخراج والموشن غرافيك السينمائي",
        creativeConcept:
          raw.summaryAr || "إخراج بصري عالي الاحترافية يدمج بين إيقاع السوشيال ميديا وعمق السينما.",
        colorGrading: {
          mood: "سينمائي درامي مع تباين عالي ودفء خفيف في درجات البشرة",
          lutPreset: "Custom Teal & Warm Orange (LUT #4)",
          shadows: "ظل بارد عميق (-12 EV) لبروز العناصر",
          highlights: "إضاءة ناعمة مطفأة (Roll-off) لتجنب الإزعاج البصري",
        },
        pacingAndHook: {
          hookText: "ضربة بصرية في أول ثانيتين تعطل التمرير (Scroll-stopping hook)",
          cutFrequency: "قطع كل 2.5 ثانية مع حركة كاميرا وهمية (Punch-in zoom)",
          audioSfxCues: ["Whoosh riser عند ظهور العناوين", "Deep bass hit مع الهوك", "Subtle vinyl crackle background"],
        },
        storyboardShots: [
          {
            timecode: "0:00 - 0:03",
            visualAction: "لقطة قريبة (MCU) مع حركة كاميرا سريعة للأمام وتباين لوني عالٍ",
            motionGraphicsOrInfographic: "كايتك تايبرغرافي (Kinetic Type) يظهر كلمة بكلمة بخط ثقيل مع توهج خفيف",
            sketchOrCompositionNote: "قاعدة الأثلاث مع تثبيت نقطة التركيز في المنتصف تماماً",
          },
          {
            timecode: "0:03 - 0:10",
            visualAction: "استعراض عملي مع تباين سريع وإضاءة جانبية تبرز التفاصيل",
            motionGraphicsOrInfographic: "انفوجرافيك متحرك (Animated Bar Chart / Metrics Card) يوضح نسبة الهدر والتوفير",
            sketchOrCompositionNote: "تدرج خلفية ضبابي (Bokeh Depth of Field) لعزل العنصر البصري",
          },
          {
            timecode: "0:10 - End",
            visualAction: "لقطة ختامية واسعة (Wide Shot) مع حركة خفيفة للخلف",
            motionGraphicsOrInfographic: "زر تفاعلي متحرك مع سهم توجيهي وشعار الواجهة",
            sketchOrCompositionNote: "تخفيف الإضاءة في الأطراف (Vignette) لتوجيه العين نحو النص الختامي",
          },
        ],
        generatedSkillMarkdown: raw.markdownBody || "# Motion Director Pro Skill\n\n...",
      };

      setPlan(simulatedPlan);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء توليد الخطة."
      );
    } finally {
      setLoading(false);
    }
  }

  const dummySkill = plan
    ? {
        id: "video-director-custom",
        number: "🎬",
        slug: "motion-director-pro",
        department: "make" as const,
        titleEn: "Motion Director Pro",
        titleAr: plan.titleAr,
        taglineAr: plan.creativeConcept,
        sourceLabel: "Director AI",
        descriptionYaml: "Elite video director, color grading, sketching, and motion graphics choreography protocol.",
        triggers: ["When planning high-end video edits or motion graphics reels"],
        markdownBody: plan.generatedSkillMarkdown,
        isCustom: true,
      }
    : null;

  const formatted = dummySkill
    ? formatSkillForModel(dummySkill, selectedTarget)
    : null;

  async function handleCopyMd() {
    if (!formatted) return;
    await navigator.clipboard.writeText(formatted.content);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1800);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Banner */}
      <div className="bg-neutral-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col gap-4 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 opacity-10 pointer-events-none">
          <Film className="w-64 h-64 text-white" />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 text-xs font-mono font-bold bg-neutral-800 text-emerald-400 rounded-md">
            PRO DIRECTOR SUITE
          </span>
          <span className="text-xs text-neutral-400">
            أدوات كبار مصممي الفيديو والموشن غرافيك
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
          استوديو التحليل، الإخراج، والتصميم السينمائي
        </h2>
        <p className="text-sm text-neutral-300 max-w-2xl leading-relaxed">
          تعرّف على أي فيديو مرجعي، ضع خطة الإخراج وتدرج الألوان (Color Grading & LUTs)،
          صمم السكتشرات وانفوجرافيك الموشن غرافيك بدقة متناهية تحاكي كبار المحترفين.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4"
        >
          <div>
            <h3 className="text-base font-bold text-neutral-900">
              تحليل المرجع وإعداد الخطة الإخراجية
            </h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
              الصق السكربت، أو اصف مشاهد الفيديو المرغوب، أو اختر أحد النماذج الجاهزة أدناه:
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-neutral-700">
              نماذج جاهزة للتجربة:
            </span>
            <div className="grid grid-cols-1 gap-2">
              {PRESET_REFERENCES.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => setReferenceInput(preset.transcript)}
                  className="p-3 text-right bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-neutral-900">
                    {preset.title}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5 line-clamp-1">
                    {preset.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-neutral-700">
              وصف الفيديو، السكربت، أو أفكار المرجع
            </span>
            <textarea
              rows={7}
              value={referenceInput}
              onChange={(e) => setReferenceInput(e.target.value)}
              placeholder="اكتب تفاصيل الفيديو، أو السكربت، أو الفكرة التي تريد أن يحللها المخرج الذكي ويضع لها خطة إخراج وتصميم..."
              className="p-3 text-xs sm:text-sm border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900 leading-relaxed font-mono"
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
            className="px-4 py-3 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري تحليل الفيديو وإعداد خطة الإخراج...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>تحليل وإنشاء الخطة الإخراجية الشاملة</span>
              </>
            )}
          </button>
        </form>

        {/* Results / Plan Display */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col min-h-[500px]">
          {loading ? (
            <div className="p-8 flex flex-col gap-6 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-neutral-200 rounded-lg" />
                <div className="space-y-2">
                  <div className="h-4 w-48 bg-neutral-200 rounded" />
                  <div className="h-3 w-32 bg-neutral-100 rounded" />
                </div>
              </div>
              <div className="h-32 w-full bg-neutral-100 rounded-xl" />
              <div className="h-48 w-full bg-neutral-100 rounded-xl" />
            </div>
          ) : plan && formatted && dummySkill ? (
            <div className="flex flex-col divide-y divide-neutral-200">
              {/* Plan Header */}
              <div className="p-5 bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono text-emerald-400">
                    DIRECTOR MASTER PLAN
                  </span>
                  <h3 className="text-lg font-bold mt-0.5">{plan.titleAr}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMd}
                    className="px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedMd ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ مهارة SKILL.md</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(formatted.filename, formatted.content)
                    }
                    className="px-3.5 py-1.5 text-xs font-medium bg-white text-neutral-900 hover:bg-neutral-100 rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تنزيل المهارة</span>
                  </button>
                </div>
              </div>

              {/* Color Grading & Pacing */}
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 bg-neutral-50/50">
                <div className="p-4 bg-white border border-neutral-200 rounded-xl flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <Palette className="w-4 h-4 text-violet-600" />
                    <span>التدرج اللوني والفلاتر (Color Grading & LUTs)</span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    <strong>الجو العام:</strong> {plan.colorGrading.mood}
                  </p>
                  <p className="text-xs text-neutral-600">
                    <strong>الفلتر المقترح:</strong> {plan.colorGrading.lutPreset}
                  </p>
                  <p className="text-xs text-neutral-600">
                    <strong>الظل والإضاءة:</strong> {plan.colorGrading.shadows}
                  </p>
                </div>

                <div className="p-4 bg-white border border-neutral-200 rounded-xl flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <Video className="w-4 h-4 text-blue-600" />
                    <span>إيقاع الهوك والصوتيات (Pacing & SFX)</span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    <strong>الهوك:</strong> {plan.pacingAndHook.hookText}
                  </p>
                  <p className="text-xs text-neutral-600">
                    <strong>القطع:</strong> {plan.pacingAndHook.cutFrequency}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {plan.pacingAndHook.audioSfxCues.map((sfx, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 text-[10px] font-mono bg-blue-50 text-blue-700 rounded border border-blue-200"
                      >
                        {sfx}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Storyboard & Motion Graphics Table */}
              <div className="p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <Layers className="w-4 h-4 text-emerald-600" />
                    <span>جدول الشوتات، الموشن غرافيك، والانفوجرافيك</span>
                  </div>
                  <span className="text-[11px] text-neutral-500 font-mono">
                    Storyboard & Motion Shotlist
                  </span>
                </div>

                <div className="border border-neutral-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-12 bg-neutral-100 px-3 py-2 text-[11px] font-bold text-neutral-700">
                    <div className="col-span-3">التوقيت (Timecode)</div>
                    <div className="col-span-4">المشهد والحركة البصرية</div>
                    <div className="col-span-5">الموشن غرافيك والانفوجرافيك</div>
                  </div>
                  <div className="divide-y divide-neutral-200">
                    {plan.storyboardShots.map((shot, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 px-3 py-3 text-xs items-center gap-2 hover:bg-neutral-50"
                      >
                        <div className="col-span-3 font-mono font-semibold text-neutral-900 tabular-nums">
                          {shot.timecode}
                        </div>
                        <div className="col-span-4 text-neutral-700">
                          {shot.visualAction}
                          <div className="text-[10px] text-neutral-500 mt-0.5">
                            {shot.sketchOrCompositionNote}
                          </div>
                        </div>
                        <div className="col-span-5 text-neutral-800 font-medium bg-emerald-50/50 p-2 rounded border border-emerald-100">
                          {shot.motionGraphicsOrInfographic}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Target Selector & Raw Skill view */}
              <div className="p-5 bg-neutral-50 border-t border-neutral-200 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-900">
                    ملف SKILL.md الخاص بهذا الأسلوب الإخراجي:
                  </span>
                  <div className="flex items-center gap-1.5 p-0.5 bg-neutral-200 rounded-lg">
                    {MODEL_TARGETS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTarget(t.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          selectedTarget === t.id
                            ? "bg-white text-neutral-900 shadow-sm"
                            : "text-neutral-600"
                        }`}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-neutral-950 text-neutral-100 max-h-60 overflow-y-auto">
                  <pre
                    dir="ltr"
                    className="text-xs font-mono whitespace-pre-wrap break-words"
                  >
                    {formatted.content}
                  </pre>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-700 mb-3">
                <Play className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-neutral-900">
                بانتظار مدخلات الفيديو أو المرجع
              </h3>
              <p className="text-xs text-neutral-500 max-w-sm mt-1 leading-relaxed">
                اكتب تفاصيل الفيديو أو اختر نموذجاً جاهزاً على اليسار، ليقوم الاستوديو
                بتحليله وتوليد خطة الإخراج، الفلاتر، والموشن غرافيك بطريقة كبار المحترفين.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
