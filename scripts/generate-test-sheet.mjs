#!/usr/bin/env node
/**
 * Planche de test A4 (MVP-2) : 9 cartes aux dimensions exactes
 * 63,5 × 88,9 mm, fond perdu 1 mm, traits de coupe, aux réglages par
 * défaut de l'application (DEFAULT_PRINT_SETTINGS). Aucun réseau :
 * les cartes sont dessinées en vectoriel par jsPDF.
 *
 * Usage : node scripts/generate-test-sheet.mjs [chemin-de-sortie.pdf]
 * Imprimer à 100 % / taille réelle, puis mesurer une carte découpée
 * (63,5 × 88,9 mm) et la règle de 100 mm en page 2.
 */
import { jsPDF } from "jspdf";
import { writeFileSync } from "node:fs";

const output = process.argv[2] ?? "planche-test-a4.pdf";

// Mêmes valeurs que DEFAULT_PRINT_SETTINGS (src/export/printSheet.ts).
const pageW = 210, pageH = 297, columns = 3, rows = 3;
const cardW = 63.5, cardH = 88.9, bleed = 1, gutter = 1, margin = 2;
const gridW = columns * (cardW + bleed * 2) + (columns - 1) * gutter;
const gridH = rows * (cardH + bleed * 2) + (rows - 1) * gutter;
if (gridW > pageW - margin * 2 || gridH > pageH - margin * 2) {
  throw new Error("La grille ne tient pas sur A4 avec ces réglages.");
}
const startX = margin + (pageW - margin * 2 - gridW) / 2 + bleed;
const startY = margin + (pageH - margin * 2 - gridH) / 2 + bleed;
const stepX = cardW + bleed * 2 + gutter;
const stepY = cardH + bleed * 2 + gutter;

const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [pageW, pageH], compress: true });
pdf.setProperties({
  title: "Planche de test A4 — MTG Card Remodeler",
  subject: "9 cartes 63,5 x 88,9 mm, fond perdu 1 mm, traits de coupe. Imprimer a 100 %."
});

pdf.setFont("helvetica", "bold");
pdf.setFontSize(8.5);
pdf.setTextColor(30, 30, 30);
pdf.text("PLANCHE DE TEST A4 - imprimer a 100 % / taille reelle - protocole page 2", pageW / 2, 7.5, { align: "center" });

function cropMarks(x, y) {
  const gap = Math.max(1, bleed + 1.2);
  const len = 3;
  pdf.setDrawColor(15, 15, 15);
  pdf.setLineWidth(0.12);
  for (const xx of [x, x + cardW]) {
    pdf.line(xx, y - bleed - gap, xx, y - bleed - gap - len);
    pdf.line(xx, y + cardH + bleed + gap, xx, y + cardH + bleed + gap + len);
  }
  for (const yy of [y, y + cardH]) {
    pdf.line(x - bleed - gap, yy, x - bleed - gap - len, yy);
    pdf.line(x + cardW + bleed + gap, yy, x + cardW + bleed + gap + len, yy);
  }
}

const fills = [
  [214, 196, 160], [168, 196, 214], [190, 214, 168],
  [214, 168, 168], [196, 178, 214], [214, 208, 150],
  [160, 205, 198], [205, 180, 150], [178, 190, 205]
];

for (let index = 0; index < columns * rows; index += 1) {
  const column = index % columns;
  const row = Math.floor(index / columns);
  const x = startX + column * stepX;
  const y = startY + row * stepY;
  const [r, g, b] = fills[index];

  // Fond perdu : la couleur déborde de 1 mm au-delà du trait de coupe.
  pdf.setFillColor(120, 120, 120);
  pdf.rect(x - bleed, y - bleed, cardW + bleed * 2, cardH + bleed * 2, "F");
  // Carte au format fini exact.
  pdf.setFillColor(r, g, b);
  pdf.rect(x, y, cardW, cardH, "F");
  pdf.setDrawColor(20, 20, 20);
  pdf.setLineWidth(0.25);
  pdf.rect(x, y, cardW, cardH, "S");
  // Cadre intérieur à 3 mm : zone de sécurité visuelle.
  pdf.setDrawColor(90, 90, 90);
  pdf.setLineWidth(0.12);
  pdf.rect(x + 3, y + 3, cardW - 6, cardH - 6, "S");
  // Diagonales et croix centrale : révèlent tout décalage d'impression.
  pdf.setDrawColor(110, 110, 110);
  pdf.line(x, y, x + cardW, y + cardH);
  pdf.line(x + cardW, y, x, y + cardH);
  const cx = x + cardW / 2, cy = y + cardH / 2;
  pdf.setDrawColor(160, 30, 30);
  pdf.setLineWidth(0.2);
  pdf.line(cx - 6, cy, cx + 6, cy);
  pdf.line(cx, cy - 6, cx, cy + 6);
  pdf.circle(cx, cy, 10, "S");

  pdf.setTextColor(25, 25, 25);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.text(String(index + 1), cx, y + 16, { align: "center" });
  pdf.setFontSize(9);
  pdf.text("63,5 x 88,9 mm", cx, y + cardH - 12, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  pdf.text("fond perdu 1 mm (gris)", cx, y + cardH - 7.5, { align: "center" });
  pdf.text(`x ${x.toFixed(2)} mm - y ${y.toFixed(2)} mm`, cx, y + cardH - 3.5, { align: "center" });

  cropMarks(x, y);
}

// Page 2 : protocole de vérification + règle de contrôle.
pdf.addPage([pageW, pageH], "portrait");
pdf.setTextColor(25, 25, 25);
pdf.setFont("helvetica", "bold");
pdf.setFontSize(14);
pdf.text("Verification d'impression (MVP-2)", 15, 20);
pdf.setFont("helvetica", "normal");
pdf.setFontSize(10.5);
const lines = [
  "1. Imprime la page 1 en A4, echelle 100 % / taille reelle,",
  "   sans « ajuster a la page » ni « reduire les grandes pages ».",
  "2. Mesure la regle ci-dessous : elle doit faire exactement 100 mm.",
  "   Si ce n'est pas le cas, l'echelle d'impression est fausse :",
  "   corrige-la avant de juger les dimensions des cartes.",
  "3. Decoupe une carte le long des traits de coupe et mesure-la :",
  "   63,5 mm de large, 88,9 mm de haut (format Magic standard).",
  "4. Verifie que la zone grise (fond perdu, 1 mm) entoure chaque carte",
  "   et qu'aucun bord blanc n'apparait apres decoupe.",
  "5. Compare la croix rouge centrale et les diagonales : un decalage",
  "   visible signale un probleme d'alignement de l'imprimante.",
  "",
  "Reglages de cette planche (defauts de l'application) : A4 portrait,",
  "3 x 3 cartes, marges 2 mm, espacement 1 mm, fond perdu 1 mm,",
  "traits de coupe, grille centree. Premiere carte a x = " +
    `${startX.toFixed(2)} mm, y = ${startY.toFixed(2)} mm (coin haut-gauche, format fini).`
];
lines.forEach((line, i) => pdf.text(line, 15, 32 + i * 6));

// Règle de 100 mm, graduée tous les 10 mm.
const rulerX = 15, rulerY = 150;
pdf.setDrawColor(20, 20, 20);
pdf.setLineWidth(0.25);
pdf.line(rulerX, rulerY, rulerX + 100, rulerY);
pdf.setFontSize(8);
for (let mm = 0; mm <= 100; mm += 5) {
  const x = rulerX + mm;
  const tick = mm % 10 === 0 ? 6 : 3.5;
  pdf.line(x, rulerY, x, rulerY + tick);
  if (mm % 10 === 0) pdf.text(String(mm), x, rulerY + 11, { align: "center" });
}
pdf.text("mm — cette regle doit mesurer exactement 100 mm une fois imprimee", rulerX, rulerY + 18);

// Rectangle témoin aux dimensions d'une carte.
pdf.setFont("helvetica", "bold");
pdf.setFontSize(10.5);
pdf.text("Rectangle temoin 63,5 x 88,9 mm :", 15, 190);
pdf.setLineWidth(0.25);
pdf.rect(15, 196, cardW, cardH, "S");
pdf.setFont("helvetica", "normal");
pdf.setFontSize(9);
pdf.text("63,5 mm", 15 + cardW / 2, 196 + cardH / 2, { align: "center" });
pdf.text("88,9 mm", 15 + cardW + 4, 196 + cardH / 2);

writeFileSync(output, Buffer.from(pdf.output("arraybuffer")));
console.log(`Planche de test écrite : ${output} (A4, 9 cartes 63,5 × 88,9 mm, fond perdu ${bleed} mm, première carte x=${startX.toFixed(2)} y=${startY.toFixed(2)})`);
