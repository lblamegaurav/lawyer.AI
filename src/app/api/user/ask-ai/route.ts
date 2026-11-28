import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { formatGeminiError } from "@/lib/ai/gemini";
import {
  getClientAiConversation,
  listClientAiConversations,
  runClientAskAi,
} from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";
import { userAskAiSchema } from "@/lib/validation/user";

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const conversationId = request.nextUrl.searchParams.get("conversationId");
    const conversations = await listClientAiConversations(auth.user.id);

    if (conversationId && z.string().uuid().safeParse(conversationId).success) {
      const conv = await getClientAiConversation(auth.user.id, conversationId);
      return NextResponse.json({
        conversations,
        messages: conv?.messages ?? [],
      });
    }

    return NextResponse.json({ conversations, messages: [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load AI conversations." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = userAskAiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid prompt." },
        { status: 400 }
      );
    }

    const result = await runClientAskAi({
      clientUser: auth.user,
      ...parsed.data,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
