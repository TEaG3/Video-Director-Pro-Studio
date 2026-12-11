import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Clapperboard,
  Code2,
  Copy,
  Cpu,
  Download,
  Eye,
  Film,
  Headphones,
  Image as ImageIcon,
  Loader2,
  Mic,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Terminal,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from "lucide-react";
import { MODEL_TARGETS } from "../data/departments";
import { ModelTargetId, SkillDefinition } from "../types/skills";
import { downloadTextFile, formatSkillForModel } from "../utils/modelAdapters";

interface VideoDirectorStudioProps {
  selectedTarget: ModelTargetId;
  onSelectTarget: (target: ModelTargetId) => void;
  onSaveToLibrary: (skill: SkillDefinition) => void;
}

interface StoryboardShot {
  timecode: string;
  visualAction: string;
  motionGraphics: string;
  audioCue: string;
}

interface DirectorPlan {
  slug: string;
  titleEn: string;
  titleAr: string;
  descriptionYaml: string;
  detectedStyleSummary: string;
  imageVisualAnalysis?: {
    subjectAndSetting: string;
    lightingAndPalette: string;
    narrativeTone: string;
  };
  matchingFollowupPrompts?: string[];
  voiceoverScript: string;
  visualAndColorNote: string;
  motionAndInfographicNote: string;
  audioAndMusicNote: string;
  autoAssemblyScript?: string;
  colorGrading?: {
    mood: string;
    lutPreset: string;
    adjustment: string;
  };
  audioEngineering?: {
    voiceProfile: string;
    duckingDb: string;
    musicStyle: string;
    soundEffectsCues?: string[];
  };
  storyboardShots?: StoryboardShot[];
  markdownBody: string;
}

type StudioResultTab =
  | "script"
  | "imageMatch"
  | "audioMixer"
  | "storyboard"
  | "assembly"
  | "skill";

interface MediaItem {
  id: string;
  name: string;
  mimeType: string;
  base64: string;
  sizeMb: string;
  previewUrl: string;
}

const MAX_MEDIA_BYTES = 8 * 1024 * 1024;

// Instant Canvas PNG sample images so users can test image-to-script with 1 click
function createSamplePngDataUrl(
  title: string,
  gradientStart: string,
  gradientEnd: string,
  accentColor: string
): string {
  if (typeof document === "undefined") return "";
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    const grad = ctx.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, gradientStart);
    grad.addColorStop(1, gradientEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 360);

    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(320, 180, 90, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(320, 180, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1.0;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(title, 320, 175);

    ctx.font = "14px sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("AI Vision Analysis Reference Shot", 320, 215);

    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}

const SAMPLE_PRESET_IMAGES = [
  {
    label: "إعلان عطر فاخر (Cinematic Luxury)",
    desc: "إضاءة جانبية درامية، خلفية داكنة، وزجاجة عطر ذهبية",
    gradientStart: "#0f172a",
    gradientEnd: "#1e1b4b",
    accent: "#fbbf24",
    idea: "إعلان سنمائي فاخر لمنتج عطر عربي راقٍ، إيقاع بطيء، صوت رخيم، ومؤثرات قطرات ناعمة.",
  },
  {
    label: "ذكاء اصطناعي مستقبلي (Cyberpunk Neon)",
    desc: "ألوان نيون سايبربانك (سماوي وبنفسجي)، شاشات بيانات، وبرمجة عصبية",
    gradientStart: "#020617",
    gradientEnd: "#083344",
    accent: "#06b6d4",
    idea: "فيديو تقني سريع الإيقاع عن منصة ذكاء اصطناعي خارقة، موسيقى سينثوايف، ونصوص متحركة.",
  },
  {
    label: "مقهى صباحي دافئ (Artisan Coffee)",
    desc: "ضوء شمس ذهبي (Golden Hour)، تبخير حليب، وتجربة قهوة مختصة",
    gradientStart: "#451a03",
    gradientEnd: "#78350f",
    accent: "#f59e0b",
    idea: "مقطع وثائقي هادئ عن فن القهوة المختصة، موسيقى أكوستيك دافئة، وأصوات فولي طبيعية.",
  },
];

function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `media-director-${Date.now()}`;
}

export function VideoDirectorStudio({
  selectedTarget,
  onSelectTarget,
  onSaveToLibrary,
}: VideoDirectorStudioProps) {
  const [idea, setIdea] = useState("");
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<DirectorPlan | null>(null);
  const [activeResultTab, setActiveResultTab] =
    useState<StudioResultTab>("script");

  // Speech & Audio Player states
  const [isPlayingSpeech, setIsPlayingSpeech] = useState(false);
  const [isPausedSpeech, setIsPausedSpeech] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedAssembly, setCopiedAssembly] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedPromptIdx, setCopiedPromptIdx] = useState<number | null>(null);
  const [savedSkillId, setSavedSkillId] = useState<string | null>(null);

  // Web Audio ambient tone oscillator
  const [ambientAudioOn, setAmbientAudioOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ambientGainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    return () => {
      mediaList.forEach((m) => {
        if (m.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(m.previewUrl);
        }
      });
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      stopAmbientTone();
    };
  }, [mediaList]);

  function stopAmbientTone() {
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
      ambientGainRef.current = null;
    }
  }

  function getAudioContext(): AudioContext | null {
    try {
      if (audioCtxRef.current) return audioCtxRef.current;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      return ctx;
    } catch {
      return null;
    }
  }

  // Play synthesized SFX sound for interactive audio preview
  function playSyntheticSfx(type: "whoosh" | "chime" | "bassdrop") {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume();
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === "whoosh") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.15);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.35);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (type === "chime") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.52);
    } else if (type === "bassdrop") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.6);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.start(now);
      osc.stop(now + 0.75);
    }
  }

  function toggleAmbientTone() {
    if (ambientAudioOn) {
      stopAmbientTone();
      setAmbientAudioOn(false);
      return;
    }

    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.setValueAtTime(82.4, ctx.currentTime); // Low E drone

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(220, ctx.currentTime);

      gain.gain.setValueAtTime(isPlayingSpeech ? 0.02 : 0.06, ctx.currentTime);
      ambientGainRef.current = gain;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      setAmbientAudioOn(true);
    } catch {
      setAmbientAudioOn(false);
    }
  }

  function handleAddSampleImage(sample: (typeof SAMPLE_PRESET_IMAGES)[0]) {
    const dataUrl = createSamplePngDataUrl(
      sample.label,
      sample.gradientStart,
      sample.gradientEnd,
      sample.accent
    );
    if (!dataUrl) return;
    const commaIdx = dataUrl.indexOf(",");
    const base64 = dataUrl.slice(commaIdx + 1);

    const newItem: MediaItem = {
      id: `sample-${Date.now()}-${Math.random()}`,
      name: `${sample.label}.png`,
      mimeType: "image/png",
      base64,
      sizeMb: "0.2",
      previewUrl: dataUrl,
    };

    setMediaList((prev) => [...prev, newItem].slice(0, 4));
    if (!idea) {
      setIdea(sample.idea);
    }
    setErrorMsg(null);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    e.target.value = "";
    if (!files || files.length === 0) return;

    const availableSlots = 4 - mediaList.length;
    if (availableSlots <= 0) {
      setErrorMsg("يمكنك رفع حتى 4 صور أو ملفات كحد أقصى.");
      return;
    }

    const filesToLoad = Array.from(files).slice(0, availableSlots);

    for (const file of filesToLoad) {
      if (!/^(image|audio|video)\//.test(file.type)) {
        setErrorMsg("يرجى اختيار ملفات صور أو صوتيات أو فيديو صالحة.");
        continue;
      }

      if (file.size > MAX_MEDIA_BYTES) {
        setErrorMsg("الحد الأقصى لكل ملف هو 8 ميجابايت.");
        continue;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const commaIdx = result.indexOf(",");
        const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : "";
        if (!base64) return;

        const newItem: MediaItem = {
          id: `upload-${Date.now()}-${Math.random()}`,
          name: file.name,
          mimeType: file.type,
          base64,
          sizeMb: (file.size / (1024 * 1024)).toFixed(1),
          previewUrl: URL.createObjectURL(file),
        };

        setMediaList((prev) => [...prev, newItem].slice(0, 4));
      };
      reader.readAsDataURL(file);
    }
  }

  function handleRemoveMedia(id: string) {
    setMediaList((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target?.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((m) => m.id !== id);
    });
  }

  // Web Speech API Voiceover Player
  function handlePlaySpeech() {
    if (!plan?.voiceoverScript) return;
    if (!("speechSynthesis" in window)) {
      setErrorMsg("متصفحك لا يدعم توليد الصوت المباشر (Web Speech API).");
      return;
    }

    if (isPausedSpeech) {
      window.speechSynthesis.resume();
      setIsPausedSpeech(false);
      setIsPlayingSpeech(true);
      if (ambientGainRef.current && audioCtxRef.current) {
        ambientGainRef.current.gain.setTargetAtTime(
          0.02,
          audioCtxRef.current.currentTime,
          0.1
        );
      }
      return;
    }

    window.speechSynthesis.cancel();

    // Clean script text from bracketed timecodes like [0:00], [0:05]
    const cleanScript = plan.voiceoverScript
      .replace(/\[\d+:\d+(?:[ -]+\d+:\d+)?\]/g, " ")
      .replace(/\[.*?\]/g, " ")
      .trim();

    const utterance = new SpeechSynthesisUtterance(cleanScript);
    utterance.rate = speechRate;
    utterance.pitch = 1.0;

    // Pick Arabic voice if available
    const voices = window.speechSynthesis.getVoices();
    const arVoice = voices.find(
      (v) => v.lang.startsWith("ar") || v.name.includes("Arabic")
    );
    if (arVoice) {
      utterance.voice = arVoice;
    } else {
      utterance.lang = "ar-SA";
    }

    utterance.onstart = () => {
      setIsPlayingSpeech(true);
      setIsPausedSpeech(false);
      // Auto duck ambient audio if playing
      if (ambientGainRef.current && audioCtxRef.current) {
        ambientGainRef.current.gain.setTargetAtTime(
          0.02,
          audioCtxRef.current.currentTime,
          0.1
        );
      }
    };

    utterance.onend = () => {
      setIsPlayingSpeech(false);
      setIsPausedSpeech(false);
      if (ambientGainRef.current && audioCtxRef.current) {
        ambientGainRef.current.gain.setTargetAtTime(
          0.06,
          audioCtxRef.current.currentTime,
          0.2
        );
      }
    };

    utterance.onerror = () => {
      setIsPlayingSpeech(false);
      setIsPausedSpeech(false);
    };

    window.speechSynthesis.speak(utterance);
  }

  function handlePauseSpeech() {
    if ("speechSynthesis" in window && isPlayingSpeech) {
      window.speechSynthesis.pause();
      setIsPausedSpeech(true);
      setIsPlayingSpeech(false);
      if (ambientGainRef.current && audioCtxRef.current) {
        ambientGainRef.current.gain.setTargetAtTime(
          0.06,
          audioCtxRef.current.currentTime,
          0.2
        );
      }
    }
  }

  function handleStopSpeech() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsPlayingSpeech(false);
      setIsPausedSpeech(false);
      if (ambientGainRef.current && audioCtxRef.current) {
        ambientGainRef.current.gain.setTargetAtTime(
          0.06,
          audioCtxRef.current.currentTime,
          0.2
        );
      }
    }
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (mediaList.length === 0 && !idea.trim()) {
      setErrorMsg("اكتب فكرة قصيرة أو ارفع صورة / مقطع للبدء.");
      return;
    }

    handleStopSpeech();
    setLoading(true);
    setErrorMsg(null);
    setSavedSkillId(null);

    try {
      const mediaItemsPayload = mediaList.map((m) => ({
        data: m.base64,
        mimeType: m.mimeType,
        name: m.name,
      }));

      const res = await fetch("/api/director/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: idea.trim(),
          mediaItems: mediaItemsPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر تحليل المحتوى.");
      }

      setPlan(data.plan as DirectorPlan);
      setActiveResultTab("script");
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء التحليل."
      );
    } finally {
      setLoading(false);
    }
  }

  const generatedSkill: SkillDefinition | null = plan
    ? {
        id: `director-${sanitizeSlug(plan.slug)}`,
        number: "22",
        slug: sanitizeSlug(plan.slug),
        department: "make",
        titleEn: plan.titleEn || "Media Production Skill",
        titleAr: plan.titleAr || "مهارة إنتاج ومونتاج",
        taglineAr: plan.detectedStyleSummary,
        sourceLabel: "Director AI",
        descriptionYaml:
          plan.descriptionYaml ||
          "Directs script, color mood, motion graphics, and audio pacing cleanly.",
        triggers: [
          "When producing or editing short-form video, audio voiceover, or visual scenes in this style",
        ],
        markdownBody: plan.markdownBody,
        isCustom: true,
        updatedAt: new Date().toISOString(),
      }
    : null;

  const formatted = generatedSkill
    ? formatSkillForModel(generatedSkill, selectedTarget)
    : null;

  async function handleCopyScript() {
    if (!plan?.voiceoverScript) return;
    await navigator.clipboard.writeText(plan.voiceoverScript);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 1800);
  }

  async function handleCopyAssembly() {
    if (!plan?.autoAssemblyScript) return;
    await navigator.clipboard.writeText(plan.autoAssemblyScript);
    setCopiedAssembly(true);
    setTimeout(() => setCopiedAssembly(false), 1800);
  }

  async function handleCopyMd() {
    if (!formatted) return;
    await navigator.clipboard.writeText(formatted.content);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1800);
  }

  async function handleCopyPrompt(prompt: string, idx: number) {
    await navigator.clipboard.writeText(prompt);
    setCopiedPromptIdx(idx);
    setTimeout(() => setCopiedPromptIdx(null), 1800);
  }

  function handleSaveSkill() {
    if (!generatedSkill) return;
    const uniqueSkill: SkillDefinition = {
      ...generatedSkill,
      id: `custom-${Date.now()}`,
    };
    setSavedSkillId(uniqueSkill.id);
    onSaveToLibrary(uniqueSkill);
  }

  const hasImages = mediaList.some((m) => m.mimeType.startsWith("image/"));

  return (
    <div className="flex flex-col gap-6">
      {/* Editorial Header */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-700 font-semibold">
            <Film className="w-4 h-4" />
            <span>AI MULTIMODAL DIRECTOR · استخراج الأسلوب وهندسة الصوت</span>
          </div>
          <h2 className="text-xl font-bold text-neutral-900 mt-1">
            المخرج السينمائي الذكي: من الصورة أو الفكرة إلى المونتاج والصوت
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 mt-1 max-w-2xl leading-relaxed">
            ارفع صورة أو مجموعة صور ليتعرف الذكاء الاصطناعي على ألوانها وإضاءتها
            ويبني سكربتاً متطابقاً معها، مع هندسة صوتية وتوليد صوتي مباشر (TTS)
            وبرومبتات لتوليد مشاهد متناسقة بالذكاء الاصطناعي.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Step 1: Input Form */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4"
        >
          {/* File Upload Box */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-800">
                ارفع صورك هنا (حتى 4 صور لقصة متسلسلة):
              </span>
              <span className="text-[11px] text-emerald-700 font-medium">
                {mediaList.length} / 4 مرفقة
              </span>
            </div>

            {/* List of uploaded media cards */}
            {mediaList.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {mediaList.map((m, idx) => (
                  <div
                    key={m.id}
                    className="relative group border border-neutral-200 rounded-xl overflow-hidden bg-neutral-900 aspect-video flex items-center justify-center"
                  >
                    {m.mimeType.startsWith("image/") ? (
                      <img
                        src={m.previewUrl}
                        alt={m.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-white text-xs font-mono p-2 text-center">
                        {m.name}
                      </div>
                    )}
                    <div className="absolute top-1.5 right-1.5 bg-neutral-900/80 text-white px-1.5 py-0.5 rounded text-[10px] font-mono">
                      مشهد #{idx + 1}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMedia(m.id)}
                      className="absolute top-1.5 left-1.5 p-1 bg-black/60 hover:bg-black text-white rounded-md cursor-pointer transition-colors"
                      title="إزالة الصورة"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {mediaList.length < 4 && (
              <label className="flex flex-col items-center justify-center gap-2 p-5 border border-dashed border-neutral-300 rounded-xl bg-neutral-50 hover:bg-neutral-100/70 transition-colors cursor-pointer text-center">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-700">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-medium text-neutral-800 block">
                    {mediaList.length > 0
                      ? "+ إضافة صورة أخرى للمشهد التالي"
                      : "اسحب أو اختر صورة لإنشاء سكربت وصوتيات مشابهة لها"}
                  </span>
                  <span className="text-[11px] text-neutral-500 mt-0.5 block">
                    يحلل الذكاء الاصطناعي الإضاءة والألوان ويبني السيناريو
                    المطابق
                  </span>
                </div>
                <input
                  type="file"
                  multiple
                  accept="image/*,audio/*,video/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}

            {/* Quick 1-click Sample Images */}
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-[11px] font-medium text-neutral-600">
                أو جرب بنقرة واحدة صورة نموذجية جاهزة:
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {SAMPLE_PRESET_IMAGES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => handleAddSampleImage(sample)}
                    className="p-2.5 text-right bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-neutral-900">
                        {sample.label}
                      </div>
                      <div className="text-[10px] text-neutral-500">
                        {sample.desc}
                      </div>
                    </div>
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0 font-medium">
                      + تجربة
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Brief Textarea */}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-neutral-800">
              توجيهات إضافية أو فكرة الفيديو (اختياري)
            </span>
            <textarea
              rows={3}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="اكتب فكرة سريعة (مثال: ركز على الجانب الفاخر، نبرة هادئة ورخيمة، مؤثرات صوتية دقيقة)..."
              className="p-3 text-xs sm:text-sm border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900 leading-relaxed"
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
            className="px-4 py-3 text-sm font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 cursor-pointer shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري قراءة الصورة وتوليد السكربت وهندسة الصوت...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>
                  {hasImages
                    ? `تحليل ${mediaList.length} صورة وتوليد السكربت والصوت`
                    : "تحليل ومونتاج بالذكاء الاصطناعي"}
                </span>
              </>
            )}
          </button>
        </form>

        {/* Step 2: Output Display with Audio Player & Tabs */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col min-h-[500px]">
          {loading ? (
            <div className="p-6 flex flex-col gap-5 animate-pulse">
              <div className="space-y-2">
                <div className="h-4 w-48 bg-neutral-200 rounded" />
                <div className="h-3 w-72 bg-neutral-100 rounded" />
              </div>
              <div className="h-28 w-full bg-neutral-100 rounded-xl" />
              <div className="grid grid-cols-3 gap-3">
                <div className="h-20 bg-neutral-100 rounded-lg" />
                <div className="h-20 bg-neutral-100 rounded-lg" />
                <div className="h-20 bg-neutral-100 rounded-lg" />
              </div>
              <div className="h-44 w-full bg-neutral-100 rounded-xl" />
            </div>
          ) : plan && formatted && generatedSkill ? (
            <div className="flex flex-col">
              {/* Primary Top Header */}
              <div className="p-5 flex flex-wrap items-center justify-between gap-3 bg-neutral-50/70 border-b border-neutral-200">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-neutral-500 font-mono">
                    <span dir="ltr">{generatedSkill.slug}</span>
                    <span>·</span>
                    <span dir="ltr">{plan.titleEn}</span>
                  </div>
                  <h3 className="text-lg font-bold text-neutral-900 mt-0.5">
                    {plan.titleAr}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveSkill}
                    className="px-3.5 py-2 text-xs font-medium bg-neutral-900 hover:bg-neutral-800 text-white rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {savedSkillId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>تم الحفظ في المكتبة</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>حفظ في مكتبتي</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyMd}
                    className="px-3 py-2 text-xs font-medium bg-white border border-neutral-200 hover:border-neutral-400 text-neutral-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedMd ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ SKILL.md</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(formatted.filename, formatted.content)
                    }
                    className="px-3 py-2 text-xs font-medium bg-white border border-neutral-200 hover:border-neutral-400 text-neutral-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تنزيل</span>
                  </button>
                </div>
              </div>

              {/* Interactive Audio Player Bar for Voiceover Preview */}
              <div className="p-4 bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {isPlayingSpeech ? (
                    <button
                      type="button"
                      onClick={handlePauseSpeech}
                      className="w-10 h-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-neutral-950 flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-sm"
                      title="إيقاف مؤقت"
                    >
                      <Pause className="w-5 h-5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePlaySpeech}
                      className="w-10 h-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-neutral-950 flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-sm"
                      title="استماع للسكربت الصوتي المباشر"
                    >
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </button>
                  )}

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">
                        {isPlayingSpeech
                          ? "جاري نطق السكربت الصوتي..."
                          : isPausedSpeech
                          ? "الصوت متوقف مؤقتاً"
                          : "استمع إلى السكربت بنبرة صوتية حية (TTS)"}
                      </span>
                      {isPlayingSpeech && (
                        <div className="flex items-center gap-0.5">
                          <span className="w-1 h-3 bg-emerald-400 rounded-full animate-bounce" />
                          <span className="w-1 h-4 bg-emerald-400 rounded-full animate-bounce [animation-delay:0.15s]" />
                          <span className="w-1 h-2 bg-emerald-400 rounded-full animate-bounce [animation-delay:0.3s]" />
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">
                      تقييم الإيقاع ومخارج الحروف والتوقيت الزمني
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Speed switch */}
                  <div className="flex items-center bg-neutral-800 rounded-lg p-0.5 text-[11px]">
                    {[0.85, 1.0, 1.15].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => {
                          setSpeechRate(rate);
                          if (isPlayingSpeech) {
                            handleStopSpeech();
                          }
                        }}
                        className={`px-2 py-0.5 rounded cursor-pointer ${
                          speechRate === rate
                            ? "bg-white text-neutral-950 font-bold"
                            : "text-neutral-400 hover:text-white"
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>

                  {(isPlayingSpeech || isPausedSpeech) && (
                    <button
                      type="button"
                      onClick={handleStopSpeech}
                      className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                      title="إعادة ضبط الصوت"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}

                  {/* Ambient sound drone toggle (Web Audio API) */}
                  <button
                    type="button"
                    onClick={toggleAmbientTone}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                      ambientAudioOn
                        ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                        : "bg-neutral-800 hover:bg-neutral-700 text-neutral-400"
                    }`}
                    title="محاكاة الموسيقى الخلفية مع خفض الصوت التلقائي (Sidechain Ducking)"
                  >
                    {ambientAudioOn ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                        <span>نغمة سينمائية + Ducking</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>نغمة خلفية</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Clean Secondary Navigation Tabs */}
              <div className="border-b border-neutral-200 bg-neutral-50 px-4 flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveResultTab("script")}
                  className={`py-2.5 px-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                    activeResultTab === "script"
                      ? "border-neutral-900 text-neutral-900 font-bold bg-white"
                      : "border-transparent text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>السكربت الصوتي المباشر</span>
                </button>

                {plan.imageVisualAnalysis && (
                  <button
                    type="button"
                    onClick={() => setActiveResultTab("imageMatch")}
                    className={`py-2.5 px-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                      activeResultTab === "imageMatch"
                        ? "border-neutral-900 text-neutral-900 font-bold bg-white"
                        : "border-transparent text-neutral-600 hover:text-neutral-900"
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>تحليل الصورة وبرومبتات المشاهد المتطابقة</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveResultTab("audioMixer")}
                  className={`py-2.5 px-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                    activeResultTab === "audioMixer"
                      ? "border-neutral-900 text-neutral-900 font-bold bg-white"
                      : "border-transparent text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 text-blue-600" />
                  <span>ميكسر هندسة الصوت (Audio Console)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveResultTab("storyboard")}
                  className={`py-2.5 px-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                    activeResultTab === "storyboard"
                      ? "border-neutral-900 text-neutral-900 font-bold bg-white"
                      : "border-transparent text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  <span>
                    جدول المشاهد والمونتاج (
                    {plan.storyboardShots?.length ?? 0})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveResultTab("assembly")}
                  className={`py-2.5 px-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                    activeResultTab === "assembly"
                      ? "border-neutral-900 text-neutral-900 font-bold bg-white"
                      : "border-transparent text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>كود التجميع التلقائي (FFmpeg)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveResultTab("skill")}
                  className={`py-2.5 px-3 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                    activeResultTab === "skill"
                      ? "border-neutral-900 text-neutral-900 font-bold bg-white"
                      : "border-transparent text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>ملف SKILL.md</span>
                </button>
              </div>

              {/* Tab 1: Script & Production Highlights */}
              {activeResultTab === "script" && (
                <div className="p-5 flex flex-col gap-4">
                  <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
                    <div className="text-xs font-bold text-emerald-950 mb-1">
                      الرؤية والأسلوب المستوحى من الصور المدخلة
                    </div>
                    <p className="text-xs sm:text-sm text-emerald-900 leading-relaxed">
                      {plan.detectedStyleSummary}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                        <Mic className="w-3.5 h-3.5 text-neutral-700" />
                        <span>السكربت الصوتي الجاهز للتسجيل أو التوليد</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyScript}
                        className="px-2.5 py-1 text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-md flex items-center gap-1 cursor-pointer"
                      >
                        {copiedScript ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>تم نسخ السكربت</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>نسخ السكربت</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs sm:text-sm text-neutral-800 whitespace-pre-wrap leading-relaxed font-mono">
                      {plan.voiceoverScript}
                    </div>
                  </div>

                  {/* 3 Quick Highlight Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                    <div className="p-3.5 rounded-lg border border-neutral-200 bg-white">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900 mb-1">
                        <Palette className="w-3.5 h-3.5 text-violet-600" />
                        <span>الألوان والتصوير</span>
                      </div>
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {plan.visualAndColorNote}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg border border-neutral-200 bg-white">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900 mb-1">
                        <Wand2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>الموشن والانفوجرافيك</span>
                      </div>
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {plan.motionAndInfographicNote}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg border border-neutral-200 bg-white">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900 mb-1">
                        <Volume2 className="w-3.5 h-3.5 text-blue-600" />
                        <span>هندسة الصوت</span>
                      </div>
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {plan.audioAndMusicNote}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Image Analysis & Sequential Matching Prompts */}
              {activeResultTab === "imageMatch" && plan.imageVisualAnalysis && (
                <div className="p-5 flex flex-col gap-4">
                  <div className="border border-neutral-200 rounded-xl p-4 bg-neutral-50/70 flex flex-col gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                      <Eye className="w-4 h-4 text-emerald-600" />
                      <span>تحليل الصورة المرفوعة واستخراج الأسلوب البصري</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="bg-white p-3 rounded-lg border border-neutral-200">
                        <div className="text-[11px] font-bold text-neutral-500 mb-0.5">
                          الموضوع والبيئة
                        </div>
                        <div className="text-xs text-neutral-800 leading-relaxed">
                          {plan.imageVisualAnalysis.subjectAndSetting}
                        </div>
                      </div>

                      <div className="bg-white p-3 rounded-lg border border-neutral-200">
                        <div className="text-[11px] font-bold text-neutral-500 mb-0.5">
                          الإضاءة وتدرج الألوان
                        </div>
                        <div className="text-xs text-neutral-800 leading-relaxed">
                          {plan.imageVisualAnalysis.lightingAndPalette}
                        </div>
                      </div>

                      <div className="bg-white p-3 rounded-lg border border-neutral-200">
                        <div className="text-[11px] font-bold text-neutral-500 mb-0.5">
                          النبرة السردية والشعور
                        </div>
                        <div className="text-xs text-neutral-800 leading-relaxed">
                          {plan.imageVisualAnalysis.narrativeTone}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Matching Image Generation Prompts */}
                  {plan.matchingFollowupPrompts &&
                    plan.matchingFollowupPrompts.length > 0 && (
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                              <span>
                                برومبتات توليد مشاهد متطابقة (Sequential AI Shot
                                Prompts)
                              </span>
                            </h4>
                            <p className="text-[11px] text-neutral-500 mt-0.5">
                              انسخ هذه البرومبتات في Midjourney أو Flux أو
                              Imagen لتوليد لقطات لاحقة بنفس هوية الصورة:
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          {plan.matchingFollowupPrompts.map((p, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl border border-neutral-200 bg-white flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-mono font-semibold text-neutral-500 mb-1">
                                  لقطة #{idx + 1}
                                </div>
                                <p
                                  dir="ltr"
                                  className="text-xs font-mono text-neutral-800 leading-relaxed select-all"
                                >
                                  {p}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyPrompt(p, idx)}
                                className="px-2.5 py-1 text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-md flex items-center gap-1 cursor-pointer shrink-0 mt-1"
                              >
                                {copiedPromptIdx === idx ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    <span>تم النسخ</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>نسخ البرومبت</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              )}

              {/* Tab 3: Interactive Audio Mixer Console */}
              {activeResultTab === "audioMixer" && (
                <div className="p-5 flex flex-col gap-4">
                  <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-blue-950">
                        <Sliders className="w-4 h-4 text-blue-600" />
                        <span>ميكسر قنوات الصوت وهندسة الماسترينغ</span>
                      </div>
                      <span className="text-[11px] text-blue-700 font-mono">
                        3-Channel Audio Engine
                      </span>
                    </div>

                    {/* 3 Channel Strips */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {/* Channel 1: Voiceover */}
                      <div className="bg-white p-3.5 rounded-xl border border-neutral-200 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-900 flex items-center gap-1">
                            <Mic className="w-3.5 h-3.5 text-emerald-600" />
                            <span>1. مسار الصوت البشري</span>
                          </span>
                          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold">
                            Primary
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-600 leading-relaxed">
                          <strong>الملف الصوتي:</strong>{" "}
                          {plan.audioEngineering?.voiceProfile || "Broadcast EQ"}
                        </div>
                        <div className="p-2 bg-neutral-50 rounded text-[10px] font-mono text-neutral-500 space-y-0.5">
                          <div>High-Pass Filter: 80Hz</div>
                          <div>De-Esser: Active (-4.5dB @ 6kHz)</div>
                          <div>Compression: 3:1 Ratio</div>
                        </div>
                        <button
                          type="button"
                          onClick={handlePlaySpeech}
                          className="mt-auto px-3 py-1.5 text-xs font-medium bg-neutral-900 text-white hover:bg-neutral-800 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>تشغيل التعليق</span>
                        </button>
                      </div>

                      {/* Channel 2: SFX & Foley */}
                      <div className="bg-white p-3.5 rounded-xl border border-neutral-200 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-900 flex items-center gap-1">
                            <Headphones className="w-3.5 h-3.5 text-blue-600" />
                            <span>2. المؤثرات الصوتية</span>
                          </span>
                          <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-semibold">
                            SFX
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-600 leading-relaxed">
                          مؤثرات مطابقة للبيئة المصورة في الصورة المرفقة.
                        </div>
                        <div className="flex flex-col gap-1.5 my-auto">
                          <button
                            type="button"
                            onClick={() => playSyntheticSfx("whoosh")}
                            className="px-2.5 py-1 text-[11px] font-medium bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-md flex items-center justify-between cursor-pointer"
                          >
                            <span>Whoosh انتقالي</span>
                            <Play className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => playSyntheticSfx("chime")}
                            className="px-2.5 py-1 text-[11px] font-medium bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-md flex items-center justify-between cursor-pointer"
                          >
                            <span>نقرة نيون / UI</span>
                            <Play className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => playSyntheticSfx("bassdrop")}
                            className="px-2.5 py-1 text-[11px] font-medium bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-md flex items-center justify-between cursor-pointer"
                          >
                            <span>ضربة باس سنمائية</span>
                            <Play className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      {/* Channel 3: BGM & Sidechain Ducking */}
                      <div className="bg-white p-3.5 rounded-xl border border-neutral-200 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-900 flex items-center gap-1">
                            <Volume2 className="w-3.5 h-3.5 text-violet-600" />
                            <span>3. الموسيقى التصويرية</span>
                          </span>
                          <span className="text-[10px] font-mono text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded font-semibold">
                            BGM Ducking
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-600 leading-relaxed">
                          <strong>الطابع:</strong>{" "}
                          {plan.audioEngineering?.musicStyle || "Cinematic"}
                        </div>
                        <div className="p-2 bg-neutral-50 rounded text-[10px] font-mono text-neutral-700 space-y-1">
                          <div className="flex items-center justify-between">
                            <span>Ducking Attenuation:</span>
                            <span className="font-bold text-emerald-700">
                              {plan.audioEngineering?.duckingDb || "-18dB"}
                            </span>
                          </div>
                          <div className="w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full transition-all duration-300"
                              style={{
                                width: isPlayingSpeech ? "35%" : "85%",
                              }}
                            />
                          </div>
                          <div className="text-[9px] text-neutral-400">
                            {isPlayingSpeech
                              ? "مفعل: انخفاض الموسيقى أثناء كلام المعلق"
                              : "مستوى الموسيقى الطبيعي"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={toggleAmbientTone}
                          className={`mt-auto px-3 py-1.5 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            ambientAudioOn
                              ? "bg-violet-900 text-white"
                              : "bg-neutral-100 text-neutral-800 hover:bg-neutral-200"
                          }`}
                        >
                          {ambientAudioOn ? "إيقاف النغمة" : "تجربة النغمة والخفض"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 4: Storyboard Timeline */}
              {activeResultTab === "storyboard" && (
                <div className="p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-neutral-900">
                        جدول التقطيع الزمني والمونتاج (Storyboard Shots)
                      </h4>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        تسلسل زمني دقيق يحدد حركة الكاميرا، الموشن غرافيك،
                        ومسارات الصوت لكل مشهد.
                      </p>
                    </div>
                  </div>

                  {plan.storyboardShots && plan.storyboardShots.length > 0 ? (
                    <div className="border border-neutral-200 rounded-xl overflow-hidden">
                      <div className="grid grid-cols-12 bg-neutral-100 px-3 py-2 text-[11px] font-bold text-neutral-700">
                        <div className="col-span-2">التوقيت</div>
                        <div className="col-span-4">المشهد وحركة الكاميرا</div>
                        <div className="col-span-3">النصوص والانفوجرافيك</div>
                        <div className="col-span-3">مسار الصوت والـ SFX</div>
                      </div>
                      <div className="divide-y divide-neutral-200 bg-white">
                        {plan.storyboardShots.map((shot, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-12 px-3 py-3 text-xs items-center gap-2 hover:bg-neutral-50"
                          >
                            <div className="col-span-2 font-mono font-semibold text-neutral-900 tabular-nums">
                              {shot.timecode}
                            </div>
                            <div className="col-span-4 text-neutral-700 leading-relaxed">
                              {shot.visualAction}
                            </div>
                            <div className="col-span-3 text-neutral-800 text-[11px] bg-emerald-50/60 p-1.5 rounded border border-emerald-100">
                              {shot.motionGraphics}
                            </div>
                            <div className="col-span-3 text-blue-800 font-mono text-[11px] bg-blue-50/50 p-1.5 rounded border border-blue-100">
                              {shot.audioCue}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500 p-4 bg-neutral-50 rounded-lg">
                      لم يتم توليد لقطات تفصيلية، يمكنك مراجعة السكربت الصوتي في
                      التبويب السابق.
                    </p>
                  )}
                </div>
              )}

              {/* Tab 5: Auto-Assembly Script */}
              {activeResultTab === "assembly" && (
                <div className="p-5 flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                        <Terminal className="w-4 h-4 text-emerald-600" />
                        <span>
                          أمر التركيب التلقائي (FFmpeg / MoviePy Auto-Assembly)
                        </span>
                      </div>
                      {plan.autoAssemblyScript && (
                        <button
                          type="button"
                          onClick={handleCopyAssembly}
                          className="px-2.5 py-1 text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-md flex items-center gap-1 cursor-pointer"
                        >
                          {copiedAssembly ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>نسخ الأمر</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <pre
                      dir="ltr"
                      className="text-xs font-mono text-neutral-100 bg-neutral-950 p-3.5 rounded-xl overflow-x-auto whitespace-pre-wrap leading-relaxed"
                    >
                      {plan.autoAssemblyScript ||
                        "# Auto-assembly command generated for low-spec hardware"}
                    </pre>
                  </div>
                </div>
              )}

              {/* Tab 6: Target Switcher & SKILL.md */}
              {activeResultTab === "skill" && (
                <div className="p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-900">
                      الصيغة المناسبة للنموذج الذي تستخدمه:
                    </span>
                    <div className="flex flex-wrap items-center gap-1 p-0.5 bg-neutral-200 rounded-lg">
                      {MODEL_TARGETS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onSelectTarget(t.id)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            selectedTarget === t.id
                              ? "bg-white text-neutral-900 shadow-sm"
                              : "text-neutral-600 hover:text-neutral-900"
                          }`}
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-neutral-950 text-neutral-100 max-h-72 overflow-y-auto">
                    <pre
                      dir="ltr"
                      className="text-xs font-mono whitespace-pre-wrap break-words"
                    >
                      {formatted.content}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-700 mb-3">
                <Film className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-neutral-900">
                بانتظار الصورة أو الفكرة
              </h3>
              <p className="text-xs text-neutral-500 max-w-sm mt-1 leading-relaxed">
                ارفع صورة المشهد أو اختر صورة نموذجية بالأعلى ليقوم الذكاء
                الاصطناعي ببناء سكربت سينمائي مطابق، مع تشغيل الصوت مباشرة (TTS)
                وهندسة المؤثرات الصوتية وميكسر القنوات.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
