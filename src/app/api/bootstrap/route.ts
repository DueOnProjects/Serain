import { NextResponse } from "next/server";
import { getWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getWorkspaceData();
  return NextResponse.json(data);
}
