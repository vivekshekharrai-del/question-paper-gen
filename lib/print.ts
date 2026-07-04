import { exec } from "child_process";
import { promisify } from "util";
import { existsSync } from "fs";
import os from "os";

const execAsync = promisify(exec);

const SUMATRA_PATHS = [
  "C:\\Program Files\\SumatraPDF\\SumatraPDF.exe",
  "C:\\Program Files (x86)\\SumatraPDF\\SumatraPDF.exe",
  `${os.homedir()}\\AppData\\Local\\SumatraPDF\\SumatraPDF.exe`,
];

const EDGE_PATHS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
];

const ACROBAT_PATHS = [
  "C:\\Program Files\\Adobe\\Acrobat DC\\Acrobat\\Acrobat.exe",
  "C:\\Program Files (x86)\\Adobe\\Acrobat Reader DC\\Reader\\AcroRd32.exe",
  "C:\\Program Files\\Adobe\\Acrobat Reader DC\\Reader\\AcroRd32.exe",
];

function findExe(paths: string[]): string | null {
  return paths.find(existsSync) ?? null;
}

export async function printFile(filePath: string, requestedPrinter?: string): Promise<void> {
  const platform = os.platform();
  const printer = requestedPrinter ?? process.env.DEFAULT_PRINTER;

  if (platform === "win32") {
    // 1. SumatraPDF — best option for silent printing
    const sumatra = findExe(SUMATRA_PATHS);
    if (sumatra) {
      const printerArg = printer ? `-print-to "${printer}"` : "-print-to-default";
      await execAsync(`"${sumatra}" ${printerArg} -silent "${filePath}"`);
      return;
    }

    // 2. Adobe Acrobat / Reader — silent printing via /t flag
    const acrobat = findExe(ACROBAT_PATHS);
    if (acrobat) {
      const dest = printer ?? "";
      await execAsync(`"${acrobat}" /t "${filePath}" "${dest}"`);
      return;
    }

    throw new Error(
      "No PDF printing application found. Install SumatraPDF (free) from https://www.sumatrapdfreader.org to enable silent printing."
    );
  }

  // Linux / Raspberry Pi — CUPS
  const printerArg = printer ? `-d "${printer}"` : "";
  await execAsync(`lp ${printerArg} "${filePath}"`);
}

export async function listPrinters(): Promise<string[]> {
  const platform = os.platform();

  if (platform === "win32") {
    const { stdout } = await execAsync(
      `powershell -NonInteractive -Command "Get-Printer | Select-Object -ExpandProperty Name"`
    );
    return stdout.split("\n").map((l) => l.trim()).filter(Boolean);
  }

  const { stdout } = await execAsync("lpstat -a 2>/dev/null | awk '{print $1}'");
  return stdout.split("\n").map((l) => l.trim()).filter(Boolean);
}
