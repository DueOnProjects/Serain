import React from "react";
import { getWorkspaceData } from "@/lib/workspace";
import { SerainApp } from "@/components/SerainApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await getWorkspaceData();
  return <SerainApp initialData={initialData} />;
}
