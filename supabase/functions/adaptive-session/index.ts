import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { documentId, action } = await req.json();
    if (!documentId) {
      return new Response(JSON.stringify({ error: "Missing documentId" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");
    if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from JWT
    const authHeader = req.headers.get("Authorization");
    const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
    let userId: string | null = null;
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: { user } } = await anonClient.auth.getUser(token);
      userId = user?.id || null;
    }
    if (!userId) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "get_adaptive_plan") {
      // ===== CURRICULUM AGENT: Generate adaptive study plan =====
      const { data: concepts } = await supabase
        .from("concepts").select("id, name, description")
        .eq("document_id", documentId);

      if (!concepts?.length) {
        return new Response(JSON.stringify({ error: "No concepts found" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: scores } = await supabase
        .from("user_concept_scores")
        .select("concept_id, score, attempts")
        .eq("user_id", userId)
        .in("concept_id", concepts.map(c => c.id));

      const scoreMap: Record<string, { score: number; attempts: number }> = {};
      scores?.forEach(s => { scoreMap[s.concept_id] = { score: s.score, attempts: s.attempts }; });

      const conceptsWithScores = concepts.map(c => ({
        ...c,
        score: scoreMap[c.id]?.score ?? 50,
        attempts: scoreMap[c.id]?.attempts ?? 0,
      }));

      // Curriculum Agent decides what to focus on
      const curriculumResult = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: `You are the CURRICULUM AGENT. Based on learner performance data, create an adaptive study plan.
Prioritize weak concepts but include mastered ones for reinforcement.
Consider: attempt count (more attempts = more practice needed), score trends, prerequisite relationships.`,
            },
            {
              role: "user",
              content: `Learner performance:\n${conceptsWithScores.map(c => `- ${c.name}: ${c.score}% (${c.attempts} attempts)`).join("\n")}\n\nCreate an adaptive plan.`,
            },
          ],
          tools: [{
            type: "function",
            function: {
              name: "create_adaptive_plan",
              description: "Create adaptive study plan",
              parameters: {
                type: "object",
                properties: {
                  focus_concepts: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        name: { type: "string" },
                        priority: { type: "string", enum: ["critical", "high", "medium", "low"] },
                        reason: { type: "string" },
                        question_count: { type: "number" },
                      },
                      required: ["name", "priority", "reason", "question_count"],
                      additionalProperties: false,
                    },
                  },
                  session_strategy: { type: "string" },
                  difficulty_recommendation: { type: "string", enum: ["easier", "same", "harder"] },
                  encouragement: { type: "string" },
                },
                required: ["focus_concepts", "session_strategy", "difficulty_recommendation", "encouragement"],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: "function", function: { name: "create_adaptive_plan" } },
        }),
      });

      if (!curriculumResult.ok) throw new Error("Curriculum Agent failed");
      const currData = await curriculumResult.json();
      const tc = currData.choices?.[0]?.message?.tool_calls?.[0];
      const plan = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : null;

      // Log agent activity
      await supabase.from("agent_logs").insert({
        user_id: userId, document_id: documentId,
        agent_name: "Curriculum Agent", agent_role: "curriculum",
        action: "Generated adaptive study plan",
        input_summary: `${conceptsWithScores.length} concepts analyzed`,
        output_summary: plan ? `Focus: ${plan.focus_concepts.map((f: any) => f.name).join(", ")}` : "Plan generated",
        metadata: plan || {},
      });

      return new Response(JSON.stringify({
        plan, concepts_with_scores: conceptsWithScores,
        agents: ["Curriculum Agent"],
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default: get session summary with progress agent analysis
    if (action === "session_summary") {
      const { data: recentAttempts } = await supabase
        .from("quiz_attempts")
        .select("*, questions(question_text, concept_id, concepts(name))")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      const { data: agentActivity } = await supabase
        .from("agent_logs")
        .select("*")
        .eq("user_id", userId)
        .eq("document_id", documentId)
        .order("created_at", { ascending: false })
        .limit(10);

      return new Response(JSON.stringify({
        recent_attempts: recentAttempts || [],
        agent_activity: agentActivity || [],
        agents: ["Progress Agent"],
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("adaptive-session error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
