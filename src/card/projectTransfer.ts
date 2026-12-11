import { z } from "zod";
import { CardSchema, type Card } from "./model";
import { CardProjectSchema, type CardProject } from "./customization";

/**
 * Export / import JSON (MVP-3) : survivre à une réinstallation.
 *
 * Un seul format versionné pour un projet seul ou pour l'ensemble
 * bibliothèque + projets. L'illustration personnalisée voyage dans le
 * fichier (data URL dans les overrides), donc l'import ne dépend ni de
 * Scryfall ni du disque d'origine. Le snapshot source est conservé tel
 * quel, données brutes comprises : l'aller-retour est fidèle.
 *
 * Conflits d'identifiant à l'import, au choix de l'utilisateur :
 * - "replace" : le projet importé remplace le projet existant de même id ;
 * - "duplicate" (défaut dans l'interface) : le projet importé reçoit un
 *   nouvel id et coexiste avec l'existant.
 * Les cartes de bibliothèque portent l'id Scryfall : un même id désigne
 * la même carte, elle est donc toujours remplacée/rafraîchie, jamais
 * dupliquée.
 */

export const PROJECT_TRANSFER_FORMAT = "mtg-card-remodeller/backup";
export const PROJECT_TRANSFER_VERSION = 1;
export const PROJECT_TRANSFER_APPLICATION = "MTG Card Remodeller";
/** Garde-fou : un fichier plus gros n'est pas une sauvegarde de cet atelier. */
export const PROJECT_TRANSFER_MAX_CHARS = 64 * 1024 * 1024;
/** L'illustration stockée par l'application fait au plus ~1,4 Mo de data URL. */
export const PROJECT_TRANSFER_MAX_CUSTOM_ART_CHARS = 2_000_000;

export type ImportConflictStrategy = "replace" | "duplicate";

export const ProjectTransferSchema = z.object({
  format: z.literal(PROJECT_TRANSFER_FORMAT),
  version: z.literal(PROJECT_TRANSFER_VERSION),
  exportedAt: z.string().datetime(),
  application: z.object({
    name: z.string().min(1),
    version: z.string().optional()
  }),
  kind: z.enum(["project", "library"]),
  cards: z.array(CardSchema),
  projects: z.array(CardProjectSchema)
}).strict();

export type ProjectTransfer = z.infer<typeof ProjectTransferSchema>;

function baseEnvelope(kind: ProjectTransfer["kind"], cards: Card[], projects: CardProject[], now: Date): ProjectTransfer {
  return ProjectTransferSchema.parse({
    format: PROJECT_TRANSFER_FORMAT,
    version: PROJECT_TRANSFER_VERSION,
    exportedAt: now.toISOString(),
    application: { name: PROJECT_TRANSFER_APPLICATION },
    kind,
    cards,
    projects
  });
}

/** Exporte un projet seul, avec sa carte source dans la bibliothèque du fichier. */
export function createProjectExport(project: CardProject, now = new Date()): ProjectTransfer {
  return baseEnvelope("project", [project.sourceSnapshot], [project], now);
}

/** Exporte l'ensemble bibliothèque + projets. */
export function createLibraryExport(cards: Card[], projects: CardProject[], now = new Date()): ProjectTransfer {
  return baseEnvelope("library", cards, projects, now);
}

export function serializeProjectTransfer(transfer: ProjectTransfer): string {
  return JSON.stringify(ProjectTransferSchema.parse(transfer), null, 2);
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map(issue => `${issue.path.join(".") || "racine"} : ${issue.message}`)
    .join(" ; ");
}

/**
 * Lit et valide un fichier d'export. Toute erreur est explicite et en
 * français ; rien n'est importé partiellement à ce stade.
 */
export function parseProjectTransfer(text: string): ProjectTransfer {
  if (text.length > PROJECT_TRANSFER_MAX_CHARS) {
    throw new Error("Fichier trop volumineux pour une sauvegarde MTG Card Remodeller (64 Mo maximum).");
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Fichier illisible : ce n'est pas du JSON valide.");
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("Fichier invalide : la racine doit être un objet de sauvegarde.");
  }
  const manifest = raw as Record<string, unknown>;
  if (manifest.format !== PROJECT_TRANSFER_FORMAT) {
    throw new Error(
      `Format inconnu${typeof manifest.format === "string" ? ` (« ${manifest.format} »)` : ""} : ` +
      `ce fichier n'est pas une sauvegarde ${PROJECT_TRANSFER_APPLICATION}.`
    );
  }
  if (manifest.version !== PROJECT_TRANSFER_VERSION) {
    throw new Error(
      `Version de sauvegarde non prise en charge (${String(manifest.version)}) : ` +
      `cette application lit la version ${PROJECT_TRANSFER_VERSION}.`
    );
  }
  const parsed = ProjectTransferSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Sauvegarde invalide : ${describeIssues(parsed.error)}`);
  }
  const transfer = parsed.data;
  if (transfer.kind === "project" && transfer.projects.length !== 1) {
    throw new Error("Sauvegarde de projet invalide : elle doit contenir exactement un projet.");
  }
  const seenCards = new Set<string>();
  for (const card of transfer.cards) {
    if (seenCards.has(card.id)) throw new Error(`Sauvegarde invalide : carte en double (${card.id}).`);
    seenCards.add(card.id);
  }
  const seenProjects = new Set<string>();
  for (const project of transfer.projects) {
    if (seenProjects.has(project.id)) throw new Error(`Sauvegarde invalide : projet en double (${project.id}).`);
    seenProjects.add(project.id);
    const art = project.overrides.customArt;
    if (art && art.dataUrl.length > PROJECT_TRANSFER_MAX_CUSTOM_ART_CHARS) {
      throw new Error(
        `Sauvegarde invalide : l'illustration personnalisée du projet « ${project.overrides.name ?? project.sourceSnapshot.name} » dépasse la taille stockable.`
      );
    }
  }
  return transfer;
}

export interface ImportPlan {
  cardsToSave: Card[];
  projectsToSave: CardProject[];
  /** Projets dont l'id existait déjà, selon la stratégie choisie. */
  replacedProjects: number;
  duplicatedProjects: Array<{ from: string; to: string }>;
  /** Cartes de bibliothèque déjà présentes (rafraîchies). */
  refreshedCards: number;
}

function uniqueProjectId(base: string, taken: Set<string>): string {
  let candidate = `${base}:import`;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${base}:import-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/**
 * Prépare l'import sans rien écrire : l'appelant enregistre ensuite
 * cardsToSave puis projectsToSave. La validation complète a déjà eu lieu
 * dans parseProjectTransfer, donc un fichier invalide ne touche pas la
 * bibliothèque.
 */
export function planProjectImport(
  transfer: ProjectTransfer,
  existingCards: Card[],
  existingProjects: CardProject[],
  strategy: ImportConflictStrategy
): ImportPlan {
  const existingCardIds = new Set(existingCards.map(card => card.id));
  const takenProjectIds = new Set(existingProjects.map(project => project.id));
  const plan: ImportPlan = {
    cardsToSave: transfer.cards,
    projectsToSave: [],
    replacedProjects: 0,
    duplicatedProjects: [],
    refreshedCards: transfer.cards.filter(card => existingCardIds.has(card.id)).length
  };
  for (const project of transfer.projects) {
    if (!takenProjectIds.has(project.id)) {
      plan.projectsToSave.push(project);
      takenProjectIds.add(project.id);
    } else if (strategy === "replace") {
      plan.projectsToSave.push(project);
      plan.replacedProjects += 1;
    } else {
      const id = uniqueProjectId(project.id, takenProjectIds);
      plan.projectsToSave.push({ ...project, id });
      plan.duplicatedProjects.push({ from: project.id, to: id });
      takenProjectIds.add(id);
    }
  }
  return plan;
}

/** Résumé lisible du résultat d'import, pour la notice de l'interface. */
export function describeImportPlan(transfer: ProjectTransfer, plan: ImportPlan): string {
  const parts = [
    `${plan.projectsToSave.length} projet${plan.projectsToSave.length > 1 ? "s" : ""} importé${plan.projectsToSave.length > 1 ? "s" : ""}`,
    `${plan.cardsToSave.length} carte${plan.cardsToSave.length > 1 ? "s" : ""} de bibliothèque`
  ];
  if (plan.replacedProjects) parts.push(`${plan.replacedProjects} projet(s) remplacé(s)`);
  if (plan.duplicatedProjects.length) parts.push(`${plan.duplicatedProjects.length} projet(s) dupliqué(s) pour éviter d'écraser l'existant`);
  if (plan.refreshedCards) parts.push(`${plan.refreshedCards} carte(s) déjà présente(s) rafraîchie(s)`);
  return `Import ${transfer.kind === "library" ? "de la bibliothèque" : "du projet"} terminé : ${parts.join(", ")}.`;
}
