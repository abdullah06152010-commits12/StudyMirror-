import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

async function callAgent(apiKey: string, systemPrompt: string, userPrompt: string, tools?: any[], toolChoice?: any) {
  const body: any = {
    model: "openai/gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  };
  if (tools) { body.tools = tools; body.tool_choice = toolChoice; }
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    if (res.status === 429) throw { status: 429, message: "Rate limited. Please try again later." };
    if (res.status === 402) throw { status: 402, message: "Credits exhausted." };
    throw new Error(`OpenRouter error ${res.status}`);
  }
  return await res.json();
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { questionId, userAnswer, correctAnswer, questionText, conceptId, documentId } = await req.json();

    if (!questionId || !userAnswer || !correctAnswer || !questionText || !conceptId) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");
    if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY not configured");

    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
    let userId: string | null = null;
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: { user } } = await anonClient.auth.getUser(token);
      userId = user?.id || null;
    }

    // ===== TEACHING AGENT =====
    // Evaluates the answer and provides educational feedback
    const teachingResult = await callAgent(
      OPENROUTER_API_KEY,
      `You are the TEACHING AGENT in a multi-agent adaptive learning system.
Your role: Evaluate student answers and provide detailed, encouraging explanations.
You must:
1. Determine if the answer is correct (be lenient with minor spelling/phrasing for short answers)
2. Explain WHY the answer is right or wrong
3. Provide a helpful hint or memory aid
4. Rate the student's understanding level for this concept
5. Suggest what the student should focus on next`,
      `Question: ${questionText}
Correct Answer: ${correctAnswer}
Student's Answer: ${userAnswer}

Evaluate and teach.`,
      [{
        type: "function",
        function: {
          name: "evaluate_and_teach",
          description: "Evaluate answer and provide teaching feedback",
          parameters: {
            type: "object",
            properties: {
              correct: { type: "boolean" },
              explanation: { type: "string", description: "Detailed explanation" },
              hint: { type: "string", description: "Memory aid or study tip" },
              understanding_level: { type: "string", enum: ["poor", "partial", "good", "excellent"] },
              next_focus: { type: "string", description: "What to study next" },
            },
            required: ["correct", "explanation", "hint", "understanding_level", "next_focus"],
            additionalProperties: false,
          },
        },
      }],
      { type: "function", function: { name: "evaluate_and_teach" } }
    );

    const toolCall = teachingResult.choices?.[0]?.message?.tool_calls?.[0];
    let correct = false;
    let explanation = "Could not evaluate answer.";
    let hint = "";
    let understanding_level = "partial";
    let next_focus = "";

    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      correct = parsed.correct;
      explanation = parsed.explanation;
      hint = parsed.hint || "";
      understanding_level = parsed.understanding_level || "partial";
      next_focus = parsed.next_focus || "";
    }

    // Save quiz attempt and update score
    if (userId) {
      await supabase.from("quiz_attempts").insert({
        user_id: userId, question_id: questionId, user_answer: userAnswer, is_correct: correct,
      });

      // ===== PROGRESS AGENT =====
      // Dynamically adjusts scores based on performance patterns
      const { data: existing } = await supabase
        .from("user_concept_scores")
        .select("score, attempts")
        .eq("user_id", userId)
        .eq("concept_id", conceptId)
        .single();

      const currentScore = existing?.score ?? 50;
      const currentAttempts = existing?.attempts ?? 0;

      // Adaptive scoring: bigger changes early, smaller as attempts increase
      const baseDelta = correct ? 15 : -12;
      const dampening = Math.max(0.3, 1 - (currentAttempts * 0.05));
      const delta = Math.round(baseDelta * dampening);
      const newScore = Math.max(0, Math.min(100, currentScore + delta));

      if (existing) {
        await supabase.from("user_concept_scores")
          .update({ score: newScore, attempts: currentAttempts + 1 })
          .eq("user_id", userId).eq("concept_id", conceptId);
      } else {
        await supabase.from("user_concept_scores")
          .insert({ user_id: userId, concept_id: conceptId, score: newScore, attempts: 1 });
      }

      // Log Teaching Agent activity
      if (documentId) {
        await supabase.from("agent_logs").insert({
          user_id: userId, document_id: documentId,
          agent_name: "Teaching Agent", agent_role: "teaching",
          action: "Evaluated student answer",
          input_summary: `Q: ${questionText.substring(0, 80)}...`,
          output_summary: `${correct ? "Correct" : "Incorrect"} - Understanding: ${understanding_level}`,
          metadata: { correct, understanding_level, score_change: delta, new_score: newScore },
        });

        // Log Progress Agent activity
        await supabase.from("agent_logs").insert({
          user_id: userId, document_id: documentId,
          agent_name: "Progress Agent", agent_role: "progress",
          action: "Updated mastery score",
          input_summary: `Concept score: ${currentScore} → ${newScore}`,
          output_summary: `Adjusted by ${delta > 0 ? "+" : ""}${delta} (dampening: ${dampening.toFixed(2)})`,
          metadata: { old_score: currentScore, new_score: newScore, delta, dampening, attempts: currentAttempts + 1 },
        });
      }
    }

    return new Response(JSON.stringify({
      correct, explanation, hint, understanding_level, next_focus,
      agents: ["Teaching Agent", "Progress Agent"],
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    if (e?.status === 429 || e?.status === 402) {
      return new Response(JSON.stringify({ error: e.message }), {
        status: e.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    console.error("quiz-session error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
