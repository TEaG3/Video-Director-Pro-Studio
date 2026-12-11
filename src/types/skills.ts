export type DepartmentId = "build" | "design" | "research" | "make" | "run";

export type ModelTargetId =
  | "universal"
  | "gemini"
  | "claude"
  | "cursor"
  | "codex"
  | "windsurf";

export interface DepartmentMeta {
  id: DepartmentId;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  leadAr: string;
  accentHex: string;
  softBgClass: string;
  textClass: string;
  borderClass: string;
  badgeBgClass: string;
}

export interface ModelTargetMeta {
  id: ModelTargetId;
  name: string;
  nameAr: string;
  filePattern: string;
  installHintAr: string;
}

export interface SkillDefinition {
  id: string;
  number: string;
  slug: string;
  department: DepartmentId;
  titleEn: string;
  titleAr: string;
  taglineAr: string;
  sourceLabel: string;
  descriptionYaml: string;
  triggers: string[];
  markdownBody: string;
  isCustom?: boolean;
  updatedAt?: string;
}

export interface PillarAudit {
  pillarId: string;
  titleAr: string;
  passed: boolean;
  score: number;
  assessmentAr: string;
}

export interface AuditFinding {
  severity: "high" | "medium" | "info";
  titleAr: string;
  detailAr: string;
}

export interface AuditResult {
  overallScore: number;
  tokenEfficiencyEstimate: string;
  safetyStatus: "SAFE" | "CAUTION" | "RISK";
  universalCompatibility: string;
  pillarScores: PillarAudit[];
  findings: AuditFinding[];
  improvedSkillMd: string;
}

