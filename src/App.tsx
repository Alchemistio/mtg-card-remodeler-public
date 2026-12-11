import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Search, Download, Layers3, Sparkles, LoaderCircle, Image as ImageIcon,
  Save, FileImage, FileText, FlipHorizontal, Bookmark, FileUp, FileDown, Archive
} from "lucide-react";
import type { Card } from "./card/model";
import type { CardOverrides } from "./card/customization";
import { applyCardOverrides, createCardProject, type CardProject } from "./card/customization";
import { searchCards } from "./card/scryfall";
import { renderCardSvg } from "./card/renderer";
import { toFeSensProps } from "./card/mtgCardAdapter";
import { fitFeSensText } from "./card/fitFeSens";
import { selectRenderEngine } from "./card/renderEngine";
import { exportCardPdf, exportCardPng, exportCardSvg, exportMtgCardPdf, exportMtgCardPng, exportMtgCardSvg } from "./export/cardExport";
import { listProjects, listSavedCards, saveCard, saveProject } from "./card/library";
import {
  createLibraryExport, createProjectExport, describeImportPlan, parseProjectTransfer,
  planProjectImport, serializeProjectTransfer, type ImportConflictStrategy
} from "./card/projectTransfer";

// MVP-3, code-splitting : l'atelier deck (import, planches, capture FeSens)
// et le moteur FeSens (mtg-card, plusieurs Mo d'assets) sont chargés à la
// demande, hors du chunk initial. L'aperçu affiche le moteur local en
// attendant FeSens, puis bascule ; les exports individuels refusent de
// partir sur le mauvais moteur pendant ce chargement.
const DeckBuilder = lazy(() => import("./components/DeckBuilder"));
type FeSensProps = NonNullable<ReturnType<typeof toFeSensProps>>;
import { applyCustomArtToFeSensDom, clampCustomArt, dataUrlByteSize, formatByteSize, importCustomArtFile, type CustomArt } from "./card/customArt";

const DEMO: Card = {
  id: "demo", name: "Ours runegriffe", manaCost: "{1}{G}", cmc: 2,
  typeLine: "Créature : ours", oracleText: "Piétinement\nQuand cette créature arrive sur le champ de bataille, regardez la carte du dessus de votre bibliothèque. Vous pouvez la mettre dans votre cimetière.",
  colors: ["G"], colorIdentity: ["G"], keywords: [], power: "2", toughness: "2", rarity: "common",
  set: "demo", collectorNumber: "001", language: "fr", layout: "normal", source: "scryfall"
};

export default function App() {
  const [activeView, setActiveView] = useState<"card" | "deck">("card");
  const previewRef = useRef<HTMLDivElement>(null);
  const artFileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Card[]>([]);
  const [savedCards, setSavedCards] = useState<Card[]>([]);
  const [savedProjects, setSavedProjects] = useState<CardProject[]>([]);
  const [selected, setSelected] = useState<Card>(DEMO);
  const [overrides, setOverrides] = useState<CardOverrides>({});
  const [faceIndex, setFaceIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [bleedMm, setBleedMm] = useState(3);
  const [cropMarks, setCropMarks] = useState(true);
  const [fitOverflow, setFitOverflow] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [FeSensCard, setFeSensCard] = useState<React.ComponentType<FeSensProps> | null>(null);
  const [feSensLoadFailed, setFeSensLoadFailed] = useState(false);
  const [conflictStrategy, setConflictStrategy] = useState<ImportConflictStrategy>("duplicate");
  const [transferBusy, setTransferBusy] = useState(false);
  const transferFileRef = useRef<HTMLInputElement>(null);
  const displayCard = useMemo(() => applyCardOverrides(selected, overrides), [selected, overrides]);
  const svg = useMemo(() => renderCardSvg(displayCard, faceIndex, overrides), [displayCard, faceIndex, overrides]);
  const feSensProps = useMemo(() => toFeSensProps(displayCard, faceIndex, overrides), [displayCard, faceIndex, overrides]);
  const nativeCardElement = () => previewRef.current?.querySelector<HTMLElement>(".mtg-card-native > *") ?? null;

  useLayoutEffect(() => {
    const root = previewRef.current?.querySelector<HTMLElement>(".mtg-card-native");
    if (!root || !feSensProps) { setFitOverflow(false); return; }
    setFitOverflow(fitFeSensText(root, overrides.fontSize ? overrides.fontSize / 22 : 1));
    // Même recadrage d'illustration personnalisée que la capture planche.
    applyCustomArtToFeSensDom(root, overrides.customArt);
  }, [feSensProps, overrides.fontSize, overrides.customArt, FeSensCard]);

  useEffect(() => {
    let cancelled = false;
    import("mtg-card")
      .then(module => { if (!cancelled) setFeSensCard(() => module.MtgCard as React.ComponentType<FeSensProps>); })
      .catch(() => { if (!cancelled) setFeSensLoadFailed(true); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    listSavedCards().then(setSavedCards).catch(() => setSavedCards([]));
    listProjects().then(setSavedProjects).catch(() => setSavedProjects([]));
  }, []);

  useEffect(() => { setFaceIndex(0); }, [selected.id]);

  function selectCard(card: Card) {
    setSelected(card);
    setOverrides({});
  }

  function openProject(project: CardProject) {
    setSelected(project.sourceSnapshot);
    setOverrides(project.overrides);
    setNotice("Projet personnalisé chargé.");
  }

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const cards = await searchCards(query);
      setResults(cards);
      if (cards.length === 0) setError("Aucune carte française trouvée. Essaie un autre nom.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally { setBusy(false); }
  }

  function feSensPending(): boolean {
    if (feSensProps && !FeSensCard && !feSensLoadFailed) {
      setError("Le moteur FeSens est encore en cours de chargement : réessaie l'export dans un instant pour garder le même rendu que l'aperçu.");
      return true;
    }
    return false;
  }

  async function exportSvg() {
    if (feSensPending()) return;
    setExportBusy(true); setError(""); setNotice("");
    try {
      const native = feSensProps ? nativeCardElement() : null;
      if (native) await exportMtgCardSvg(displayCard.name, native);
      else await exportCardSvg(displayCard, faceIndex, overrides);
      setNotice("Export SVG autonome terminé.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "L'export SVG a échoué.");
    } finally { setExportBusy(false); }
  }

  async function saveSelected() {
    try {
      await saveCard(selected);
      await saveProject(createCardProject(selected, overrides));
      setSavedCards(await listSavedCards());
      setSavedProjects(await listProjects());
      setNotice("Projet et carte source enregistrés dans la bibliothèque locale.");
    } catch {
      setError("Impossible d'enregistrer cette carte dans le stockage local.");
    }
  }

  async function runExport(kind: "png" | "pdf") {
    if (feSensPending()) return;
    setExportBusy(true); setError(""); setNotice("");
    try {
      const native = feSensProps ? nativeCardElement() : null;
      if (native && kind === "png") await exportMtgCardPng(displayCard.name, native);
      else if (native) await exportMtgCardPdf(displayCard.name, native, { bleedMm, cropMarks });
      else if (kind === "png") await exportCardPng(displayCard, 3, faceIndex, overrides);
      else await exportCardPdf(displayCard, faceIndex, overrides, { bleedMm, cropMarks });
      setNotice(kind === "png" ? "Export PNG haute définition terminé." : `Export PDF terminé avec ${bleedMm} mm de fond perdu${cropMarks ? " et traits de coupe" : ""}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "L'export a échoué.");
    } finally { setExportBusy(false); }
  }

  const setOverride = <K extends keyof CardOverrides>(key: K, value: CardOverrides[K]) =>
    setOverrides(current => ({ ...current, [key]: value }));

  function downloadJson(filename: string, text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCurrentProject() {
    setError(""); setNotice("");
    const project = createCardProject(selected, overrides);
    const safe = (overrides.name ?? selected.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "projet";
    downloadJson(`projet-${safe}.mtg-remodeller.json`, serializeProjectTransfer(createProjectExport(project)));
    setNotice("Projet courant exporté en JSON, illustration personnalisée incluse. Conserve ce fichier pour le réimporter après une réinstallation.");
  }

  async function exportLibrary() {
    setTransferBusy(true); setError(""); setNotice("");
    try {
      const [cards, projects] = await Promise.all([listSavedCards(), listProjects()]);
      const date = new Date().toISOString().slice(0, 10);
      downloadJson(`bibliotheque-mtg-card-remodeller-${date}.json`, serializeProjectTransfer(createLibraryExport(cards, projects)));
      setNotice(`Bibliothèque exportée : ${cards.length} carte(s) et ${projects.length} projet(s), illustrations personnalisées incluses.`);
    } catch {
      setError("Impossible d'exporter la bibliothèque : le stockage local est inaccessible.");
    } finally { setTransferBusy(false); }
  }

  async function importTransferFile(file?: File) {
    if (!file) return;
    setTransferBusy(true); setError(""); setNotice("");
    let saved = 0;
    try {
      // Validation complète avant la moindre écriture : un fichier invalide
      // ne touche pas la bibliothèque.
      const transfer = parseProjectTransfer(await file.text());
      const [cards, projects] = await Promise.all([listSavedCards(), listProjects()]);
      const plan = planProjectImport(transfer, cards, projects, conflictStrategy);
      for (const card of plan.cardsToSave) { await saveCard(card); saved += 1; }
      for (const project of plan.projectsToSave) { await saveProject(project); saved += 1; }
      setSavedCards(await listSavedCards());
      setSavedProjects(await listProjects());
      setNotice(describeImportPlan(transfer, plan));
    } catch (err) {
      const message = err instanceof Error ? err.message : "L'import a échoué.";
      setError(saved > 0 ? `${message} (${saved} élément(s) déjà enregistré(s) avant l'échec.)` : message);
    } finally { setTransferBusy(false); }
  }

  async function chooseCustomArt(file?: File) {
    if (!file) return;
    setError(""); setNotice("");
    try {
      const art = await importCustomArtFile(file);
      setOverride("customArt", art);
      setNotice(`Illustration personnalisée « ${art.fileName ?? file.name} » appliquée (${art.width} × ${art.height} px, ${formatByteSize(dataUrlByteSize(art.dataUrl))} stockés dans le projet). Ajuste le recadrage puis Enregistrer pour la conserver.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de lire cette image.");
    }
  }
  function updateCustomArt(patch: Partial<CustomArt>) {
    setOverrides(current => current.customArt
      ? { ...current, customArt: clampCustomArt({ ...current.customArt, ...patch }) }
      : current);
  }
  function removeCustomArt() {
    setOverrides(current => ({ ...current, customArt: undefined }));
    setNotice("Illustration d'origine restaurée. Enregistre le projet pour conserver ce retour.");
  }

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand-mark"><Layers3 size={22}/></div>
      <div><strong>MTG CARD REMODELLER</strong><span>Atelier personnel de proxies</span></div>
      <div className="topbar-tag"><span className="status-dot"/> Atelier local</div>
    </header>
    <nav className="workspace-tabs" aria-label="Espaces de travail">
      <button className={activeView === "card" ? "active" : ""} onClick={() => setActiveView("card")}>Éditeur de carte</button>
      <button className={activeView === "deck" ? "active" : ""} onClick={() => setActiveView("deck")}>Import decklist & impression</button>
    </nav>
    {activeView === "card" ? <section className="workspace">
      <aside className="sidebar">
        <div className="eyebrow">BIBLIOTHÈQUE</div>
        <h1>Retrouver une carte</h1>
        <p className="muted">Recherche dans le catalogue Scryfall, avec préférence pour les impressions françaises.</p>
        <form className="search-form" onSubmit={search}>
          <Search size={18}/>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Nom ou recherche Scryfall…" aria-label="Recherche de carte"/>
          <button type="submit" disabled={busy || !query.trim()}>{busy ? <LoaderCircle className="spin" size={17}/> : "Chercher"}</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        <div className="results-heading"><span>RÉSULTATS</span><span>{results.length}</span></div>
        <div className="results-list">
          {results.map(card => <button className={selected.id === card.id ? "result selected" : "result"} key={card.id} onClick={() => selectCard(card)}>
            <span className="result-thumb">{card.imageUrl ? <img src={card.imageUrl} alt=""/> : <ImageIcon size={18}/>}</span>
            <span><b>{card.name}</b><small>{card.typeLine}</small></span>
          </button>)}
          {results.length === 0 && <div className="empty-results">Les cartes trouvées apparaîtront ici.</div>}
        </div>
        <div className="results-heading saved-heading"><span><Bookmark size={12}/> BIBLIOTHÈQUE LOCALE</span><span>{savedCards.length}</span></div>
        <div className="results-list saved-list">
          {savedCards.map(card => <button className={selected.id === card.id ? "result selected" : "result"} key={card.id} onClick={() => selectCard(card)}>
            <span className="result-thumb">{card.imageUrl ? <img src={card.imageUrl} alt=""/> : <ImageIcon size={18}/>}</span>
            <span><b>{card.name}</b><small>{card.set.toUpperCase()} · {card.collectorNumber}</small></span>
          </button>)}
          {savedCards.length === 0 && <div className="empty-results">Enregistre une carte pour la retrouver ici.</div>}
        </div>
        <div className="results-heading saved-heading"><span>PROJETS PERSONNALISÉS</span><span>{savedProjects.length}</span></div>
        <div className="results-list saved-list">
          {savedProjects.map(project => <button className="result" key={project.id} onClick={() => openProject(project)}>
            <span className="result-thumb"><Bookmark size={16}/></span>
            <span><b>{project.overrides.name ?? project.sourceSnapshot.name}</b><small>Projet · {project.sourceSnapshot.set.toUpperCase()}</small></span>
          </button>)}
          {savedProjects.length === 0 && <div className="empty-results">Tes projets personnalisés apparaîtront ici.</div>}
        </div>
        <div className="results-heading saved-heading"><span><Archive size={12}/> SAUVEGARDE JSON</span></div>
        <div className="transfer-panel">
          <p>Exporte un projet ou toute la bibliothèque en JSON versionné, illustrations personnalisées incluses, pour survivre à une réinstallation.</p>
          <button className="tool-button" disabled={transferBusy} onClick={exportCurrentProject}><FileDown size={15}/> Exporter le projet courant</button>
          <button className="tool-button" disabled={transferBusy} onClick={() => void exportLibrary()}><Archive size={15}/> Exporter bibliothèque + projets</button>
          <label>Si un projet importé existe déjà
            <select value={conflictStrategy} onChange={event => setConflictStrategy(event.target.value as ImportConflictStrategy)}>
              <option value="duplicate">Le dupliquer (ne rien écraser)</option>
              <option value="replace">Le remplacer</option>
            </select>
          </label>
          <button className="tool-button" disabled={transferBusy} onClick={() => transferFileRef.current?.click()}><FileUp size={15}/> Importer une sauvegarde JSON</button>
          <input ref={transferFileRef} type="file" accept="application/json,.json" hidden onChange={event => { void importTransferFile(event.target.files?.[0]); event.target.value = ""; }}/>
          <p className="transfer-note">Les cartes de bibliothèque portent l'id Scryfall : à l'import, une carte déjà présente est rafraîchie, jamais dupliquée. Un fichier invalide est rejeté avant toute écriture.</p>
        </div>
        <div className="sidebar-note"><Sparkles size={16}/><span>Données de carte via Scryfall. Les cadres et rendus personnalisés sont expérimentaux.</span></div>
      </aside>
      <section className="editor">
        <div className="editor-heading">
          <div><div className="eyebrow">ESPACE DE TRAVAIL</div><h2>Aperçu de la carte</h2></div>
          <div className="toolbar">
            {selected.layout !== "split" && selected.faces && selected.faces.length > 1 && <button className="tool-button" onClick={() => setFaceIndex(index => (index + 1) % selected.faces!.length)}><FlipHorizontal size={15}/> Face {faceIndex + 1}/{selected.faces.length}</button>}
            <button className="tool-button" onClick={saveSelected}><Save size={15}/> Enregistrer</button>
          </div>
        </div>
        <div className="preview-stage">
          <div className={feSensProps && FeSensCard ? "card-preview card-preview-native" : "card-preview"} ref={previewRef}>
            {feSensProps && FeSensCard
              ? <div className="mtg-card-native" style={{ "--mtg-fit-scale": overrides.fontSize ? overrides.fontSize / 22 : 1 } as React.CSSProperties}><FeSensCard {...feSensProps}/></div>
              : <div dangerouslySetInnerHTML={{ __html: svg }}/>}
          </div>
          <div className="preview-caption"><span>{displayCard.faces?.[faceIndex]?.name ?? displayCard.name}</span><span>{fitOverflow ? "Texte à ajuster · " : ""}{feSensProps && FeSensCard ? "Moteur FeSens · 672 × 936" : feSensProps && !feSensLoadFailed ? "Chargement du moteur FeSens… aperçu local temporaire" : feSensProps ? "Moteur FeSens indisponible · aperçu local" : `Moteur local (repli : ${selectRenderEngine(displayCard, overrides, faceIndex).reason ?? "layout non couvert"}) · 750 × 1050`}</span></div>
        </div>
        <section className="card-edit-panel">
          <div className="eyebrow">PERSONNALISATION</div>
          <div className="edit-grid">
            <label>Nom<input value={overrides.name ?? selected.name} onChange={event => setOverride("name", event.target.value)}/></label>
            <label>Type<input value={overrides.typeLine ?? selected.typeLine} onChange={event => setOverride("typeLine", event.target.value)}/></label>
            <label>Force<input value={overrides.power ?? selected.power ?? ""} onChange={event => setOverride("power", event.target.value)}/></label>
            <label>Endurance<input value={overrides.toughness ?? selected.toughness ?? ""} onChange={event => setOverride("toughness", event.target.value)}/></label>
            <label className="wide">Texte de règles<textarea rows={5} value={overrides.oracleText ?? selected.oracleText} onChange={event => setOverride("oracleText", event.target.value)}/></label>
            <label>Cadre
              <select value={overrides.framePreset ?? "auto"} onChange={event => setOverride("framePreset", event.target.value === "auto" ? undefined : event.target.value)}>
                <option value="auto">Automatique</option><option value="white">Blanc</option><option value="blue">Bleu</option><option value="black">Noir</option><option value="red">Rouge</option><option value="green">Vert</option><option value="colorless">Incolore</option><option value="multicolor">Multicolore</option>
              </select>
            </label>
            <label>Police (px)<input type="number" min="11" max="30" value={overrides.fontSize ?? 22} onChange={event => setOverride("fontSize", Number(event.target.value))}/></label>
          </div>
          <div className="custom-art-panel">
            <div className="custom-art-head">
              <strong>Illustration personnalisée</strong>
              <span>{overrides.customArt ? `${overrides.customArt.fileName ?? "Image locale"} · ${formatByteSize(dataUrlByteSize(overrides.customArt.dataUrl))} dans le projet` : "Remplace l'illustration Scryfall par une image de ton disque."}</span>
            </div>
            <div className="custom-art-actions">
              <button className="tool-button" onClick={() => artFileRef.current?.click()}><ImageIcon size={15}/> {overrides.customArt ? "Choisir une autre image" : "Choisir une image locale"}</button>
              <input ref={artFileRef} type="file" accept="image/*" hidden onChange={event => { void chooseCustomArt(event.target.files?.[0]); event.target.value = ""; }}/>
              {overrides.customArt && <>
                <button className="tool-button" onClick={() => updateCustomArt({ zoom: 1, offsetX: 0, offsetY: 0 })}>Recentrer</button>
                <button className="tool-button" onClick={removeCustomArt}>Revenir à l'illustration d'origine</button>
              </>}
            </div>
            {overrides.customArt && <div className="custom-art-sliders">
              <label>Zoom {overrides.customArt.zoom.toFixed(2)}×<input type="range" min="1" max="3" step="0.01" value={overrides.customArt.zoom} onChange={event => updateCustomArt({ zoom: Number(event.target.value) })}/></label>
              <label>Décalage horizontal {overrides.customArt.offsetX} %<input type="range" min="-50" max="50" step="1" value={overrides.customArt.offsetX} onChange={event => updateCustomArt({ offsetX: Number(event.target.value) })}/></label>
              <label>Décalage vertical {overrides.customArt.offsetY} %<input type="range" min="-50" max="50" step="1" value={overrides.customArt.offsetY} onChange={event => updateCustomArt({ offsetY: Number(event.target.value) })}/></label>
              <p className="custom-art-note">Recadrage « cover » appliqué à l'aperçu, aux exports individuels et aux planches (les cartes d'un deck reprennent l'illustration du projet enregistré). Sur les cadres au format d'illustration très différent (Saga), le cadrage reste approximatif. Pense à Enregistrer le projet pour la conserver.</p>
            </div>}
          </div>
          <button className="reset-button" onClick={() => setOverrides({})}>Réinitialiser les personnalisations</button>
        </section>
        <div className="print-settings">
          <label>Fond perdu
            <select value={bleedMm} onChange={event => setBleedMm(Number(event.target.value))}>
              <option value={0}>0 mm</option><option value={3}>3 mm</option><option value={5}>5 mm</option>
            </select>
          </label>
          <label className="crop-toggle"><input type="checkbox" checked={cropMarks} onChange={event => setCropMarks(event.target.checked)}/> Traits de coupe</label>
        </div>
        <div className="export-toolbar">
          <button className="export-button" disabled={exportBusy} onClick={exportSvg}><Download size={16}/> SVG</button>
          <button className="export-button" disabled={exportBusy} onClick={() => runExport("png")}><FileImage size={16}/> PNG HD</button>
          <button className="export-button" disabled={exportBusy} onClick={() => runExport("pdf")}><FileText size={16}/> PDF impression</button>
        </div>
        <div className="inspector">
          <div><span className="eyebrow">CARTE SÉLECTIONNÉE</span><strong>{displayCard.name}</strong><small>{displayCard.typeLine || "Type non renseigné"}</small></div>
          <div className="inspector-meta"><span>Langue <b>{displayCard.language.toUpperCase()}</b></span><span>Rareté <b>{displayCard.rarity || "—"}</b></span><span>Extension <b>{displayCard.set.toUpperCase() || "—"}</b></span></div>
        </div>
      </section>
    </section> : <Suspense fallback={<section className="workspace"><p className="notice" role="status">Chargement de l'atelier decklist…</p></section>}><DeckBuilder /></Suspense>}
    <footer>MTG Card Remodeller <span>•</span> Projet indépendant, non affilié à Wizards of the Coast.</footer>
  </main>;
}

