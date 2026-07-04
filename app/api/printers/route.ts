import { NextResponse } from "next/server";
import { listPrinters } from "@/lib/print";

export async function GET() {
  try {
    const printers = await listPrinters();
    return NextResponse.json({ printers });
  } catch {
    return NextResponse.json({ printers: [] });
  }
}
