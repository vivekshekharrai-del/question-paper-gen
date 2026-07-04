export interface WorksheetParams {
  operation: "division" | "multiplication";
  topDigits: number;
  bottomDigits: number;
  count: number;
}

export interface WorksheetProblem {
  question: string;
  answer: string;
  visual: Record<string, unknown>;
}

function randDigits(n: number): number {
  const min = n <= 1 ? 1 : Math.pow(10, n - 1);
  const max = Math.pow(10, n) - 1;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateWorksheet(params: WorksheetParams): WorksheetProblem[] {
  const { operation, topDigits, bottomDigits, count } = params;
  const seen = new Set<string>();
  const problems: WorksheetProblem[] = [];
  let attempts = 0;

  while (problems.length < count && attempts < count * 50) {
    attempts++;

    if (operation === "division") {
      const divisor = randDigits(bottomDigits);
      const dividend = randDigits(topDigits);
      const key = `${dividend}/${divisor}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const quotient = Math.floor(dividend / divisor);
      const remainder = dividend % divisor;
      problems.push({
        question: `${dividend} ÷ ${divisor}`,
        answer: remainder === 0 ? `${quotient}` : `${quotient} R ${remainder}`,
        visual: { type: "long_division", dividend, divisor },
      });
    } else {
      const a = randDigits(topDigits);
      const b = randDigits(bottomDigits);
      const key = `${a}x${b}`;
      if (seen.has(key)) continue;
      seen.add(key);

      problems.push({
        question: `${a} × ${b}`,
        answer: `${a * b}`,
        visual: { type: "long_multiplication", a, b },
      });
    }
  }

  return problems;
}
