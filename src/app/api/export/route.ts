import { NextResponse } from "next/server";
import { getWorkspaceData } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getWorkspaceData();
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Serain",
    data,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="serain-backup-${new Date().toISOString().split("T")[0]}.json"`,
    },
  });
}
