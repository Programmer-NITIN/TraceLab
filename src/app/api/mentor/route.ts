import type { NextResponse } from "next/server";
import { handleMentorPost } from "@/lib/ai/mentorHandler";

export async function POST(request: Request): Promise<NextResponse> {
  return handleMentorPost(request);
}
