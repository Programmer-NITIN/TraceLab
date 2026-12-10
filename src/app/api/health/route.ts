import { NextResponse } from "next/server";
import { ALL_LABS } from "@/lib/labs/registry";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    {
      status: "ok",
      service: "tracelab",
      labsCount: ALL_LABS.length,
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
