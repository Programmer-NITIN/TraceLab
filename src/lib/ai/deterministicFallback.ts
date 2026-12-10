import { LAB_REGISTRY } from "@/lib/labs/registry";
import type { DifferentialExplanation, SimulationTrace } from "@/types/lab";
import type { MentorLanguage, MentorMode } from "./schema";

export function buildDeterministicMentorReply(input: {
  trace: SimulationTrace;
  delta: DifferentialExplanation;
  stepIndex: number;
  mode: MentorMode;
  language: MentorLanguage;
  question?: string;
}): string {
  const { trace, delta, stepIndex, mode, language, question } = input;
  const clampedIdx = Math.min(Math.max(0, stepIndex), Math.max(0, trace.frames.length - 1));
  const frame = trace.frames[clampedIdx];
  const lab = LAB_REGISTRY[trace.slug];

  if (language === "hi") {
    switch (mode) {
      case "explain-step":
        return `चरण ${clampedIdx}/${trace.frames.length - 1} (${frame?.phaseLabel ?? "Step"}): ${frame?.narration ?? trace.finalOutcomeSummary}\n\nमुख्य अंतर्दृष्टि: ${trace.insights[0] ?? ""}`;
      case "why-changed":
        return delta.hasComparison
          ? `बदलाव का कारण: ${delta.causalExplanation}\n\nविश्लेषण: ${delta.mechanisms.join(" ")}`
          : `बेसलाइन परिणाम: ${trace.finalOutcomeSummary} किसी भी पैरामीटर को बदलें ताकि मैं दो रन के अंतर की व्याख्या कर सकूँ।`;
      case "hint":
        return `संकेत (Hint): ${lab.curriculum.challenge.hints[0]} यदि आप अटक गए हैं, तो इस चरण के विवरण को देखें: ${frame?.narration ?? ""}`;
      case "misconception":
        return `सामान्य भ्रांति (Misconception): ${lab.curriculum.misconceptions[0] ?? ""}\n\nसही सिद्धांत: ${lab.curriculum.invariants[0] ?? ""}`;
      case "real-world":
        return `वास्तविक उपयोग: ${lab.curriculum.realWorldApplication}\n\nवर्तमान सिमुलेशन सारांश: ${trace.finalOutcomeSummary}`;
      case "custom-question":
        return `आपके प्रश्न "${question ?? "विश्लेषण"}" के लिए सिमुलेशन डेटा आधारित उत्तर:\n• वर्तमान स्थिति (Step ${clampedIdx}): ${frame?.narration ?? ""}\n• जटिलता: ${trace.complexitySummary.theoreticalLabel} (अंतिम परिणाम: ${trace.finalOutcomeSummary})`;
    }
  }

  switch (mode) {
    case "explain-step":
      return `Step ${clampedIdx} of ${trace.frames.length - 1} (${frame?.phaseLabel ?? "State"}): ${frame?.narration ?? trace.finalOutcomeSummary}\n\nKey takeaway: ${trace.insights[0] ?? ""}`;
    case "why-changed":
      return delta.hasComparison
        ? `${delta.headline}: ${delta.causalExplanation}\n\nMechanism: ${delta.mechanisms.join(" ")}`
        : `Baseline recorded (${trace.finalOutcomeSummary}). Change any variable (algorithm, input order, capacity, or tree mode) so I can explain why the metrics changed.`;
    case "hint":
      return `Guided Hint: ${lab.curriculum.challenge.hints[0]} Also check Step ${clampedIdx}: ${frame?.narration ?? ""}`;
    case "misconception":
      return `Common Misconception: ${lab.curriculum.misconceptions[0] ?? ""}\n\nCore Invariant: ${lab.curriculum.invariants[0] ?? ""}`;
    case "real-world":
      return `Real-World CS Application: ${lab.curriculum.realWorldApplication}\n\nObserved Outcome: ${trace.finalOutcomeSummary}`;
    case "custom-question":
      return `Grounded Answer (${lab.shortTitle}, Step ${clampedIdx}/${trace.frames.length - 1}):\n• Observed State: ${frame?.narration ?? ""}\n• Complexity & Summary: ${trace.complexitySummary.theoreticalLabel} — ${trace.finalOutcomeSummary}${delta.hasComparison ? `\n• Recent Change Effect: ${delta.causalExplanation}` : ""}`;
  }
}
