import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Terminal,
  Trash2,
} from "lucide-react";
import { DEPARTMENTS, MODEL_TARGETS } from "../data/departments";
import { ModelTargetId, SkillDefinition } from "../types/skills";
import {
  buildSelfContainedBashCommand,
  buildSelfContainedPowerShellCommand,
  downloadTextFile,
  formatSkillForModel,
  getTargetPath,
} from "../utils/modelAdapters";

interface SkillInspectorPaneProps {
  skill: SkillDefinition;
  selectedTarget: ModelTargetId;
  onSelectTarget: (target: ModelTargetId) => void;
  isSelectedInBundle: boolean;
  onToggleBundle: (skillId: string) => void;
  onUpdateSkill: (updated: SkillDefinition) => void;
  onResetSkill?: (skillId: string) => void;
  onDeleteCustomSkill?: (skillId: string) => void;
  isEditedBuiltin?: boolean;
}

export function SkillInspectorPane({
  skill,
  selectedTarget,
  onSelectTarget,
  isSelectedInBundle,
  onToggleBundle,
  onUpdateSkill,
  onResetSkill,
  onDeleteCustomSkill,
  isEditedBuiltin,
}: SkillInspectorPaneProps) {
  const [mode, setMode] = useState<"preview" | "edit" | "cli">("preview");
  const [copied, setCopied] = useState(false);
  const [copiedCliQuick, setCopiedCliQuick] = useState(false);
  const [copiedCliOffline, setCopiedCliOffline] = useState(false);
  const [cliScope, setCliScope] = useState<"project" | "global">("project");
  const [cliShell, setCliShell] = useState<"bash" | "powershell">("bash");

  const [draftDescription, setDraftDescription] = useState(skill.descriptionYaml);
  const [draftBody, setDraftBody] = useState(skill.markdownBody);
  const [draftTitleAr, setDraftTitleAr] = useState(skill.titleAr);
  const [savedNotice, setSavedNotice] = useState(false);

  const [lastSkillId, setLastSkillId] = useState(skill.id);
  if (skill.id !== lastSkillId) {
    setLastSkillId(skill.id);
    setDraftDescription(skill.descriptionYaml);
    setDraftBody(skill.markdownBody);
    setDraftTitleAr(skill.titleAr);
    setMode("preview");
    setSavedNotice(false);
  }

  const dept = DEPARTMENTS.find((d) => d.id === skill.department)!;
  const targetMeta = MODEL_TARGETS.find((m) => m.id === selectedTarget)!;
  const activeSkill =
    mode === "edit"
      ? {
          ...skill,
          titleAr: draftTitleAr,
          descriptionYaml: draftDescription,
          markdownBody: draftBody,
        }
      : skill;

  const formatted = formatSkillForModel(activeSkill, selectedTarget);
  const targetInstallPath = getTargetPath(skill.slug, selectedTarget, cliScope);
  const lineCount = formatted.content.split("\n").length;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const canUseDirectCurl = !skill.isCustom && !isEditedBuiltin;

  const quickCliCommand =
    cliShell === "bash"
      ? `curl -fsSL "${origin}/api/install.sh?skills=${skill.slug}&target=${selectedTarget}&scope=${cliScope}" | bash`
      : `irm "${origin}/api/install.ps1?skills=${skill.slug}&target=${selectedTarget}&scope=${cliScope}" | iex`;

  const offlineCliCommand =
    cliShell === "bash"
      ? buildSelfContainedBashCommand([activeSkill], selectedTarget, cliScope)
      : buildSelfContainedPowerShellCommand([activeSkill], selectedTarget, cliScope);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatted.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleCopyText(text: string, which: "quick" | "offline") {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "quick") {
        setCopiedCliQuick(true);
        setTimeout(() => setCopiedCliQuick(false), 1800);
      } else {
        setCopiedCliOffline(true);
        setTimeout(() => setCopiedCliOffline(false), 1800);
      }
    } catch {
      // ignore clipboard errors
    }
  }

  function handleSaveEdits() {
    onUpdateSkill({
      ...skill,
      titleAr: draftTitleAr.trim() || skill.titleAr,
      descriptionYaml: draftDescription.trim() || skill.descriptionYaml,
      markdownBody: draftBody,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setMode("preview");
    setTimeout(() => setSavedNotice(false), 2000);
  }

  return (
    <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-neutral-200 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <span
                className="font-mono font-semibold tabular-nums"
                style={{ color: dept.accentHex }}
              >
                {skill.number}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {dept.nameAr} ({dept.nameEn})
              </span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-mono">
                {skill.sourceLabel}
              </span>
              {skill.isCustom && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-neutral-700 font-medium">مهارة مخصصة</span>
                </>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
              <h2
                dir="ltr"
                className="text-xl font-bold text-neutral-900 font-mono tracking-tight"
              >
                {skill.titleEn}
              </h2>
              <span className="text-base font-semibold text-neutral-700">
                {skill.titleAr}
              </span>
            </div>

            <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
              {skill.taglineAr}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBundle(skill.id)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isSelectedInBundle
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
              }`}
            >
              {isSelectedInBundle ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>في حزمة التصدير</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>أضف للحزمة</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Cross-model target switcher */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-700">
              صيغة التوافق مع النموذج:
            </span>
            <span dir="ltr" className="text-xs font-mono text-neutral-500 truncate">
              {formatted.path}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100 rounded-lg">
            {MODEL_TARGETS.map((t) => {
              const active = selectedTarget === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTarget(t.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-white text-neutral-900 shadow-sm"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  {t.name}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-neutral-500">{targetMeta.installHintAr}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="px-5 py-3 bg-neutral-50/70 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-white border border-neutral-200 p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "preview"
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>معاينة الملف</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("cli")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "cli"
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>تنصيب من الطرفية</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "edit"
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>تعديل</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-700">
              تم حفظ التعديلات محلياً
            </span>
          )}

          {isEditedBuiltin && onResetSkill && (
            <button
              type="button"
              onClick={() => onResetSkill(skill.id)}
              className="px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900 border border-neutral-200 bg-white rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الأصل</span>
            </button>
          )}

          {skill.isCustom && onDeleteCustomSkill && (
            <button
              type="button"
              onClick={() => onDeleteCustomSkill(skill.id)}
              className="px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 border border-rose-200 bg-white rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 text-xs font-medium text-neutral-800 bg-white border border-neutral-200 hover:border-neutral-400 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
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
            onClick={() => downloadTextFile(formatted.filename, formatted.content)}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تنزيل {formatted.filename}</span>
          </button>
        </div>
      </div>

      {/* Body */}
      {mode === "preview" && (
        <div className="p-5 bg-neutral-950 text-neutral-100 overflow-x-auto">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-800 text-xs font-mono text-neutral-400">
            <span dir="ltr">{formatted.path}</span>
            <span className="tabular-nums">{lineCount} lines</span>
          </div>
          <pre
            dir="ltr"
            className="text-xs sm:text-[13px] leading-relaxed font-mono whitespace-pre-wrap break-words text-neutral-100"
          >
            {formatted.content}
          </pre>
        </div>
      )}

      {mode === "cli" && (
        <div className="p-5 flex flex-col gap-5 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-neutral-700">نطاق التنصيب:</span>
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
                  المشروع الحالي (./)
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
                  الجهاز بالكامل (~/)
                </button>
              </div>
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
                macOS / Linux (Bash)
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
                Windows (PowerShell)
              </button>
            </div>
          </div>

          <div className="text-xs text-neutral-600 flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-lg px-3.5 py-2.5">
            <span>المسار النهائي بعد التنصيب:</span>
            <code dir="ltr" className="font-mono font-semibold text-neutral-900">
              {targetInstallPath}
            </code>
          </div>

          {canUseDirectCurl && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-900">
                  1. التنصيب السريع بأمر واحد (عبر الشبكة)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyText(quickCliCommand, "quick")}
                  className="px-2.5 py-1 text-xs font-medium border border-neutral-200 rounded-md hover:border-neutral-400 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCliQuick ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الأمر</span>
                    </>
                  )}
                </button>
              </div>
              <div className="p-3.5 rounded-lg bg-neutral-950 text-neutral-100 overflow-x-auto">
                <pre dir="ltr" className="text-xs font-mono whitespace-pre-wrap break-all">
                  {quickCliCommand}
                </pre>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-neutral-900">
                {canUseDirectCurl
                  ? "2. أمر التنصيب المباشر بدون إنترنت (مضمون للملفات المخصصة والمحلية)"
                  : "أمر التنصيب المباشر في الطرفية (متكامل)"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      cliShell === "bash"
                        ? `install-${skill.slug}.sh`
                        : `install-${skill.slug}.ps1`,
                      cliShell === "bash"
                        ? `#!/usr/bin/env bash\nset -euo pipefail\n${offlineCliCommand}\n`
                        : offlineCliCommand
                    )
                  }
                  className="px-2.5 py-1 text-xs font-medium border border-neutral-200 rounded-md hover:border-neutral-400 flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل سكربت</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(offlineCliCommand, "offline")}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-neutral-900 rounded-md hover:bg-neutral-800 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCliOffline ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الأمر</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-neutral-950 text-neutral-100 max-h-64 overflow-y-auto">
              <pre dir="ltr" className="text-xs font-mono whitespace-pre-wrap break-words">
                {offlineCliCommand}
              </pre>
            </div>
          </div>
        </div>
      )}

      {mode === "edit" && (
        <div className="p-5 flex flex-col gap-4 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-neutral-700">
                العنوان بالعربية
              </span>
              <input
                type="text"
                value={draftTitleAr}
                onChange={(e) => setDraftTitleAr(e.target.value)}
                className="px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-neutral-700">
                وصف التفعيل في YAML (Trigger Description)
              </span>
              <input
                type="text"
                dir="ltr"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                className="px-3 py-2 text-xs font-mono border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-neutral-700">
              محتوى تعليمات المهارة (Markdown Body)
            </span>
            <textarea
              dir="ltr"
              rows={16}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              className="p-3.5 text-xs sm:text-[13px] font-mono leading-relaxed border border-neutral-200 rounded-lg bg-neutral-50 focus:bg-white focus:outline-none focus:border-neutral-900"
            />
          </label>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode("preview")}
              className="px-4 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleSaveEdits}
              className="px-4 py-2 text-xs font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>حفظ التعديلات</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
