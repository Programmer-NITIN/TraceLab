import { LAB_REGISTRY } from "@/lib/labs/registry";
import type { DifferentialExplanation, LabSlug, SimulationTrace } from "@/types/lab";
import type { MentorLanguage, MentorMode } from "./schema";

function selectContextualHint(slug: LabSlug, trace: SimulationTrace): { en: string; hi: string } {
  const step0 = trace.params;
  if (slug === "sorting") {
    if (step0.algorithm === "quick" && step0.pivotRule === "last-element") {
      return {
        en: "Watch what happens to Quick Sort partitions when the last element is already extreme — compare with Median-of-Three.",
        hi: "ध्यान दें कि जब अंतिम तत्व पहले से चरम पर हो तो Quick Sort विभाजन कैसे असंतुलित होता है — Median-of-Three से तुलना करें।",
      };
    }
    return {
      en: "Compare whether inner shifts/comparisons skip already-ordered elements or always scan the remaining subarray.",
      hi: "देखें कि क्या एल्गोरिद्म पहले से क्रमबद्ध हिस्से को छोड़ता है या हर बार शेष ऐरे की पूरी तुलना करता है।",
    };
  }
  if (slug === "searching") {
    return {
      en: "Inspect how far `mid` / `probe` sits relative to the remaining [low..high] window on uniform vs. skewed values.",
      hi: "जांचें कि `mid` / `probe` मान समान बनाम विषम (skewed) डेटा पर [low..high] सीमा को कितनी तेजी से छोटा करता है।",
    };
  }
  if (slug === "pathfinding") {
    return {
      en: "Notice edge weight multipliers (5× mud): unweighted searches minimize step count, while Dijkstra/A* minimize cumulative weight g(n).",
      hi: "5× कीचड़ (mud) भार पर ध्यान दें: भार-रहित खोज कदम गिनती है, जबकि Dijkstra/A* कुल पथ भार g(n) कम करते हैं।",
    };
  }
  if (slug === "recursion-dp") {
    return {
      en: "Count how many duplicate calls evaluate identical subproblem labels before storing or tabulating them.",
      hi: "गिनें कि एक ही उप-समस्या (subproblem) लेबल मेमो या तालिका के बिना कितनी बार दोबारा हल होता है।",
    };
  }
  if (slug === "trees") {
    return {
      en: "Watch node balance factors BF = h(L) - h(R): any subtree exceeding ±1 triggers an LL, RR, LR, or RL rotation.",
      hi: "संतुलन गुणांक BF = h(L) - h(R) देखें: ±1 से अधिक होते ही AVL ट्री LL, RR, LR या RL रोटेशन करता है।",
    };
  }
  return {
    en: "Track when older vs. least-recently-used pages get evicted across capacities — stack policies prevent Belady's Anomaly.",
    hi: "देखें कि क्षमता बढ़ने पर पुराना बनाम हालिया पेज कब बाहर होता है — स्टैक नीतियां बेलैडी विसंगति से बचाती हैं।",
  };
}

function answerCustomQuestion(input: {
  question?: string;
  trace: SimulationTrace;
  delta: DifferentialExplanation;
  stepIndex: number;
  language: MentorLanguage;
}): string {
  const { question, trace, delta, stepIndex, language } = input;
  const lab = LAB_REGISTRY[trace.slug];
  const frame = trace.frames[stepIndex];
  const lower = (question ?? "").toLowerCase();

  const matchingEq = lab.curriculum.explorationQuestions.find(
    (q) =>
      lower.split(/\s+/).some((w) => w.length >= 4 && q.question.toLowerCase().includes(w)) ||
      lower.split(/\s+/).some((w) => w.length >= 4 && q.modelAnswer.toLowerCase().includes(w)),
  );

  if (language === "hi") {
    const parts = [
      `आपके प्रश्न "${question ?? "विश्लेषण"}" पर आधारित सिमुलेशन विश्लेषण (${lab.shortTitle}, Step ${stepIndex}):`,
      `• वर्तमान स्थिति: ${frame?.narration ?? ""}`,
      `• जटिलता मॉडल: ${trace.complexitySummary.theoreticalLabel} | परिणाम: ${trace.finalOutcomeSummary}`,
    ];
    if (/why|reason|cause|change|difference|क्यों|अंतर|बदला/.test(lower) && delta.hasComparison) {
      parts.push(`• बदलाव का कारण: ${delta.causalExplanation}`);
    } else if (/invariant|rule|misconception|trap|नियम|भ्रांति/.test(lower)) {
      parts.push(`• मुख्य सिद्धांत: ${lab.curriculum.invariants[0] ?? ""}`);
    } else if (matchingEq) {
      parts.push(`• प्रासंगिक व्याख्या: ${matchingEq.modelAnswer}`);
    }
    return parts.join("\n");
  }

  const lines = [
    `Grounded Answer (${lab.shortTitle}, Step ${stepIndex}/${trace.frames.length - 1}):`,
    `• Active Step: ${frame?.narration ?? ""}`,
  ];
  if (matchingEq) {
    lines.push(`• Direct Mechanism: ${matchingEq.modelAnswer}`);
  } else if (/why|change|diff|better|faster|slower|worse/.test(lower) && delta.hasComparison) {
    lines.push(`• Causal Change Effect: ${delta.causalExplanation}`);
  } else if (/space|memory|stack|depth/.test(lower)) {
    lines.push(
      `• Auxiliary Space & Stack: ${trace.complexitySummary.spaceComplexity} (worst time: ${trace.complexitySummary.worstCase})`,
    );
  } else if (/invariant|rule|always|trap|wrong|misconception/.test(lower)) {
    lines.push(
      `• Key Invariant: ${lab.curriculum.invariants[0] ?? trace.complexitySummary.theoreticalLabel}`,
    );
  }
  lines.push(
    `• Verified Outcome: ${trace.complexitySummary.theoreticalLabel} — ${trace.finalOutcomeSummary}`,
  );
  return lines.join("\n");
}

export function buildDeterministicMentorReply(input: {
  trace: SimulationTrace;
  delta: DifferentialExplanation;
  stepIndex: number;
  mode: MentorMode;
  language: MentorLanguage;
  question?: string;
  predictionLocked?: boolean;
}): string {
  const { trace, delta, stepIndex, mode, language, question, predictionLocked = false } = input;
  const clampedIdx = Math.min(Math.max(0, stepIndex), Math.max(0, trace.frames.length - 1));
  const frame = trace.frames[clampedIdx];
  const lab = LAB_REGISTRY[trace.slug];
  const hint = selectContextualHint(trace.slug, trace);

  if (predictionLocked) {
    if (language === "hi") {
      if (mode === "misconception") {
        return `सामान्य भ्रांति (Hypothesis Shield सक्रिय): ${lab.curriculum.misconceptions[0] ?? ""}\n\nअनुमान लगाने से पहले इस सिद्धांत पर विचार करें: ${lab.curriculum.invariants[0] ?? ""}`;
      }
      if (mode === "real-world") {
        return `वास्तविक उपयोग: ${lab.curriculum.realWorldApplication}\n\n(पूर्ण मेट्रिक्स देखने के लिए Stage 1 में अपना अनुमान जाँचें।)`;
      }
      return `परिकल्पना संकेत (Hypothesis Shield सक्रिय — अंतिम परिणाम छिपाया गया है): ${hint.hi}`;
    }

    if (mode === "misconception") {
      return `Common Misconception (Hypothesis Shield active): ${lab.curriculum.misconceptions[0] ?? ""}\n\nConsider this invariant before locking in your prediction: ${lab.curriculum.invariants[0] ?? ""}`;
    }
    if (mode === "real-world") {
      return `Real-World CS Application: ${lab.curriculum.realWorldApplication}\n\n(Submit your Stage 1 prediction to reveal exact trace metrics.)`;
    }
    return `Pre-Run Hint (Hypothesis Shield active — final metrics withheld until you predict): ${hint.en}`;
  }

  if (language === "hi") {
    switch (mode) {
      case "explain-step":
        return `चरण ${clampedIdx}/${trace.frames.length - 1} (${frame?.phaseLabel ?? "Step"}): ${frame?.narration ?? trace.finalOutcomeSummary}\n\nमुख्य अंतर्दृष्टि: ${trace.insights[0] ?? ""}`;
      case "why-changed":
        return delta.hasComparison
          ? `बदलाव का कारण: ${delta.causalExplanation}\n\nविश्लेषण: ${delta.mechanisms.join(" ")}`
          : `बेसलाइन परिणाम: ${trace.finalOutcomeSummary} किसी भी पैरामीटर को बदलें ताकि मैं दो रन के अंतर की व्याख्या कर सकूँ।`;
      case "hint":
        return `संकेत (Hint): ${hint.hi} चुनौती लक्ष्य: ${lab.curriculum.challenge.hints[0]} (Step ${clampedIdx}: ${frame?.narration ?? ""})`;
      case "misconception":
        return `सामान्य भ्रांति (Misconception): ${lab.curriculum.misconceptions[0] ?? ""}\n\nसही सिद्धांत: ${lab.curriculum.invariants[0] ?? ""}`;
      case "real-world":
        return `वास्तविक उपयोग: ${lab.curriculum.realWorldApplication}\n\nवर्तमान सिमुलेशन सारांश: ${trace.finalOutcomeSummary}`;
      case "custom-question":
        return answerCustomQuestion({ question, trace, delta, stepIndex: clampedIdx, language });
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
      return `Guided Hint: ${hint.en} (Active Step ${clampedIdx}: ${frame?.narration ?? ""})`;
    case "misconception":
      return `Common Misconception: ${lab.curriculum.misconceptions[0] ?? ""}\n\nCore Invariant: ${lab.curriculum.invariants[0] ?? ""}`;
    case "real-world":
      return `Real-World CS Application: ${lab.curriculum.realWorldApplication}\n\nObserved Outcome: ${trace.finalOutcomeSummary}`;
    case "custom-question":
      return answerCustomQuestion({ question, trace, delta, stepIndex: clampedIdx, language });
  }
}
