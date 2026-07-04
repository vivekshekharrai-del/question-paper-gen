import PDFDocument from "pdfkit";
import type PDFKit from "pdfkit";
import type { PDFPaperMeta, PDFQuestion } from "./pdf-doc";
import { renderVisual } from "./visuals";

const PAGE_BOTTOM = 791; // A4 (841) - bottom margin (50)
const LEFT_X = 50;

function renderMCQQuestions(doc: PDFKit.PDFDocument, qs: PDFQuestion[]) {
  const optX = LEFT_X + 8;
  const colW = (545 - optX) / 2;
  const IMG_W = 200;
  const IMG_H = 72;

  qs.forEach((q, i) => {
    const hasVisual = !!q.visual;
    const estH = 14 + 3 + (hasVisual ? IMG_H + 6 : 0) + 27 + 10;

    if (doc.y + estH > PAGE_BOTTOM) {
      doc.addPage();
      doc.x = LEFT_X;
    }

    doc.fontSize(10).font("Helvetica-Bold")
      .text(`${i + 1}. ${q.question}`, LEFT_X, doc.y);

    if (hasVisual) {
      try {
        const imgBuf = renderVisual(q.visual!);
        doc.moveDown(0.2);
        const imgY = doc.y;
        doc.image(imgBuf as Buffer, LEFT_X, imgY, { fit: [IMG_W, IMG_H] });
        if (doc.y < imgY + IMG_H) doc.y = imgY + IMG_H;
        doc.x = LEFT_X;
      } catch {}
    }

    doc.font("Helvetica").moveDown(0.2);

    const r1 = doc.y;
    doc.text(`A) ${q.options.A}`, optX, r1, { width: colW });
    const afterA = doc.y;
    doc.text(`B) ${q.options.B}`, optX + colW, r1, { width: colW });
    const r2 = Math.max(afterA, doc.y);

    doc.text(`C) ${q.options.C}`, optX, r2, { width: colW });
    const afterC = doc.y;
    doc.text(`D) ${q.options.D}`, optX + colW, r2, { width: colW });
    doc.y = Math.max(afterC, doc.y);
    doc.x = LEFT_X;

    doc.moveDown(0.5);
  });
}

function renderAnswerKey(doc: PDFKit.PDFDocument, qs: PDFQuestion[]) {
  doc.addPage();
  doc.fontSize(14).font("Helvetica-Bold").text("Answer Key");
  doc.moveDown(0.5);

  const ansColW = 120;
  let col = 0;
  let rowY = doc.y;

  qs.forEach((q, i) => {
    const x = LEFT_X + col * ansColW;
    doc.fontSize(10).font("Helvetica").text(`${i + 1}.  ${q.answer}`, x, rowY, { width: ansColW });
    col++;
    if (col === 4) {
      col = 0;
      rowY += 18;
    }
  });
}

export function buildChapterPDF(
  bookTitle: string,
  chapterNumber: number,
  chapterTitle: string,
  chapterText: string
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(11).font("Helvetica").text(`${bookTitle} — Chapter ${chapterNumber}`, { align: "center" });
    doc.moveDown(0.3);
    doc.fontSize(18).font("Helvetica-Bold").text(chapterTitle, { align: "center" });
    doc.moveDown(1.2);

    doc.fontSize(13).font("Helvetica");
    chapterText.split("\n\n").forEach((para) => {
      doc.text(para, { align: "left", lineGap: 6 });
      doc.moveDown(0.8);
    });

    doc.end();
  });
}

export function buildPaperPDF(paper: PDFPaperMeta, qs: PDFQuestion[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const isWorksheet = paper.testType === "division" || paper.testType === "multiplication";
    const isReading = paper.testType === "reading";

    if (isReading) {
      // ── Page 1: passage ──────────────────────────────────────────────────
      doc.fontSize(18).font("Helvetica-Bold")
        .text(paper.passageTitle ?? "Reading Passage", { align: "center" });
      doc.moveDown(1.2);

      doc.fontSize(13).font("Helvetica");
      (paper.passageText ?? "").split("\n\n").forEach((para) => {
        doc.text(para, { align: "left", lineGap: 6 });
        doc.moveDown(0.8);
      });

      // ── Page 2: comprehension questions ─────────────────────────────────
      doc.addPage();
      doc.fontSize(14).font("Helvetica-Bold").text("Comprehension Questions");
      doc.moveDown(0.2).fontSize(9).font("Helvetica")
        .text(`Grade ${paper.grade}   |   Reading Level ${paper.readingLevel}   |   Questions: ${qs.length}`);
      doc.moveDown(0.3)
        .moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#333").stroke()
        .moveDown(0.3);
      doc.fontSize(9)
        .text("Name: _____________________________", { continued: true })
        .text(`Score: _____ / ${qs.length}`, { align: "right" });
      doc.moveDown(0.6);

      renderMCQQuestions(doc, qs);

      // ── Page 3: answer key ───────────────────────────────────────────────
      renderAnswerKey(doc, qs);

      doc.end();
      return;
    }

    const subjectLabel =
      paper.subject === "gk" ? "GK" : paper.subject.charAt(0).toUpperCase() + paper.subject.slice(1);
    const complexityLabel = paper.complexity.charAt(0).toUpperCase() + paper.complexity.slice(1);
    const typeLabel =
      paper.testType === "olympiad" ? "Olympiad"
      : paper.testType === "division" ? "Long Division"
      : paper.testType === "multiplication" ? "Long Multiplication"
      : "Cognat";
    const dateStr = new Date(paper.createdAt).toLocaleDateString();

    // ── Header ───────────────────────────────────────────────────────────────
    doc.fontSize(14).font("Helvetica-Bold")
      .text(`Grade ${paper.grade} ${subjectLabel} — ${typeLabel} Practice Paper`);

    doc.moveDown(0.2).fontSize(9).font("Helvetica")
      .text(
        isWorksheet
          ? `Problems: ${qs.length}   |   Date: ${dateStr}`
          : `Difficulty: ${complexityLabel}   |   Questions: ${qs.length}   |   Date: ${dateStr}`
      );

    doc.moveDown(0.3)
      .moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#333").stroke()
      .moveDown(0.3);

    doc.fontSize(9)
      .text("Name: _____________________________", { continued: true })
      .text(`Score: _____ / ${qs.length}`, { continued: true, align: "center" })
      .text("Time: _____ min", { align: "right" });

    doc.moveDown(0.6);

    const leftX = LEFT_X;

    if (isWorksheet) {
      const cols = 3;
      const colGap = 15;
      const colW = (545 - leftX - colGap * (cols - 1)) / cols;

      // All problems in a worksheet paper share the same digit config, so they
      // render at the same aspect ratio — sample the first one for accurate
      // page-break planning instead of a generic worst-case constant.
      let expectedRowH = 260;
      if (qs[0]?.visual) {
        try {
          const sampleBuf = renderVisual(qs[0].visual) as Buffer;
          const pngW = sampleBuf.readUInt32BE(16);
          const pngH = sampleBuf.readUInt32BE(20);
          expectedRowH = colW * (pngH / pngW);
        } catch {}
      }

      let col = 0;
      let rowTopY = doc.y;
      let maxRowHeight = 0;

      qs.forEach((q, i) => {
        if (col === 0) {
          if (doc.y + expectedRowH + 32 > PAGE_BOTTOM) {
            doc.addPage();
            doc.y = 50;
          }
          rowTopY = doc.y;
          maxRowHeight = 0;
        }

        const x = leftX + col * (colW + colGap);
        doc.fontSize(9).font("Helvetica-Bold").text(`${i + 1}.`, x, rowTopY);

        let renderedH = expectedRowH;
        if (q.visual) {
          try {
            const imgBuf = renderVisual(q.visual) as Buffer;
            const pngW = imgBuf.readUInt32BE(16);
            const pngH = imgBuf.readUInt32BE(20);
            renderedH = colW * (pngH / pngW);
            doc.image(imgBuf, x, rowTopY + 12, { width: colW });
          } catch {}
        }

        maxRowHeight = Math.max(maxRowHeight, renderedH + 12);
        col++;
        if (col === cols) {
          col = 0;
          doc.y = rowTopY + maxRowHeight + 20;
          doc.x = leftX;
        }
      });

      if (col !== 0) doc.y = rowTopY + maxRowHeight + 20;
      doc.x = leftX;

      renderAnswerKey(doc, qs);

      doc.end();
      return;
    }

    // ── Questions (MCQ) ────────────────────────────────────────────────────────
    renderMCQQuestions(doc, qs);

    // ── Answer key (no explanations) ─────────────────────────────────────────
    renderAnswerKey(doc, qs);

    doc.end();
  });
}
