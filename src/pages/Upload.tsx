import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  FileText,
  Image,
  Loader2,
  Sparkles,
  Target,
  TrendingUp,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import AppShell from "@/components/app-shell";
import { getErrorMessage } from "@/lib/errors";

const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const ACCEPTED_TYPES = [
  "application/pdf",
  "text/plain",
  "text/markdown",
  "image/png",
  "image/jpeg",
  "image/webp",
  DOCX_MIME_TYPE,
];

const ACCEPTED_EXTENSIONS = [".pdf", ".txt", ".md", ".markdown", ".png", ".jpg", ".jpeg", ".webp", ".docx"];
const FILE_INPUT_ACCEPT = [...ACCEPTED_EXTENSIONS, ...ACCEPTED_TYPES].join(",");

const agentPipeline = [
  { name: "Content Extractor", desc: "Read and prepare the uploaded material." },
  { name: "Assessment Agent", desc: "Identify concepts and estimate difficulty." },
  { name: "Curriculum Agent", desc: "Generate questions and a study sequence." },
  { name: "Progress Agent", desc: "Prepare the progress layer for future sessions." },
];

const getFileExtension = (fileName: string) => {
  const match = /\.[^.]+$/.exec(fileName.toLowerCase());
  return match?.[0] ?? "";
};

const normalizeFileType = (file: File) => {
  const extension = getFileExtension(file.name);
  if (file.type) return file.type;

  switch (extension) {
    case ".txt":
      return "text/plain";
    case ".md":
    case ".markdown":
      return "text/markdown";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".pdf":
      return "application/pdf";
    case ".docx":
      return DOCX_MIME_TYPE;
    default:
      return file.type;
  }
};

const isAcceptedFile = (file: File) => {
  const normalizedType = normalizeFileType(file);
  return ACCEPTED_TYPES.includes(normalizedType) || ACCEPTED_EXTENSIONS.includes(getFileExtension(file.name));
};

const Upload = () => {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [activeAgent, setActiveAgent] = useState(-1);
  const navigate = useNavigate();
  const { toast } = useToast();

  const uploadReady = Boolean(file && title.trim());
  const fileSizeLabel = useMemo(() => (file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : null), [file]);

  const handleFile = useCallback(
    (incomingFile: File) => {
      if (!isAcceptedFile(incomingFile)) {
        toast({
          title: "Unsupported file",
          description: "Please upload a PDF, DOCX, image, or text file.",
          variant: "destructive",
        });
        return;
      }

      if (incomingFile.size > 20 * 1024 * 1024) {
        toast({ title: "File too large", description: "Max file size is 20MB.", variant: "destructive" });
        return;
      }

      setFile(incomingFile);
      if (!title) {
        setTitle(incomingFile.name.replace(/\.[^.]+$/, ""));
      }
    },
    [title, toast],
  );

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      setDragOver(false);
      const droppedFile = event.dataTransfer.files[0];
      if (droppedFile) {
        handleFile(droppedFile);
      }
    },
    [handleFile],
  );

  const handleUpload = async () => {
    if (!file || !title.trim()) return;

    setUploading(true);
    setActiveAgent(0);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const normalizedFileType = normalizeFileType(file);
      const filePath = `${user.id}/${Date.now()}_${file.name}`;
      const { error: storageError } = await supabase.storage.from("study-materials").upload(filePath, file);
      if (storageError) throw storageError;

      setActiveAgent(1);

      const { data: doc, error: dbError } = await supabase
        .from("documents")
        .insert({
          user_id: user.id,
          title: title.trim(),
          file_path: filePath,
          file_type: normalizedFileType,
          processing_status: "processing",
        })
        .select()
        .single();
      if (dbError) throw dbError;

      setActiveAgent(2);

      const { data: result, error: fnError } = await supabase.functions.invoke("process-document", {
        body: { documentId: doc.id, filePath, fileType: normalizedFileType },
      });

      setActiveAgent(3);
      await new Promise((resolve) => setTimeout(resolve, 450));

      if (fnError) {
        toast({
          title: "Upload complete, processing continues",
          description: "Your file is saved. Check the dashboard for processing updates.",
        });
      } else {
        toast({
          title: "Study set ready",
          description: `Prepared ${result.conceptCount} concepts and ${result.questionCount} questions.`,
        });
      }

      navigate("/dashboard");
    } catch (error: unknown) {
      toast({ title: "Upload failed", description: getErrorMessage(error), variant: "destructive" });
    } finally {
      setUploading(false);
      setActiveAgent(-1);
    }
  };

  return (
    <AppShell
      backHref="/dashboard"
      backLabel="Back to dashboard"
      title="Upload study material"
      description="Add notes, readings, or images and turn them into a cleaner study workflow with generated questions and progress tracking."
    >
      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="surface-strong rounded-[1.75rem] p-6 md:p-8">
          <div className="space-y-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="eyebrow">Step 1 of 2</div>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight">Prepare a clean upload</h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
                  Give the file a clear title so it is easy to find later on your dashboard and in your knowledge map.
                </p>
              </div>
              <div className="rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-3 text-sm">
                <p className="font-medium">Supported formats</p>
                <p className="mt-1 text-muted-foreground">PDF, DOCX, PNG, JPG, WEBP, TXT, and Markdown up to 20MB</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Study set title</Label>
              <Input
                id="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Biology Chapter 5 - Cell Division"
                className="h-12 rounded-2xl border-border/80 bg-background/80"
              />
            </div>

            <div
              onDrop={handleDrop}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onClick={() => document.getElementById("file-input")?.click()}
              className={`rounded-[1.75rem] border-2 border-dashed p-8 text-center transition md:p-12 ${
                dragOver
                  ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                  : "border-border/80 bg-background/70 hover:border-primary/40 hover:bg-secondary/70"
              }`}
            >
              <input
                id="file-input"
                type="file"
                className="hidden"
                accept={FILE_INPUT_ACCEPT}
                onChange={(event) => {
                  const selectedFile = event.target.files?.[0];
                  if (selectedFile) handleFile(selectedFile);
                }}
              />

              {file ? (
                <div className="flex flex-col items-center gap-4 md:flex-row md:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      {normalizeFileType(file).startsWith("image/") ? <Image className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
                    </div>
                    <div className="text-left">
                      <p className="text-lg font-semibold">{file.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{fileSizeLabel}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    className="rounded-2xl border-border/80 bg-background/80"
                    onClick={(event) => {
                      event.stopPropagation();
                      setFile(null);
                    }}
                  >
                    <X className="h-4 w-4" />
                    Remove file
                  </Button>
                </div>
              ) : (
                <>
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <UploadIcon className="h-7 w-7" />
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold tracking-tight">Drop a file here or click to browse</h3>
                  <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted-foreground">
                    Keep each upload focused on one topic or chapter so your sessions and knowledge map stay easy to use.
                  </p>
                </>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {[
                "Use a clear title so you can find it later.",
                "Smaller, topic-specific uploads create better study sessions.",
                "Images work best when the text is readable and uncluttered.",
              ].map((tip) => (
                <div key={tip} className="surface rounded-[1.35rem] p-4 text-sm leading-6 text-muted-foreground">
                  {tip}
                </div>
              ))}
            </div>

            <Button onClick={handleUpload} disabled={!uploadReady || uploading} className="h-12 w-full rounded-2xl text-sm font-semibold">
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {activeAgent >= 0 ? `${agentPipeline[activeAgent]?.name} in progress...` : "Preparing upload..."}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Upload and build study set
                </>
              )}
            </Button>
          </div>
        </motion.section>

        <motion.aside initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="space-y-5">
          <section className="surface rounded-[1.75rem] p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight">What happens next</h2>
                <p className="text-sm text-muted-foreground">Step 2 of 2 after your upload begins</p>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {agentPipeline.map((agent, index) => {
                const isActive = index === activeAgent;
                const isComplete = index < activeAgent;

                return (
                  <div
                    key={agent.name}
                    className={`rounded-[1.35rem] border p-4 transition ${
                      isActive
                        ? "border-primary/50 bg-primary/5"
                        : isComplete
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-border/70 bg-background/70"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-2xl ${
                          isComplete
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                            : isActive
                              ? "bg-primary/10 text-primary"
                              : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {isComplete ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : isActive ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <span className="text-sm font-semibold">{index + 1}</span>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{agent.name}</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">{agent.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="surface rounded-[1.75rem] p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Upload checklist</h2>
                <p className="text-sm text-muted-foreground">Keep the process predictable</p>
              </div>
            </div>

            <ul className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground">
              <li>{uploadReady ? "Ready to upload." : "Add a title and file to enable the upload button."}</li>
              <li>Keep file sizes under 20MB to avoid failed uploads.</li>
              <li>Use one chapter or one topic per upload for cleaner progress tracking.</li>
              <li>
                You will return to the dashboard after the upload so you can see processing status and open the session
                when it is ready.
              </li>
            </ul>

            <Link to="/dashboard" className="mt-6 inline-flex text-sm font-semibold text-primary transition hover:text-primary/80">
              View your dashboard
            </Link>
          </section>
        </motion.aside>
      </div>
    </AppShell>
  );
};

export default Upload;
