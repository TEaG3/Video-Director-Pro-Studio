import "dotenv/config";
import crypto from "crypto";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import { CURATED_SKILLS } from "./src/data/skillsLibrary.ts";
import type { ModelTargetId, SkillDefinition } from "./src/types/skills.ts";
import {
  buildCombinedAgentsMd,
  buildSelfContainedBashCommand,
  buildSelfContainedPowerShellCommand,
  formatSkillForModel,
} from "./src/utils/skillFormatter.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: "15mb" }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function callGeminiSafe(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    config: {
      systemInstruction?: string;
      thinkingConfig?: { thinkingLevel: ThinkingLevel };
      responseMimeType?: string;
      responseSchema?: unknown;
    };
  }
) {
  try {
    const cleanConfig = { ...params.config };
    delete cleanConfig.thinkingConfig;
    return await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: params.contents as any,
      config: cleanConfig,
    });
  } catch (err: unknown) {
    console.warn("[Gemini Fallback] Retrying with gemini-4-hydrogen...", err);
    return await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: params.contents as any,
      config: params.config,
    });
  }
}

app.post("/api/skills/generate", async (req, res) => {
  try {
    const {
      idea,
      department = "build",
      language = "bilingual",
      targetModels = ["claude", "gemini", "codex", "cursor", "windsurf"],
    } = req.body ?? {};

    if (!idea || typeof idea !== "string" || !idea.trim()) {
      res.status(400).json({ error: "يرجى كتابة وصف للمهارة المطلوبة." });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are a senior AI agent systems architect who writes universal, model-agnostic SKILL.md specifications following the open Agentskills.io standard.
Your job is to create a production-grade SKILL.md that works cleanly across ALL AI coding & productivity models (Claude Code, Gemini / Antigravity, OpenAI Codex / ChatGPT, Cursor, Windsurf, GitHub Copilot, and Cline).
Rules:
1. Never hardcode a single vendor's name inside the workflow steps unless mapping cross-model compatibility. Keep instructions universal (refer to "the agent", "the model", or "the workspace").
2. Structure the markdown body clearly with:
   - Role & Objective
   - When to Activate (Triggers)
   - Mandatory Execution Protocol (step-by-step numbered workflow)
   - Guardrails & Anti-Patterns (what NOT to do)
   - Output Format & Pre-Flight Verification Checklist
3. Language preference:
   - If language is "ar": write instructions in clear, crisp Arabic with technical terms in English where natural.
   - If language is "en": write in crisp technical English.
   - If language is "bilingual": write YAML metadata and headings cleanly in English/Arabic so any LLM and Arabic-speaking user both understand effortlessly.
4. Keep slug name lowercase hyphenated (e.g. "api-security-auditor").`;

    const prompt = `Build a complete universal SKILL.md specification for this request:
User Idea: ${idea.trim()}
Department: ${department}
Language Mode: ${language}
Target Models: ${Array.isArray(targetModels) ? targetModels.join(", ") : "all models"}

Return a structured JSON object matching the schema.`;

    const response = await callGeminiSafe(ai, {
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            slug: {
              type: Type.STRING,
              description: "Lowercase hyphenated skill identifier, e.g. code-review-lead",
            },
            titleEn: {
              type: Type.STRING,
              description: "Concise English skill title",
            },
            titleAr: {
              type: Type.STRING,
              description: "Concise Arabic skill title",
            },
            summaryAr: {
              type: Type.STRING,
              description: "One-sentence Arabic description of what this skill achieves",
            },
            descriptionYaml: {
              type: Type.STRING,
              description: "Precise 1-2 sentence YAML frontmatter description for AI agent trigger matching",
            },
            triggers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "3 to 5 trigger conditions when an AI model should load this skill",
            },
            markdownBody: {
              type: Type.STRING,
              description: "Complete Markdown body (excluding YAML frontmatter) with protocol steps, guardrails, and verification checklist",
            },
          },
          required: [
            "slug",
            "titleEn",
            "titleAr",
            "summaryAr",
            "descriptionYaml",
            "triggers",
            "markdownBody",
          ],
        },
      },
    });

    const rawText = (response.text ?? "{}").trim();
    const parsed = JSON.parse(rawText);
    res.json({ skill: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown server error";
    if (message === "GEMINI_API_KEY_MISSING") {
      res.status(503).json({
        error: "مفتاح Gemini API غير مفعّل في إعدادات البيئة (Settings > Secrets).",
      });
      return;
    }
    console.error("Error generating skill:", err);
    res.status(500).json({
      error: `تعذر توليد المهارة عبر النموذج: ${message}`,
    });
  }
});

app.post("/api/skills/inspect", async (req, res) => {
  try {
    const { markdown } = req.body ?? {};
    if (!markdown || typeof markdown !== "string" || !markdown.trim()) {
      res.status(400).json({ error: "يرجى لصق محتوى SKILL.md لفحصه." });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are SkillSpector, an elite security, architecture, and efficiency auditor for universal AI agent SKILL.md specifications.
Audit the provided SKILL.md against the 5 Foundational Pillars (الركائز الخمس الأمهات لبناء المهارات العصبية):
1. Zero-Token Triggering (تفعيل عصبي تلقائي): Clean YAML frontmatter with explicit trigger conditions preventing user prompt baggage.
2. Deterministic Execution Protocol (مسار تنفيذي حتمي): Numbered, non-negotiable step-by-step protocol preventing idle chatter.
3. Strict Guardrails & Anti-Patterns (حواجز الحماية ومكافحة الكسل): Explicit forbidden anti-patterns (no TODOs, no fake libraries, no heavy bloat).
4. Universal Cross-Model Standard (التوافقية الشاملة): Vendor-agnostic language working seamlessly across Claude Code, Gemini/Antigravity, Cursor (.mdc), OpenAI Codex, and Windsurf.
5. Pre-Flight Verification Checklist (قائمة التحقق الصامتة): Mandatory pre-delivery self-verification checklist.

Audit for safety:
- Malicious command risks (untrusted curl|bash, hidden data exfiltration, destructive rm -rf, secret exposure).

Provide:
- An overall score out of 100.
- An estimated token & time savings percentage (e.g. "توفير 70% إلى 80% من التوكنز").
- Detailed scores and assessment for each of the 5 pillars.
- Findings and actionable suggestions in Arabic.
- An upgraded, production-grade universal SKILL.md that completely implements all 5 pillars perfectly.`;

    const response = await callGeminiSafe(ai, {
      contents: `Audit this SKILL.md against the 5 Foundational Pillars and safety standards:\n\n${markdown.slice(0, 15000)}`,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: {
              type: Type.INTEGER,
              description: "Overall quality and efficiency score from 0 to 100",
            },
            tokenEfficiencyEstimate: {
              type: Type.STRING,
              description: "Arabic estimate of token and time savings, e.g. توفير 75% من التوكنز وساعات العمل",
            },
            safetyStatus: {
              type: Type.STRING,
              description: "One of: SAFE, CAUTION, RISK",
            },
            universalCompatibility: {
              type: Type.STRING,
              description: "Short Arabic summary of cross-model readiness",
            },
            pillarScores: {
              type: Type.ARRAY,
              description: "Scores for each of the 5 foundational pillars",
              items: {
                type: Type.OBJECT,
                properties: {
                  pillarId: { type: Type.STRING },
                  titleAr: { type: Type.STRING },
                  passed: { type: Type.BOOLEAN },
                  score: { type: Type.INTEGER },
                  assessmentAr: { type: Type.STRING },
                },
                required: ["pillarId", "titleAr", "passed", "score", "assessmentAr"],
              },
            },
            findings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  severity: { type: Type.STRING, description: "high, medium, or info" },
                  titleAr: { type: Type.STRING },
                  detailAr: { type: Type.STRING },
                },
                required: ["severity", "titleAr", "detailAr"],
              },
            },
            improvedSkillMd: {
              type: Type.STRING,
              description: "Hardened, universal-model ready SKILL.md including YAML frontmatter and all 5 pillars",
            },
          },
          required: [
            "overallScore",
            "tokenEfficiencyEstimate",
            "safetyStatus",
            "universalCompatibility",
            "pillarScores",
            "findings",
            "improvedSkillMd",
          ],
        },
      },
    });

    const rawText = (response.text ?? "{}").trim();
    const parsed = JSON.parse(rawText);
    res.json({ audit: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown server error";
    if (message === "GEMINI_API_KEY_MISSING") {
      res.status(503).json({
        error: "مفتاح Gemini API غير مفعّل في إعدادات البيئة (Settings > Secrets).",
      });
      return;
    }
    console.error("Error inspecting skill:", err);
    res.status(500).json({
      error: `تعذر فحص المهارة: ${message}`,
    });
  }
});

app.post("/api/director/analyze", async (req, res) => {
  try {
    const {
      idea = "",
      mediaBase64,
      mediaMimeType,
      mediaItems,
    } = req.body ?? {};

    const normalizedMedia: Array<{ data: string; mimeType: string }> = [];

    if (Array.isArray(mediaItems) && mediaItems.length > 0) {
      for (const item of mediaItems.slice(0, 5)) {
        if (
          item &&
          typeof item.data === "string" &&
          item.data.length > 0 &&
          typeof item.mimeType === "string" &&
          /^(image|audio|video)\//.test(item.mimeType)
        ) {
          normalizedMedia.push({ data: item.data, mimeType: item.mimeType });
        }
      }
    } else if (
      typeof mediaBase64 === "string" &&
      mediaBase64.length > 0 &&
      typeof mediaMimeType === "string" &&
      /^(image|audio|video)\//.test(mediaMimeType)
    ) {
      normalizedMedia.push({ data: mediaBase64, mimeType: mediaMimeType });
    }

    const hasMedia = normalizedMedia.length > 0;

    if (!hasMedia && (!idea || typeof idea !== "string" || !idea.trim())) {
      res.status(400).json({
        error: "يرجى كتابة فكرة الفيديو أو رفع صورة/مقطع للتحليل.",
      });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are an elite cinematic video director, colorist, motion designer, and broadcast audio mastering engineer.
Analyze the user's uploaded reference media (especially images, photos, audio, or video) and/or brief.
When images are provided (one or multiple images):
- Deeply inspect the visual environment, characters, objects, color grading, lighting (rim light, teal-orange, golden hour, neon, etc.), and narrative tension.
- If multiple images are provided, treat them as consecutive scenes or storyboard frames: trace character and tone continuity across them.
- Craft a compelling, natural Arabic voiceover script specifically narrating and connecting the scene(s) shown in the uploaded images, with [0:00] timecodes.
- Provide 2-3 matching image generator prompts (in English) so the user or an AI image model can generate sequential scenes in the exact same visual identity.
- Design tailored audio engineering (EQ, sidechain ducking dB, BGM tempo) and specific sound effects (SFX & Foley) matching the physical objects and environments depicted in the images.
- Generate a shot-by-shot storyboard timeline, a low-spec auto-assembly script (FFmpeg), and a reusable universal SKILL.md.
Keep all output professional, practical, and crisp.`;

    const textPart = {
      text: `Analyze this image/audio/video reference or brief. Generate the complete production plan, image-matched script, audio engineering, sequential image prompts, and reusable SKILL.md:\n\nUser Brief: ${
        typeof idea === "string" && idea.trim()
          ? idea.trim()
          : "Analyze the attached image/media deeply: extract its visual mood, write a matching script, design the audio engineering and sound effects, and generate matching scene prompts."
      }`,
    };

    const inlineParts = normalizedMedia.map((m) => ({
      inlineData: {
        mimeType: m.mimeType,
        data: m.data,
      },
    }));

    const contents = hasMedia
      ? {
          parts: [...inlineParts, textPart],
        }
      : textPart.text;

    const response = await callGeminiSafe(ai, {
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            slug: { type: Type.STRING },
            titleEn: { type: Type.STRING },
            titleAr: { type: Type.STRING },
            descriptionYaml: { type: Type.STRING },
            detectedStyleSummary: {
              type: Type.STRING,
              description: "Concise Arabic analysis of the visual theme, color mood, and narrative hook",
            },
            imageVisualAnalysis: {
              type: Type.OBJECT,
              properties: {
                subjectAndSetting: { type: Type.STRING },
                lightingAndPalette: { type: Type.STRING },
                narrativeTone: { type: Type.STRING },
              },
              required: ["subjectAndSetting", "lightingAndPalette", "narrativeTone"],
            },
            matchingFollowupPrompts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "2 to 3 prompts for AI image generators (Midjourney/Flux/Imagen) to create matching sequential scenes in the exact same style",
            },
            voiceoverScript: {
              type: Type.STRING,
              description: "Ready-to-read Arabic voiceover script with [0:00] timecodes and natural pauses matching the image/brief",
            },
            visualAndColorNote: { type: Type.STRING },
            motionAndInfographicNote: { type: Type.STRING },
            audioAndMusicNote: { type: Type.STRING },
            autoAssemblyScript: {
              type: Type.STRING,
              description: "Automated FFmpeg or Python MoviePy assembly command for low-spec stitching, LUT grading, and audio ducking",
            },
            colorGrading: {
              type: Type.OBJECT,
              properties: {
                mood: { type: Type.STRING },
                lutPreset: { type: Type.STRING },
                adjustment: { type: Type.STRING },
              },
              required: ["mood", "lutPreset", "adjustment"],
            },
            audioEngineering: {
              type: Type.OBJECT,
              properties: {
                voiceProfile: { type: Type.STRING },
                duckingDb: { type: Type.STRING },
                musicStyle: { type: Type.STRING },
                soundEffectsCues: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "3 specific SFX/foley sound cues matching the environment in the image/scene",
                },
              },
              required: ["voiceProfile", "duckingDb", "musicStyle", "soundEffectsCues"],
            },
            storyboardShots: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timecode: { type: Type.STRING },
                  visualAction: { type: Type.STRING },
                  motionGraphics: { type: Type.STRING },
                  audioCue: { type: Type.STRING },
                },
                required: ["timecode", "visualAction", "motionGraphics", "audioCue"],
              },
            },
            markdownBody: {
              type: Type.STRING,
              description: "Complete universal SKILL.md body (without YAML frontmatter) capturing this exact video/audio/editing workflow",
            },
          },
          required: [
            "slug",
            "titleEn",
            "titleAr",
            "descriptionYaml",
            "detectedStyleSummary",
            "imageVisualAnalysis",
            "matchingFollowupPrompts",
            "voiceoverScript",
            "visualAndColorNote",
            "motionAndInfographicNote",
            "audioAndMusicNote",
            "autoAssemblyScript",
            "colorGrading",
            "audioEngineering",
            "storyboardShots",
            "markdownBody",
          ],
        },
      },
    });

    const rawText = (response.text ?? "{}").trim();
    const parsed = JSON.parse(rawText);
    res.json({ plan: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown server error";
    if (message === "GEMINI_API_KEY_MISSING") {
      res.status(503).json({
        error: "مفتاح Gemini API غير مفعّل في إعدادات البيئة (Settings > Secrets).",
      });
      return;
    }
    console.error("Error analyzing media:", err);
    res.status(500).json({
      error: `تعذر تحليل المحتوى: ${message}`,
    });
  }
});

const VALID_TARGETS = new Set<ModelTargetId>([
  "universal",
  "gemini",
  "claude",
  "cursor",
  "codex",
  "windsurf",
]);

function parseTarget(raw: unknown): ModelTargetId {
  if (typeof raw === "string" && VALID_TARGETS.has(raw as ModelTargetId)) {
    return raw as ModelTargetId;
  }
  return "universal";
}

function parseScope(raw: unknown): "project" | "global" {
  return raw === "global" ? "global" : "project";
}

function sanitizeSlug(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
}

// Temporary in-memory store for custom/selected skill bundles so curl|bash works for custom skills too
const bundleStore = new Map<string, SkillDefinition[]>();

function saveBundle(skills: SkillDefinition[]): string {
  if (bundleStore.size >= 300) {
    const oldestKey = bundleStore.keys().next().value;
    if (oldestKey) bundleStore.delete(oldestKey);
  }
  const id = crypto.randomBytes(5).toString("hex");
  bundleStore.set(id, skills);
  return id;
}

function resolveRequestedSkills(req: express.Request): SkillDefinition[] {
  const bundleId = typeof req.query.bundle === "string" ? req.query.bundle.trim() : "";
  if (bundleId && bundleStore.has(bundleId)) {
    return bundleStore.get(bundleId)!;
  }

  const skillsParam = typeof req.query.skills === "string" ? req.query.skills.trim() : "";
  if (skillsParam) {
    const requested = skillsParam
      .split(",")
      .map((s) => sanitizeSlug(s))
      .filter(Boolean);
    const matched = CURATED_SKILLS.filter(
      (s) => requested.includes(s.slug) || requested.includes(s.id)
    );
    if (matched.length > 0) return matched;
  }

  return CURATED_SKILLS;
}

app.get("/api/skills/raw/:slug", (req, res) => {
  const slug = sanitizeSlug(req.params.slug);
  const target = parseTarget(req.query.target);
  const found = CURATED_SKILLS.find((s) => s.slug === slug || s.id === slug);
  if (!found) {
    res.status(404).type("text/plain").send("Skill not found");
    return;
  }
  const formatted = formatSkillForModel(found, target);
  res.type("text/markdown; charset=utf-8").send(formatted.content);
});

app.post("/api/bundles", (req, res) => {
  const { skills } = req.body ?? {};
  if (!Array.isArray(skills) || skills.length === 0) {
    res.status(400).json({ error: "يرجى تحديد مهارة واحدة على الأقل." });
    return;
  }
  if (skills.length > 50) {
    res.status(400).json({ error: "الحد الأقصى للحزمة 50 مهارة." });
    return;
  }

  const sanitized: SkillDefinition[] = skills
    .filter((item): item is SkillDefinition => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: typeof item.id === "string" ? item.id.slice(0, 64) : `skill-${idx}`,
      number: typeof item.number === "string" ? item.number.slice(0, 8) : String(idx + 1).padStart(2, "0"),
      slug: sanitizeSlug(item.slug) || `custom-skill-${idx + 1}`,
      department: ["build", "design", "research", "make", "run"].includes(item.department)
        ? item.department
        : "build",
      titleEn: typeof item.titleEn === "string" ? item.titleEn.slice(0, 120) : "Custom Skill",
      titleAr: typeof item.titleAr === "string" ? item.titleAr.slice(0, 120) : "مهارة مخصصة",
      taglineAr: typeof item.taglineAr === "string" ? item.taglineAr.slice(0, 200) : "",
      sourceLabel: typeof item.sourceLabel === "string" ? item.sourceLabel.slice(0, 40) : "Custom",
      descriptionYaml: typeof item.descriptionYaml === "string" ? item.descriptionYaml.slice(0, 600) : "",
      triggers: Array.isArray(item.triggers)
        ? item.triggers.filter((t): t is string => typeof t === "string").slice(0, 10)
        : [],
      markdownBody: typeof item.markdownBody === "string" ? item.markdownBody.slice(0, 30000) : "",
      isCustom: Boolean(item.isCustom),
    }));

  if (sanitized.length === 0) {
    res.status(400).json({ error: "بيانات المهارات غير صالحة." });
    return;
  }

  const bundleId = saveBundle(sanitized);
  res.json({ bundleId, count: sanitized.length });
});

app.get("/api/install.sh", (req, res) => {
  const target = parseTarget(req.query.target);
  const scope = parseScope(req.query.scope);
  const includeAgentsMd = req.query.agents === "1";
  const skills = resolveRequestedSkills(req);

  const commands = buildSelfContainedBashCommand(skills, target, scope);
  let agentsBlock = "";
  if (includeAgentsMd && scope === "project") {
    const agentsContent = buildCombinedAgentsMd(skills).trimEnd();
    let marker = "AGENTS_MD_EOF";
    while (agentsContent.includes(marker)) marker += "_X";
    agentsBlock = `\ncat << '${marker}' > "AGENTS.md"\n${agentsContent}\n${marker}\necho "  + AGENTS.md"\n`;
  }

  const script = `#!/usr/bin/env bash
set -euo pipefail

echo "SkillForge Installer (${target} · ${scope} · ${skills.length} skills)"
${commands}
${agentsBlock}
echo "Done! Installed ${skills.length} skill(s) for ${target}."
`;

  res.type("text/x-shellscript; charset=utf-8").send(script);
});

app.get("/api/install.ps1", (req, res) => {
  const target = parseTarget(req.query.target);
  const scope = parseScope(req.query.scope);
  const skills = resolveRequestedSkills(req);

  const commands = buildSelfContainedPowerShellCommand(skills, target, scope);
  const script = `$ErrorActionPreference = "Stop"
Write-Host "SkillForge Installer (${target} · ${scope} · ${skills.length} skills)"
${commands}
Write-Host "Done! Installed ${skills.length} skill(s) for ${target}."
`;

  res.type("text/plain; charset=utf-8").send(script);
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SkillForge server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
