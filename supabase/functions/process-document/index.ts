import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as mammoth from "npm:mammoth@1.8.0";
import pdfParse from "npm:pdf-parse@1.1.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const isDocxFile = (fileType: string | undefined, filePath: string) =>
  fileType === DOCX_MIME_TYPE || filePath.toLowerCase().endsWith(".docx");

const normalizeLine = (line: string) =>
  line
    .replace(/\u0000/g, "")
    .replace(/\s+/g, " ")
    .trim();

const cleanOutlineLine = (line: string) =>
  normalizeLine(line)
    .replace(/\.{2,}\s*\d+\s*$/, "")
    .trim();

function extractDocumentOutline(textContent: string) {
  const lines = textContent
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter(Boolean);

  const outlineCandidates: string[] = [];
  let inContentsSection = false;
  let consecutiveNonMatches = 0;

  const tocPattern = /^((chapter|section|part)\s+\d+|[A-Z]?\d+(\.\d+){0,4}\s+.+|.+\.{2,}\s*\d+|[A-Z][A-Za-z0-9 ,:&()/'"-]{4,100}\s+\d{1,3})$/i;
  const headingPattern = /^((chapter|section|part)\s+\d+|[A-Z]?\d+(\.\d+){1,4}\s+.+|[A-Z][A-Za-z0-9 ,:&()/'"-]{6,90})$/i;

  for (const line of lines.slice(0, 220)) {
    if (/^(table of contents|contents|index)$/i.test(line)) {
      inContentsSection = true;
      consecutiveNonMatches = 0;
      continue;
    }

    if (inContentsSection) {
      if (tocPattern.test(line)) {
        outlineCandidates.push(cleanOutlineLine(line));
        consecutiveNonMatches = 0;
        continue;
      }

      consecutiveNonMatches += 1;
      if (outlineCandidates.length > 0 && consecutiveNonMatches >= 4) {
        break;
      }

      continue;
    }

    if (headingPattern.test(line) && line.length <= 100) {
      outlineCandidates.push(cleanOutlineLine(line));
    }
  }

  return [...new Set(outlineCandidates)].slice(0, 12);
}

async function extractPdfTextContent(arrayBuffer: ArrayBuffer) {
  const pdfData = await pdfParse(new Uint8Array(arrayBuffer));
  return pdfData.text.trim();
}

async function callAgent(apiKey: string, systemPrompt: string, userPrompt: string, tools?: any[], toolChoice?: any) {
  const body: any = {
    model: "openai/gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  };
  if (tools) {
    body.tools = tools;
    body.tool_choice = toolChoice;
  }
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter error ${res.status}: ${errText}`);
  }
  return await res.json();
}

async function logAgent(supabase: any, userId: string, documentId: string, agentName: string, agentRole: string, action: string, inputSummary: string, outputSummary: string, metadata: any = {}) {
  await supabase.from("agent_logs").insert({
    user_id: userId, document_id: documentId, agent_name: agentName,
    agent_role: agentRole, action, input_summary: inputSummary,
    output_summary: outputSummary, metadata,
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { documentId, filePath, fileType } = await req.json();
    if (!documentId || !filePath) {
      return new Response(JSON.stringify({ error: "Missing documentId or filePath" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");
    if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY not configured");

    // Get user_id from document
    const { data: docData } = await supabase.from("documents").select("user_id").eq("id", documentId).single();
    const userId = docData?.user_id;
    if (!userId) throw new Error("Document not found");

    // ===== AGENT 1: CONTENT EXTRACTION AGENT =====
    let textContent = "";
    if (fileType === "text/plain" || fileType === "text/markdown") {
      const { data, error } = await supabase.storage.from("study-materials").download(filePath);
      if (error) throw error;
      textContent = await data.text();
    } else if (isDocxFile(fileType, filePath)) {
      const { data, error } = await supabase.storage.from("study-materials").download(filePath);
      if (error) throw error;

      const arrayBuffer = await data.arrayBuffer();
      const extractionResult = await mammoth.extractRawText({ arrayBuffer });
      textContent = extractionResult.value.trim();
    } else if (fileType === "application/pdf") {
      const { data, error } = await supabase.storage.from("study-materials").download(filePath);
      if (error) throw error;
      const arrayBuffer = await data.arrayBuffer();
      try {
        textContent = await extractPdfTextContent(arrayBuffer);
      } catch (pdfError) {
        console.error("PDF extraction fallback:", pdfError);
        const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
        textContent = `[PDF extraction fallback - limited raw PDF payload]\n\n${base64.substring(0, 50000)}`;
      }
    } else if (fileType?.startsWith("image/")) {
      const { data, error } = await supabase.storage.from("study-materials").download(filePath);
      if (error) throw error;
      const arrayBuffer = await data.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      textContent = `[Image content - OCR and extract]\n\n${base64.substring(0, 50000)}`;
    }

    const documentOutline = extractDocumentOutline(textContent);
    const outlinePrompt = documentOutline.length > 0
      ? `Detected table of contents / section index:\n- ${documentOutline.join("\n- ")}`
      : "No clear table of contents or section index was detected.";

    if (!textContent) {
      await supabase.from("documents").update({ processing_status: "failed" }).eq("id", documentId);
      return new Response(JSON.stringify({ error: "Could not extract content" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await logAgent(supabase, userId, documentId, "Content Extractor", "extraction",
      "Extracted raw content from uploaded document", `File type: ${fileType}`,
      `Extracted ${textContent.length} characters`, { fileType, outline: documentOutline });

    // ===== AGENT 2: ASSESSMENT AGENT =====
    // Analyzes content and identifies key concepts with difficulty levels
    const assessmentResult = await callAgent(
      OPENROUTER_API_KEY,
      `You are the ASSESSMENT AGENT in a multi-agent adaptive learning system.
Your role: Analyze study material, identify key concepts, assess their complexity, and categorize difficulty levels.
You must extract concepts with accurate difficulty ratings based on cognitive complexity (Bloom's taxonomy).
- If a table of contents, index, or section outline is present, use it to identify the main concepts and their relationships.
- "easy": recall/understanding level
- "medium": application/analysis level  
- "hard": synthesis/evaluation level`,
      `Analyze this study material and extract key concepts with difficulty levels.\n\n${outlinePrompt}\n\nStudy material:\n${textContent.substring(0, 25000)}`,
      [{
        type: "function",
        function: {
          name: "extract_concepts",
          description: "Extract concepts with difficulty assessment",
          parameters: {
            type: "object",
            properties: {
              concepts: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    description: { type: "string" },
                    difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
                    prerequisites: { type: "array", items: { type: "string" } },
                    bloom_level: { type: "string", enum: ["remember", "understand", "apply", "analyze", "evaluate", "create"] },
                  },
                  required: ["name", "description", "difficulty", "prerequisites", "bloom_level"],
                  additionalProperties: false,
                },
              },
              subject_area: { type: "string" },
              overall_complexity: { type: "string", enum: ["beginner", "intermediate", "advanced"] },
            },
            required: ["concepts", "subject_area", "overall_complexity"],
            additionalProperties: false,
          },
        },
      }],
      { type: "function", function: { name: "extract_concepts" } }
    );

    const assessToolCall = assessmentResult.choices?.[0]?.message?.tool_calls?.[0];
    if (!assessToolCall?.function?.arguments) {
      await supabase.from("documents").update({ processing_status: "failed" }).eq("id", documentId);
      throw new Error("Assessment Agent failed to extract concepts");
    }

    const assessmentData = JSON.parse(assessToolCall.function.arguments);
    const { concepts, subject_area, overall_complexity } = assessmentData;

    await logAgent(supabase, userId, documentId, "Assessment Agent", "assessment",
      "Analyzed content and identified concepts", `Subject: ${subject_area}`,
      `Found ${concepts.length} concepts, complexity: ${overall_complexity}`,
      { subject_area, overall_complexity, concept_count: concepts.length });

    // Insert concepts
    const conceptMap: Record<string, string> = {};
    for (const concept of concepts) {
      const { data: inserted, error } = await supabase
        .from("concepts")
        .insert({ document_id: documentId, name: concept.name, description: concept.description })
        .select("id")
        .single();
      if (error) { console.error("Concept insert error:", error); continue; }
      conceptMap[concept.name] = inserted.id;
    }

    // ===== AGENT 3: CURRICULUM AGENT =====
    // Takes assessment output and generates a structured learning plan with questions
    const conceptSummary = concepts.map((c: any) => `${c.name} (${c.difficulty}, ${c.bloom_level})`).join(", ");

    const curriculumResult = await callAgent(
      OPENROUTER_API_KEY,
      `You are the CURRICULUM AGENT in a multi-agent adaptive learning system.
Your role: Take the concepts identified by the Assessment Agent and create a structured curriculum with quiz questions.
You receive: concept names, difficulties, bloom levels, and document structure hints.
You must:
1. Generate 2-3 questions per concept
2. Mix question types (multiple_choice and short_answer)
3. Assign difficulty levels matching or slightly above the concept difficulty
4. Create plausible distractors for multiple choice
5. Order questions from easiest to hardest within each concept
6. Questions should test understanding at the appropriate Bloom's taxonomy level
7. When the uploaded material has an index, contents page, or numbered sections, use that structure to cover the document in a sensible order`,
      `Create questions for these concepts from "${subject_area}".\n\n${outlinePrompt}\n\nConcepts: ${conceptSummary}\n\nSource excerpt:\n${textContent.substring(0, 12000)}\n\nGenerate a curriculum with questions ordered by difficulty and aligned to the section structure when possible.`,
      [{
        type: "function",
        function: {
          name: "create_curriculum",
          description: "Create structured curriculum with questions",
          parameters: {
            type: "object",
            properties: {
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    concept_name: { type: "string" },
                    question_text: { type: "string" },
                    question_type: { type: "string", enum: ["multiple_choice", "short_answer"] },
                    options: { type: "array", items: { type: "string" } },
                    correct_answer: { type: "string" },
                    difficulty_level: { type: "string", enum: ["easy", "medium", "hard"] },
                    bloom_level: { type: "string" },
                  },
                  required: ["concept_name", "question_text", "question_type", "correct_answer", "difficulty_level"],
                  additionalProperties: false,
                },
              },
              learning_sequence: {
                type: "array",
                items: { type: "string" },
                description: "Recommended order of concepts to study",
              },
            },
            required: ["questions", "learning_sequence"],
            additionalProperties: false,
          },
        },
      }],
      { type: "function", function: { name: "create_curriculum" } }
    );

    const currToolCall = curriculumResult.choices?.[0]?.message?.tool_calls?.[0];
    if (!currToolCall?.function?.arguments) {
      await supabase.from("documents").update({ processing_status: "failed" }).eq("id", documentId);
      throw new Error("Curriculum Agent failed");
    }

    const curriculumData = JSON.parse(currToolCall.function.arguments);
    const { questions, learning_sequence } = curriculumData;

    await logAgent(supabase, userId, documentId, "Curriculum Agent", "curriculum",
      "Generated curriculum and questions", `Input: ${concepts.length} concepts`,
      `Created ${questions.length} questions, sequence: ${learning_sequence.join(" → ")}`,
      { question_count: questions.length, learning_sequence });

    // Insert questions
    for (const q of questions) {
      const conceptId = conceptMap[q.concept_name];
      if (!conceptId) continue;
      await supabase.from("questions").insert({
        concept_id: conceptId,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options || null,
        correct_answer: q.correct_answer,
        difficulty_level: q.difficulty_level || "medium",
      });
    }

    // Create initial study plan
    await supabase.from("study_plans").insert({
      user_id: userId,
      document_id: documentId,
      plan: { learning_sequence, subject_area, overall_complexity, source_outline: documentOutline, concept_difficulties: concepts.map((c: any) => ({ name: c.name, difficulty: c.difficulty, bloom_level: c.bloom_level })) },
      difficulty_level: overall_complexity,
      focus_areas: learning_sequence,
    });

    // ===== AGENT 4: PROGRESS AGENT =====
    // Initializes tracking for the new content
    await logAgent(supabase, userId, documentId, "Progress Agent", "progress",
      "Initialized learning progress tracking",
      `Document processed with ${concepts.length} concepts`,
      `Ready to track mastery across ${concepts.length} concepts with adaptive difficulty`,
      { initial_scores: concepts.map((c: any) => ({ name: c.name, score: 50 })) });

    // Update document status
    await supabase.from("documents").update({ processing_status: "completed" }).eq("id", documentId);

    return new Response(JSON.stringify({
      success: true,
      agents_used: ["Content Extractor", "Assessment Agent", "Curriculum Agent", "Progress Agent"],
      conceptCount: concepts.length,
      questionCount: questions.length,
      subject_area,
      overall_complexity,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("process-document error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
