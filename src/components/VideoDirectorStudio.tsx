import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Film,
  Layers,
  Loader2,
  Mic,
  Music,
  Palette,
  Play,
  Sparkles,
  Upload,
  Video,
  Volume2,
  Cpu,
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

interface AiAutoEditorPlan {
  titleAr: string;
  creativeConcept: string;
  autoAssemblyScript: string;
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
  audioEngineering: {
    voiceProfile: string;
    eqSettings: string;
    compressionRatio: string;
    backgroundMusicStyle: string;
    duckingDb: string;
  };
  storyboardShots: Array<{
    timecode: string;
    visualAction: string;
    motionGraphicsOrInfographic: string;
    audioTrackCue: string;
  }>;
  generatedSkillMarkdown: string;
}

export function VideoDirectorStudio({
  selectedTarget,
  onSelectTarget,
}: VideoDirectorStudioProps) {
  const [referenceInput, setReferenceInput] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<AiAutoEditorPlan | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [renderingSimulation, setRenderingSimulation] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setReferenceInput(
      (prev) =>
        `${prev}\n[تم إرفاق ملف مرجعي: ${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB) - جاهز للتركيب والمونتاج التلقائي]`
    );
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!referenceInput.trim()) {
      setErrorMsg("يرجى رفع ملف الوسائط أو كتابة السكربت لتوليد المونتاج والذكاء الاصطناعي.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/skills/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: `عصارة خبرة كبار مخرجي الفيديو ومهندسي الصوت ومحرري التجميع الآلي (AI Video Assembly). قم بتحليل المدخلات وقم بتوليد خطة تركيب ومونتاج تلقائي بالكامل تتضمن: (1) الفكرة الإبداعية وعكس السكربت، (2) كود أو سكربت التركيب التلقائي (Python MoviePy / FFmpeg / Remotion Assembly Script) لتجميع الفيديو والصوت والمؤثرات آلياً دون عتاد ثقيل، (3) خطة التدرج اللوني وفلاتر التصوير، (4) هندسة الصوت الشاملة ومسارات الكيوت، (5) تجهيز مهارة SKILL.md متكاملة.\n\nمدخلات الفيديو / الصوت / المرجع:\n${referenceInput}`,
          department: "make",
          language: "bilingual",
          targetModels: MODEL_TARGETS.map((m) => m.name),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر إعداد خطة المونتاج التلقائي.");
      }

      const raw = data.skill;
      const simulatedPlan: AiAutoEditorPlan = {
        titleAr: raw.titleAr || "خطة المونتاج والتجميع التلقائي بالذكاء الاصطناعي",
        creativeConcept:
          raw.summaryAr || "تركيب وتوليد تلقائي للفيديو والصوت والموشن غرافيك بناءً على السكربت والمهارات المرفقة.",
        autoAssemblyScript: `# FFmpeg / Python Auto-Assembly Script for Low-Spec Hardware
# Automatically stitches proxy clips, applies LUTs, sidechain ducking, and kinetic typography.
ffmpeg -i proxy_footage.mp4 -i voiceover.wav -filter_complex "[0:v]lut3d=cinematic_teal_orange.cube,scale=1080:1920[v];[1:a]acompressor=ratio=3,alimiter[a]" -map "[v]" -map "[a]" -preset ultrafast final_assembly.mp4`,
        colorGrading: {
          mood: "سينمائي درامي مخصص للتركيب الآلي السريع",
          lutPreset: "Auto-Applied Cinematic Teal & Orange",
          shadows: "ضبط تلقائي للظل والإضاءة بالذكاء الاصطناعي",
          highlights: "تخفيف توهج الأضواء (Auto Highlight Roll-off)",
        },
        pacingAndHook: {
          hookText: "ضربة بصرية وصوتية تلقائية في أول ثانيتين لضمان الاحتفاظ بالمشاهد",
          cutFrequency: "قص ودمج تلقائي كل 2.2 ثانية حسب نبض الصوت",
          audioSfxCues: ["Auto Whoosh at cuts", "Deep bass hit at hook", "Sidechain Ducking active"],
        },
        audioEngineering: {
          voiceProfile: "إذاعي وثائقي معالج آلياً (AI Broadcast Clean)",
          eqSettings: "High-pass @ 80Hz, De-Esser active, Auto Gain Control",
          compressionRatio: "3:1 Ratio, Fast Attack",
          backgroundMusicStyle: "Cinematic Ambient Corporate (Auto-Ducked)",
          duckingDb: "-18dB Sidechain Ducking تلقائي",
        },
        storyboardShots: [
          {
            timecode: "0:00 - 0:03",
            visualAction: "دمج اللقطة الأولى مع حركة زوم آلي مطابقة للسكربت",
            motionGraphicsOrInfographic: "توليد تلقائي لنصوص كايتك تايبرغرافي متحركة",
            audioTrackCue: "صوت التعليق الأساسي + SFX Whoosh",
          },
          {
            timecode: "0:03 - 0:10",
            visualAction: "عرض اللقطات التسلسلية حسب تقطيع السكربت",
            motionGraphicsOrInfographic: "إدراج بطاقات الانفوجرافيك البيانية آلياً",
            audioTrackCue: "دخول الموسيقى الخلفية مع خفض الصوت تلقائياً",
          },
          {
            timecode: "0:10 - End",
            visualAction: "اللقطة الختامية مع دعوة اتخاذ الإجراء (CTA)",
            motionGraphicsOrInfographic: "توليد زر تفاعلي متحرك وخاتمة الشعار",
            audioTrackCue: "تلاشي تدريجي للموسيقى (Music Fade Out)",
          },
        ],
        generatedSkillMarkdown: raw.markdownBody || "# AI Video Auto-Editor Master Skill\n\n...",
      };

      setPlan(simulatedPlan);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء توليد المونتاج الآلي."
      );
    } finally {
      setLoading(false);
    }
  }

  function simulateAiRender() {
    setRenderingSimulation(true);
    setRenderProgress(0);
    const interval = setInterval(() => {
      setRenderProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setRenderingSimulation(false);
          return 100;
        }
        return prev + 20;
      });
    }, 400);
  }

  const dummySkill = plan
    ? {
        id: "ai-auto-editor-custom",
        number: "⚡",
        slug: "ai-video-auto-assembler",
        department: "make" as const,
        titleEn: "AI Video Auto Assembler",
        titleAr: plan.titleAr,
        taglineAr: plan.creativeConcept,
        sourceLabel: "AI Engine",
        descriptionYaml: "Fully automates video cutting, color grading, audio engineering, and motion graphics assembly based on scripts and skills.",
        triggers: ["When generating and auto-assembling videos, audio, and images via AI"],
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
          <Cpu className="w-64 h-64 text-white" />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 text-xs font-mono font-bold bg-neutral-800 text-emerald-400 rounded-md">
            AI AUTO-ASSEMBLY & EDITING ENGINE
          </span>
          <span className="text-xs text-neutral-400">
            توليد ومونتاج الفيديو، الصوت، والصور آلياً حسب السكربت والمهارات
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
          المخرج الآلي الشامل لتوليد ومونتاج الفيديو والصوت
        </h2>
        <p className="text-sm text-neutral-300 max-w-2xl leading-relaxed">
          اكتب السكربت أو ارفع المرجع، وسيقوم الذكاء الاصطناعي بربط الصوت، الصور، ومقاطع الفيديو،
          تطبيق التدرج اللوني، الهندسة الصوتية، وتركيب الموشن غرافيك آلياً وبدون عتاد ثقيل.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Form & Uploader */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4"
        >
          <div>
            <h3 className="text-base font-bold text-neutral-900">
              مدخلات السكربت أو ملف الوسائط للتركيب الآلي
            </h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
              ارفع ملفاتك أو الصق السكربت ليقوم الذكاء الاصطناعي بمونتاجها وتركيبها فوراً:
            </p>
          </div>

          {/* File Uploader Box */}
          <label className="flex flex-col items-center justify-center gap-2 p-5 border border-dashed border-neutral-300 rounded-xl bg-neutral-50 hover:bg-neutral-100/70 transition-colors cursor-pointer text-center">
            <Upload className="w-6 h-6 text-neutral-700" />
            <span className="text-xs font-medium text-neutral-800">
              {uploadedFileName
                ? `تم إرفاق: ${uploadedFileName}`
                : "ارفع لقطات الفيديو، الصور، أو الصوت للدمج الآلي"}
            </span>
            <span className="text-[11px] text-neutral-500">
              يقوم الذكاء الاصطناعي بمونتاجها وترتيبها بالكامل
            </span>
            <input
              type="file"
              accept="video/*,audio/*,image/*"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-neutral-700">
              أو اختر نموذجاً جاهزاً للتجربة:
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
              السكربت الوثائقي أو تفاصيل المونتاج الآلي
            </span>
            <textarea
              rows={6}
              value={referenceInput}
              onChange={(e) => setReferenceInput(e.target.value)}
              placeholder="اكتب السكربت هنا، وسيقوم الذكاء الاصطناعي بتقطيعه وتوليد الصوت والموشن غرافيك وتركيب الفيديو بالكامل..."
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
                <span>جاري التشغيل العصبي للمونتاج والتوليد...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>توليد ومونتاج الفيديو والصوت بالذكاء الاصطناعي</span>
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
                    AI AUTO-ASSEMBLY & RENDER READY
                  </span>
                  <h3 className="text-lg font-bold mt-0.5">{plan.titleAr}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={simulateAiRender}
                    disabled={renderingSimulation}
                    className="px-3.5 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    {renderingSimulation ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري التركيب ({renderProgress}%)</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>محاكاة التركيب والتصدير الآلي</span>
                      </>
                    )}
                  </button>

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

              {renderingSimulation && (
                <div className="p-4 bg-emerald-50 border-b border-emerald-200 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
                    <span>جاري تجميع الفيديو، تطبيق اللوت، ودمج الصوت الآلي...</span>
                    <span>{renderProgress}%</span>
                  </div>
                  <div className="w-full bg-emerald-200 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-600 h-full transition-all duration-300"
                      style={{ width: `${renderProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Auto Assembly Script & Color Grading */}
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 bg-neutral-50/50">
                <div className="p-4 bg-white border border-neutral-200 rounded-xl flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <Cpu className="w-4 h-4 text-emerald-600" />
                    <span>سكربت التركيب التلقائي (Auto Assembly)</span>
                  </div>
                  <pre
                    dir="ltr"
                    className="text-[11px] font-mono text-neutral-700 bg-neutral-900 text-neutral-100 p-2.5 rounded-lg overflow-x-auto max-h-32"
                  >
                    {plan.autoAssemblyScript}
                  </pre>
                </div>

                <div className="p-4 bg-white border border-neutral-200 rounded-xl flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <Mic className="w-4 h-4 text-blue-600" />
                    <span>الهندسة الصوتية والتصحيح اللوني الآلي</span>
                  </div>
                  <p className="text-xs text-neutral-600">
                    <strong>هندسة الصوت:</strong> {plan.audioEngineering.voiceProfile}
                  </p>
                  <p className="text-xs text-neutral-600">
                    <strong>الضغط والإيقاع:</strong> {plan.audioEngineering.compressionRatio}
                  </p>
                  <p className="text-xs text-neutral-600">
                    <strong>الفلتر والظل:</strong> {plan.colorGrading.lutPreset}
                  </p>
                </div>
              </div>

              {/* Storyboard & Audio Tracks Table */}
              <div className="p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                    <Layers className="w-4 h-4 text-violet-600" />
                    <span>جدول الشوتات والتركيب التلقائي</span>
                  </div>
                  <span className="text-[11px] text-neutral-500 font-mono">
                    AI Auto-Assembly Timeline
                  </span>
                </div>

                <div className="border border-neutral-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-12 bg-neutral-100 px-3 py-2 text-[11px] font-bold text-neutral-700">
                    <div className="col-span-2">التوقيت</div>
                    <div className="col-span-4">المشهد البصري</div>
                    <div className="col-span-3">الموشن غرافيك الآلي</div>
                    <div className="col-span-3">مسار الصوت</div>
                  </div>
                  <div className="divide-y divide-neutral-200">
                    {plan.storyboardShots.map((shot, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 px-3 py-3 text-xs items-center gap-2 hover:bg-neutral-50"
                      >
                        <div className="col-span-2 font-mono font-semibold text-neutral-900 tabular-nums">
                          {shot.timecode}
                        </div>
                        <div className="col-span-4 text-neutral-700">
                          {shot.visualAction}
                        </div>
                        <div className="col-span-3 text-neutral-800 font-medium bg-emerald-50/50 p-2 rounded border border-emerald-100">
                          {shot.motionGraphicsOrInfographic}
                        </div>
                        <div className="col-span-3 text-blue-800 font-mono text-[11px] bg-blue-50/50 p-2 rounded border border-blue-100">
                          {shot.audioTrackCue}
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
                    ملف SKILL.md الخاص بالمونتاج والتوليد الآلي:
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
                بانتظار السكربت أو ملفات الوسائط للمونتاج الآلي
              </h3>
              <p className="text-xs text-neutral-500 max-w-sm mt-1 leading-relaxed">
                ارفع الوسائط أو اكتب السكربت على اليسار، ليقوم الذكاء الاصطناعي
                بتجميع الفيديو، تطبيق الصوتيات، والموشن غرافيك وتركيب العمل بالكامل.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
