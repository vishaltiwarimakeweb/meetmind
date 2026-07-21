import { z } from "zod";
import { connectMongoose } from "@/lib/db/mongoose";
import { TranscriptModel } from "@/models/Transcript";
import { ReportModel } from "@/models/Report";
import { generateWithFallback } from "./providers";
import { embedAndStore } from "./embeddings";
import { notifyReportReady } from "@/lib/messaging/notifyReport";

const initialReportSchema = z.object({
  summary: z.string().describe("A concise bullet-point summary of what was discussed."),
  tasks: z.array(
    z.object({
      description: z.string(),
      status: z.enum(["pending", "completed"]),
    })
  ),
});

const INITIAL_SYSTEM_PROMPT = `You summarize meeting transcripts for a work team. Given a raw transcript,
write a concise bullet-point summary of what was discussed, then extract every task or action item that
was proposed. Mark a task "completed" only if the transcript explicitly says it was finished; otherwise
mark it "pending". Only use information present in the transcript — do not invent tasks or details.`;

const pendingTasksSchema = z.object({
  pendingTasksFromPrevious: z.array(
    z.object({
      description: z.string(),
      sinceDate: z.string().describe("ISO 8601 date this task was first raised."),
    })
  ),
});

const PENDING_TASKS_SYSTEM_PROMPT = `You compare a new meeting's report against the previous meeting's report
for the same team. Given the previous report's tasks (with their status and the date the previous report was
created) and the new meeting's summary and tasks, decide which tasks from the previous report are still
unfinished. A previous task counts as still pending unless the new meeting's summary or tasks explicitly say
it was completed. If there are no unfinished tasks, return an empty list.`;

export async function generateReportForTranscript(transcriptId: string) {
  await connectMongoose();

  const transcript = await TranscriptModel.findById(transcriptId);
  if (!transcript) {
    throw new Error(`Transcript ${transcriptId} not found.`);
  }

  const initial = await generateWithFallback({
    schema: initialReportSchema,
    system: INITIAL_SYSTEM_PROMPT,
    prompt: transcript.transcript,
  });

  const previousReport = await ReportModel.findOne({
    organizationId: transcript.organizationId,
  }).sort({ createdAt: -1 });

  let pendingTasksFromPrevious: { description: string; sinceDate: Date }[] = [];

  if (previousReport) {
    const pending = await generateWithFallback({
      schema: pendingTasksSchema,
      system: PENDING_TASKS_SYSTEM_PROMPT,
      prompt: JSON.stringify({
        previousReportCreatedAt: previousReport.createdAt,
        previousReportTasks: previousReport.tasks,
        previousReportPendingTasks: previousReport.pendingTasksFromPrevious,
        newSummary: initial.summary,
        newTasks: initial.tasks,
      }),
    });

    pendingTasksFromPrevious = pending.pendingTasksFromPrevious.map((task) => ({
      description: task.description,
      sinceDate: new Date(task.sinceDate),
    }));
  }

  const report = await ReportModel.create({
    transcriptId: transcript._id,
    organizationId: transcript.organizationId,
    summary: initial.summary,
    tasks: initial.tasks,
    pendingTasksFromPrevious,
  });

  try {
    const reportText = [
      initial.summary,
      ...initial.tasks.map((task) => `Task (${task.status}): ${task.description}`),
    ].join("\n");
    await embedAndStore({
      organizationId: transcript.organizationId.toString(),
      sourceType: "report",
      sourceId: report._id.toString(),
      text: reportText,
    });
  } catch (error) {
    // Non-fatal — the report still exists, it just won't be searchable by
    // the RAG assistant until this is retried.
    console.error(`Embedding failed for report ${report._id}:`, error);
  }

  await notifyReportReady(report);

  return report;
}
