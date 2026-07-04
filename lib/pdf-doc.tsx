import React from "react";
import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: "Helvetica", fontSize: 10 },
  header: { marginBottom: 12, borderBottom: "1pt solid #333", paddingBottom: 8 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  meta: { fontSize: 9, color: "#555", flexDirection: "row" },
  metaItem: { marginRight: 16 },
  nameBox: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12, fontSize: 9 },
  question: { marginBottom: 10 },
  questionText: { fontFamily: "Helvetica-Bold", marginBottom: 4, fontSize: 10 },
  optionsGrid: { paddingLeft: 8 },
  optionRow: { flexDirection: "row", marginBottom: 3 },
  optionCell: { width: "50%" },
  answerKeyTitle: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 10 },
  answerGrid: { flexDirection: "row", flexWrap: "wrap" },
  answerItem: { width: "25%", marginBottom: 6, fontSize: 10 },
  worksheetGrid: { flexDirection: "row", flexWrap: "wrap" },
  worksheetCell: { width: "33.33%", marginBottom: 16, alignItems: "flex-start" },
  worksheetLabel: { fontFamily: "Helvetica-Bold", fontSize: 9, marginBottom: 4 },
  worksheetImage: { width: 150, height: 200, objectFit: "contain" },
  passageTitle: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 16, textAlign: "center" },
  passageParagraph: { fontSize: 13, lineHeight: 1.8, marginBottom: 12 },
});

export interface PDFQuestion {
  id?: number;
  question: string;
  options: { A: string; B: string; C: string; D: string };
  answer: string;
  explanation: string;
  visual?: Record<string, unknown>;
}

export interface PDFPaperMeta {
  id: number;
  grade: number;
  subject: string;
  complexity: string;
  testType: string;
  createdAt: string;
  readingLevel?: number | null;
  passageTitle?: string | null;
  passageText?: string | null;
}

function MCQBlock({ qs }: { qs: PDFQuestion[] }) {
  return (
    <>
      {qs.map((q, i) => (
        <View key={i} style={styles.question} wrap={false}>
          <Text style={styles.questionText}>{i + 1}. {q.question}</Text>
          <View style={styles.optionsGrid}>
            <View style={styles.optionRow}>
              <Text style={styles.optionCell}>A) {q.options.A}</Text>
              <Text style={styles.optionCell}>B) {q.options.B}</Text>
            </View>
            <View style={styles.optionRow}>
              <Text style={styles.optionCell}>C) {q.options.C}</Text>
              <Text style={styles.optionCell}>D) {q.options.D}</Text>
            </View>
          </View>
        </View>
      ))}
    </>
  );
}

export function QuestionPaperDocument({ paper, qs }: { paper: PDFPaperMeta; qs: PDFQuestion[] }) {
  const isWorksheet = paper.testType === "division" || paper.testType === "multiplication";
  const isReading = paper.testType === "reading";
  const subjectLabel =
    paper.subject === "gk" ? "GK" : paper.subject.charAt(0).toUpperCase() + paper.subject.slice(1);
  const complexityLabel = paper.complexity.charAt(0).toUpperCase() + paper.complexity.slice(1);
  const typeLabel =
    paper.testType === "olympiad" ? "Olympiad"
    : paper.testType === "division" ? "Long Division"
    : paper.testType === "multiplication" ? "Long Multiplication"
    : paper.testType === "reading" ? "Reading"
    : "Cognat";

  if (isReading) {
    return (
      <Document>
        <Page size="A4" style={styles.page}>
          <Text style={styles.passageTitle}>{paper.passageTitle ?? "Reading Passage"}</Text>
          {(paper.passageText ?? "").split("\n\n").map((para, i) => (
            <Text key={i} style={styles.passageParagraph}>{para}</Text>
          ))}
        </Page>

        <Page size="A4" style={styles.page}>
          <View style={styles.header}>
            <Text style={styles.title}>Comprehension Questions</Text>
            <View style={styles.meta}>
              <Text style={styles.metaItem}>Grade {paper.grade} — Reading Level {paper.readingLevel}</Text>
              <Text style={styles.metaItem}>Questions: {qs.length}</Text>
            </View>
          </View>
          <View style={styles.nameBox}>
            <Text>Name: ___________________________</Text>
            <Text>Score: _____ / {qs.length}</Text>
          </View>
          <MCQBlock qs={qs} />
        </Page>

        <Page size="A4" style={styles.page}>
          <Text style={styles.answerKeyTitle}>Answer Key</Text>
          <View style={styles.answerGrid}>
            {qs.map((q, i) => (
              <Text key={i} style={styles.answerItem}>{i + 1}. {q.answer}</Text>
            ))}
          </View>
        </Page>
      </Document>
    );
  }

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>
            Grade {paper.grade} {subjectLabel} — {typeLabel} Practice Paper
          </Text>
          <View style={styles.meta}>
            {!isWorksheet && <Text style={styles.metaItem}>Difficulty: {complexityLabel}</Text>}
            <Text style={styles.metaItem}>{isWorksheet ? "Problems" : "Questions"}: {qs.length}</Text>
            <Text style={styles.metaItem}>Date: {new Date(paper.createdAt).toLocaleDateString()}</Text>
          </View>
        </View>

        <View style={styles.nameBox}>
          <Text>Name: ___________________________</Text>
          <Text>Score: _____ / {qs.length}</Text>
          <Text>Time: _____ min</Text>
        </View>

        {isWorksheet ? (
          <View style={styles.worksheetGrid}>
            {qs.map((q, i) => (
              <View key={i} style={styles.worksheetCell}>
                <Text style={styles.worksheetLabel}>{i + 1}.</Text>
                {q.id !== undefined && (
                  <Image style={styles.worksheetImage} src={`/api/visuals/${q.id}`} />
                )}
              </View>
            ))}
          </View>
        ) : (
          <MCQBlock qs={qs} />
        )}
      </Page>

      <Page size="A4" style={styles.page}>
        <Text style={styles.answerKeyTitle}>Answer Key</Text>
        <View style={styles.answerGrid}>
          {qs.map((q, i) => (
            <Text key={i} style={styles.answerItem}>{i + 1}. {q.answer}</Text>
          ))}
        </View>
      </Page>
    </Document>
  );
}
