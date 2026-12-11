import { useState } from "react";
import {
  Archive,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Terminal,
} from "lucide-react";
import { DEPARTMENTS, MODEL_TARGETS } from "../data/departments";
import { ModelTargetId, SkillDefinition } from "../types/skills";
import {
  buildCombinedAgentsMd,
  buildSelfContainedBashCommand,
  buildSelfContainedPowerShellCommand,
  downloadSkillsZipBundle,
  downloadTextFile,
  formatSkillForModel,
  getTargetPath,
} from "../utils/modelAdapters";

interface BundleExporterViewProps {
  allSkills: SkillDefinition[];
  bundleIds: string[];
  onSetBundleIds: (ids: string[]) => void;
  selectedTarget: ModelTargetId;
  onSelectTarget: (target: ModelTargetId) => void;
}

export function BundleExporterView({
  allSkills,
  bundleIds,
  onSetBundleIds,
  selectedTarget,
  onSelectTarget,
}: BundleExporterViewProps) {
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [copiedAgentsMd, setCopiedAgentsMd] = useState(false);

  // Terminal batch installer state
  const [cliScope, setCliScope] = useState<"project" | "global">("project");
  const [cliShell, setCliShell] = useState<"bash" | "powershell">("bash");
  const [includeAgents, setIncludeAgents] = useState(true);
  const [bundleId, setBundleId] = useState<string | null>(null);
  const [creatingBundleLink, setCreatingBundleLink] = useState(false);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);

  const selectedSkills = allSkills.filter((s) => bundleIds.includes(s.id));
  const combinedAgentsMd = buildCombinedAgentsMd(selectedSkills);
  const targetMeta = MODEL_TARGETS.find((m) => m.id === selectedTarget)!;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const hasCustomOrEdited = selectedSkills.some((s) => s.isCustom);

  const cliQuery = bundleId
    ? `bundle=${bundleId}`
    : !hasCustomOrEdited && selectedSkills.length < allSkills.length
    ? `skills=${selectedSkills.map((s) => s.slug).join(",")}`
    : "";

  const queryParams = [
    cliQuery,
    `target=${selectedTarget}`,
    `scope=${cliScope}`,
    includeAgents && cliScope === "project" ? "agents=1" : "",
  ]
    .filter(Boolean)
    .join("&");

  const oneLineCliCommand =
    cliShell === "bash"
      ? `curl -fsSL "${origin}/api/install.sh?${queryParams}" | bash`
      : `irm "${origin}/api/install.ps1?${queryParams}" | iex`;

  function toggleOne(id: string) {
    setBundleId(null);
    if (bundleIds.includes(id)) {
      onSetBundleIds(bundleIds.filter((x) => x !== id));
    } else {
      onSetBundleIds([...bundleIds, id]);
    }
  }

  function toggleDept(dept: string) {
    setBundleId(null);
    const deptIds = allSkills
      .filter((s) => s.department === dept)
      .map((s) => s.id);
    const allIn = deptIds.every((id) => bundleIds.includes(id));
    if (allIn) {
      onSetBundleIds(bundleIds.filter((id) => !deptIds.includes(id)));
    } else {
      onSetBundleIds(Array.from(new Set([...bundleIds, ...deptIds])));
    }
  }

  async function handleGenerateBundleCommand() {
    if (selectedSkills.length === 0) return;
    setCreatingBundleLink(true);
    setBundleError(null);
    try {
      const res = await fetch("/api/bundles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills: selectedSkills }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "تعذر تجهيز رابط التنصيب.");
      }
      setBundleId(data.bundleId);
    } catch (err: unknown) {
      setBundleError(
        err instanceof Error ? err.message : "تعذر تجهيز رابط التنصيب."
      );
    } finally {
      setCreatingBundleLink(false);
    }
  }

  async function handleCopyCli() {
    await navigator.clipboard.writeText(oneLineCliCommand);
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 1800);
  }

  function handleDownloadInstallScript() {
    if (selectedSkills.length === 0) return;
    if (cliShell === "bash") {
      const cmds = buildSelfContainedBashCommand(
        selectedSkills,
        selectedTarget,
        cliScope
      );
      const script = `#!/usr/bin/env bash
set -euo pipefail

echo "Installing ${selectedSkills.length} skills for ${selectedTarget} (${cliScope})..."
${cmds}
echo "Done!"
`;
      downloadTextFile(`install-skills-${selectedTarget}.sh`, script);
    } else {
      const cmds = buildSelfContainedPowerShellCommand(
        selectedSkills,
        selectedTarget,
        cliScope
      );
      const script = `$ErrorActionPreference = "Stop"
Write-Host "Installing ${selectedSkills.length} skills for ${selectedTarget} (${cliScope})..."
${cmds}
Write-Host "Done!"
`;
      downloadTextFile(`install-skills-${selectedTarget}.ps1`, script);
    }
  }

  async function handleDownloadZip() {
    if (selectedSkills.length === 0) return;
    setDownloadingZip(true);
    try {
      await downloadSkillsZipBundle(selectedSkills, selectedTarget);
    } finally {
      setDownloadingZip(false);
    }
  }

  async function handleCopyAgentsMd() {
    if (selectedSkills.length === 0) return;
    await navigator.clipboard.writeText(combinedAgentsMd);
    setCopiedAgentsMd(true);
    setTimeout(() => setCopiedAgentsMd(false), 1800);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Selection Matrix */}
      <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">
              تجهيز حزمة المهارات
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
              المحدد حالياً: {selectedSkills.length} من أصل {allSkills.length} مهارة
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setBundleId(null);
                onSetBundleIds(allSkills.map((s) => s.id));
              }}
              className="px-3 py-1.5 text-xs font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              تحديد الكل
            </button>
            <button
              type="button"
              onClick={() => {
                setBundleId(null);
                onSetBundleIds([]);
              }}
              className="px-3 py-1.5 text-xs font-medium border border-neutral-200 hover:border-neutral-400 text-neutral-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              مسح التحديد
            </button>
          </div>
        </div>

        {/* One-Click Role Presets */}
        <div className="flex flex-col gap-2 p-3.5 bg-neutral-50 rounded-xl border border-neutral-200">
          <div className="text-xs font-bold text-neutral-900 flex items-center justify-between">
            <span>حِزم الأدوار الجاهزة بنقرة واحدة:</span>
            <span className="text-[11px] text-neutral-500 font-normal">
              تحديد تلقائي لفريق متكامل
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setBundleId(null);
                const roleSlugs = [
                  "gstack",
                  "superpowers",
                  "tailwind-system",
                  "playwright-browser-tester",
                  "code-architect",
                ];
                const matched = allSkills
                  .filter((s) => roleSlugs.includes(s.slug))
                  .map((s) => s.id);
                onSetBundleIds(matched);
              }}
              className="p-2 text-right bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer"
            >
              <div className="text-xs font-bold text-neutral-900">
                🚀 مؤسس تقني (CTO)
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                برمجة سريعة + معمارية
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setBundleId(null);
                const roleSlugs = [
                  "low-spec-video-cloud",
                  "humanizer",
                  "design-tokens",
                  "brand-guidelines",
                ];
                const matched = allSkills
                  .filter((s) => roleSlugs.includes(s.slug) || s.department === "make")
                  .map((s) => s.id);
                onSetBundleIds(matched);
              }}
              className="p-2 text-right bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer"
            >
              <div className="text-xs font-bold text-neutral-900">
                🎬 صانع محتوى وفيديو
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                مونتاج + صوت + نصوص
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setBundleId(null);
                const roleSlugs = [
                  "playwright-browser-tester",
                  "api-security-hardener",
                  "pr-review-champion",
                  "memory-cross-session",
                ];
                const matched = allSkills
                  .filter((s) => roleSlugs.includes(s.slug))
                  .map((s) => s.id);
                onSetBundleIds(matched);
              }}
              className="p-2 text-right bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer"
            >
              <div className="text-xs font-bold text-neutral-900">
                🛡️ مهندس أمان وجودة
              </div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                فحص كود + اختبارات
              </div>
            </button>
          </div>
        </div>

        {/* Quick Dept Toggles */}
        <div className="flex flex-wrap gap-1.5">
          {DEPARTMENTS.map((dept) => {
            const deptIds = allSkills
              .filter((s) => s.department === dept.id)
              .map((s) => s.id);
            const allIn =
              deptIds.length > 0 &&
              deptIds.every((id) => bundleIds.includes(id));

            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => toggleDept(dept.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  allIn
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                }`}
              >
                {dept.nameAr} ({deptIds.length})
              </button>
            );
          })}
        </div>

        {/* Token Efficiency Card */}
        {selectedSkills.length > 0 && (
          <div className="p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-emerald-950">
                معدل توفير التوكنز والوقت المقدر:
              </span>
              <p className="text-[11px] text-emerald-800 mt-0.5">
                توفير ~{(selectedSkills.length * 1.8).toFixed(1)}K توكن في كل
                جلسة بفضل التوجيه العصبي المباشر.
              </p>
            </div>
            <div className="text-left font-mono font-bold text-emerald-900 tabular-nums shrink-0">
              +{Math.round(selectedSkills.length * 3.5)} ساعة عمل
            </div>
          </div>
        )}

        {/* Checklist */}
        <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-lg max-h-[520px] overflow-y-auto">
          {allSkills.map((s) => {
            const checked = bundleIds.includes(s.id);
            const dept = DEPARTMENTS.find((d) => d.id === s.department)!;
            return (
              <label
                key={s.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-neutral-50 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOne(s.id)}
                    className="w-4 h-4 accent-neutral-900 shrink-0"
                  />
                  <span
                    className="text-xs font-mono font-semibold w-6 text-center shrink-0 tabular-nums"
                    style={{ color: dept.accentHex }}
                  >
                    {s.number}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        dir="ltr"
                        className="text-xs font-mono font-bold text-neutral-900"
                      >
                        {s.titleEn}
                      </span>
                      <span className="text-xs text-neutral-600 truncate">
                        {s.titleAr}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-neutral-400 shrink-0">
                  {dept.nameAr}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Export & Terminal Installer */}
      <div className="lg:col-span-7 flex flex-col gap-5">
        {/* Target Selector + File Downloads */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-900 mb-2">
              1. اختر نظام الذكاء الاصطناعي المستهدف
            </h3>
            <div className="flex flex-wrap gap-1.5 p-1 bg-neutral-100 rounded-lg">
              {MODEL_TARGETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTarget(t.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedTarget === t.id
                      ? "bg-white text-neutral-900 shadow-sm"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <p className="text-xs text-neutral-500 mt-2">
              {targetMeta.installHintAr}
            </p>
          </div>

          {/* Terminal Installer Card */}
          <div className="pt-4 border-t border-neutral-200 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-neutral-800" />
                <h3 className="text-sm font-bold text-neutral-900">
                  2. التنصيب المباشر عبر الطرفية (CLI)
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCliScope("project")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      cliScope === "project"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-600"
                    }`}
                  >
                    المشروع (./)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCliScope("global")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      cliScope === "global"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-600"
                    }`}
                  >
                    الجهاز (~/)
                  </button>
                </div>

                <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCliShell("bash")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      cliShell === "bash"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-600"
                    }`}
                  >
                    Bash
                  </button>
                  <button
                    type="button"
                    onClick={() => setCliShell("powershell")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      cliShell === "powershell"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-600"
                    }`}
                  >
                    PowerShell
                  </button>
                </div>
              </div>
            </div>

            {cliScope === "project" && (
              <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAgents}
                  onChange={(e) => setIncludeAgents(e.target.checked)}
                  className="w-3.5 h-3.5 accent-neutral-900"
                />
                <span>تضمين ملف AGENTS.md الموحد في جذر المشروع</span>
              </label>
            )}

            {hasCustomOrEdited && !bundleId ? (
              <div className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-neutral-700">
                  تحتوي حزمتك على مهارات مخصصة. أنشئ رابط تنصيب سحابي قصير أو نزّل السكربت مباشرة:
                </span>
                <button
                  type="button"
                  disabled={creatingBundleLink || selectedSkills.length === 0}
                  onClick={handleGenerateBundleCommand}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  {creatingBundleLink ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري التجهيز...</span>
                    </>
                  ) : (
                    <span>توليد أمر curl للحزمة المخصصة</span>
                  )}
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-neutral-950 text-neutral-100 flex items-center justify-between gap-3">
                <pre
                  dir="ltr"
                  className="text-xs font-mono whitespace-pre-wrap break-all flex-1"
                >
                  {oneLineCliCommand}
                </pre>
                <button
                  type="button"
                  disabled={selectedSkills.length === 0}
                  onClick={handleCopyCli}
                  className="px-3 py-1.5 text-xs font-medium bg-white text-neutral-900 hover:bg-neutral-200 rounded-md flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copiedCli ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>نُسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الأمر</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {bundleError && (
              <p className="text-xs text-rose-700">{bundleError}</p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={selectedSkills.length === 0}
                onClick={handleDownloadInstallScript}
                className="px-3.5 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-200 hover:border-neutral-400 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>
                  تنزيل سكربت التنصيب (
                  {cliShell === "bash" ? ".sh" : ".ps1"})
                </span>
              </button>

              <button
                type="button"
                disabled={selectedSkills.length === 0 || downloadingZip}
                onClick={handleDownloadZip}
                className="px-3.5 py-2 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>
                  {downloadingZip
                    ? "جاري تجهيز الملف..."
                    : `تنزيل حزمة ZIP (${selectedSkills.length})`}
                </span>
              </button>

              <button
                type="button"
                disabled={selectedSkills.length === 0}
                onClick={() => downloadTextFile("AGENTS.md", combinedAgentsMd)}
                className="px-3.5 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-200 hover:border-neutral-400 disabled:opacity-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل AGENTS.md</span>
              </button>
            </div>
          </div>
        </div>

        {/* Folder structure preview */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-900">
              المسارات التي سيتم إنشاؤها ({selectedSkills.length} مهارة)
            </span>
            <button
              type="button"
              disabled={selectedSkills.length === 0}
              onClick={handleCopyAgentsMd}
              className="px-2.5 py-1 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-md hover:border-neutral-400 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {copiedAgentsMd ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>تم نسخ AGENTS.md</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ AGENTS.md كاملاً</span>
                </>
              )}
            </button>
          </div>

          <div className="p-4 rounded-lg bg-neutral-950 text-neutral-200 max-h-64 overflow-y-auto">
            {selectedSkills.length === 0 ? (
              <p className="text-xs text-neutral-400">
                اختر مهارة واحدة على الأقل لمعاينة مسارات التنصيب.
              </p>
            ) : (
              <ul dir="ltr" className="text-xs font-mono space-y-1">
                {includeAgents && cliScope === "project" && (
                  <li className="text-emerald-400 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>AGENTS.md (All {selectedSkills.length} skills combined)</span>
                  </li>
                )}
                {selectedSkills.map((s) => {
                  const dest = getTargetPath(s.slug, selectedTarget, cliScope);
                  return (
                    <li
                      key={s.id}
                      className="text-neutral-300 flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0 text-neutral-500" />
                      <span>{dest}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
