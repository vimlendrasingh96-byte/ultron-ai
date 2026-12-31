import { NextResponse } from "next/server";
import { getSafeCapabilities } from "@/lib/env";
import type { HealthStatus } from "@/lib/types";

export async function GET() {
  const body: HealthStatus = {
    status: "online",
    assistant: "ULTRON",
    timestamp: new Date().toISOString(),
    capabilities: getSafeCapabilities(),
  };
  return NextResponse.json(body, {
    headers: { "Cache-Control": "no-store" },
  });
}
