import JSZip from "jszip";
import { MODEL_TARGETS } from "../data/departments";
import { ModelTargetId, SkillDefinition } from "../types/skills";
import { buildCombinedAgentsMd, formatSkillForModel } from "./skillFormatter";

export {
  buildCombinedAgentsMd,
  buildSelfContainedBashCommand,
  buildSelfContainedPowerShellCommand,
  formatSkillForModel,
  getTargetPath,
  parseRawSkillMarkdown,
} from "./skillFormatter";

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadSkillsZipBundle(
  skills: SkillDefinition[],
  target: ModelTargetId
): Promise<void> {
  const zip = new JSZip();
  const targetMeta = MODEL_TARGETS.find((m) => m.id === target);

  for (const skill of skills) {
    const formatted = formatSkillForModel(skill, target);
    zip.file(formatted.path, formatted.content);
  }

  zip.file("AGENTS.md", buildCombinedAgentsMd(skills));
  zip.file(
    "README.md",
    `# Universal AI Skills Bundle (${targetMeta?.name ?? target})

Included skills: ${skills.length}

## How to install
${targetMeta?.installHintAr ?? ""}

### Quick Directory Map
${skills
  .map((s) => {
    const f = formatSkillForModel(s, target);
    return `- \`${f.path}\` — ${s.titleEn} (${s.titleAr})`;
  })
  .join("\n")}

You can also place \`AGENTS.md\` in your project root for instant cross-model compatibility (Codex, Gemini, Claude, Cursor, Windsurf).
`
  );

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `skills-bundle-${target}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
