import {
  ProjectCategory,
  Rule,
  RequirementClassification,
  EvidenceSpan,
  AmbiguityLevel,
  RuleId,
  RuleMatchContext,
  RuleMatch,
} from "@/types";

function span(text: string, start: number, source = "client request"): EvidenceSpan {
  return { text, start, end: start + text.length, source };
}

function findAll(input: string, pattern: RegExp): { match: string; index: number }[] {
  const results: { match: string; index: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(input)) !== null) {
    results.push({ match: m[0], index: m.index });
    if (m.index === pattern.lastIndex) pattern.lastIndex++;
  }
  return results;
}

function negatedNear(input: string, keyword: string, window = 80): boolean {
  const kw = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `\\b(negate|no|not|without|don't|do not|cannot|can't|never|exclude|exclude)\\b.{0,${window}}\\b${kw}(s)?\\b|\\b${kw}(s)?\\b.{0,${window}}\\b(negate|no|not|without|don't|do not|cannot|can't|never|exclude|exclude)\\b`,
    "gi",
  );
  return re.test(input);
}

const AMBIGUOUS_TERMS = [
  "modern", "simple", "fast", "secure", "cheap", "affordable", "asap", "soon",
  "user-friendly", "professional", "scalable", "high performance",
];

const UNCERTAINTY_TERMS = [
  "maybe", "possibly", "if needed", "later", "eventually", "preferably",
  "we might", "considering", "not sure", "in the future",
];

function detectAmbiguity(input: string, start: number, end: number): AmbiguityLevel {
  const context = input.slice(Math.max(0, start - 40), Math.min(input.length, end + 40)).toLowerCase();
  const uncertain = UNCERTAINTY_TERMS.some((t) => context.includes(t.toLowerCase()));
  const ambiguous = AMBIGUOUS_TERMS.some((t) => context.includes(t.toLowerCase()));
  if (uncertain) return "high";
  if (ambiguous) return "medium";
  return "low";
}

function clauseContext(clauseText: string): { negated: boolean; futureIntention: boolean; optional: boolean; conditional: boolean } {
  const low = clauseText.toLowerCase();
  // Polite questions ("could you also include a map?") are requests, not optional ideas.
  const politeRequest = /\b(could|can|would) you\b/.test(low);
  return {
    negated: /\b(no|not|without|don't|do not|cannot|can't|never|exclude|don['’]t)\b/.test(low),
    futureIntention: /\b(later|eventually|in the future|down the line|at some point|someday)\b/.test(low),
    optional: !politeRequest && /\b(maybe|possibly|if needed|perhaps|considering|might|could|optionally)\b/.test(low),
    conditional: /\b(if|when|once|after|provided that|assuming|contingent on)\b/.test(low),
  };
}

function classifyClause(ctx: { negated: boolean; futureIntention: boolean; optional: boolean; conditional: boolean }, isExplicit: boolean): RequirementClassification {
  if (ctx.negated) return "MISSING";
  if (ctx.futureIntention || ctx.optional || ctx.conditional) return "UNCLEAR";
  return isExplicit ? "CONFIRMED" : "UNCLEAR";
}

function capitalizeFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function stripLead(s: string): string {
  return s.replace(/^(the|a|an|our|my|its|client|we|they)\s+/i, "").trim();
}

interface Clause {
  text: string;
  start: number;
  end: number;
}

function segmentSentences(input: string): Clause[] {
  const out: Clause[] = [];
  let curStart = 0;
  let buf = "";
  for (let i = 0; i < input.length; i++) {
    buf += input[i];
    if (/[.!?]/.test(input[i]) && (i + 1 === input.length || /\s/.test(input[i + 1]))) {
      const t = buf.trim();
      if (t) out.push({ text: t, start: curStart, end: i + 1 });
      buf = "";
      curStart = i + 1;
    }
  }
  const t = buf.trim();
  if (t) out.push({ text: t, start: curStart, end: input.length });
  return out;
}

function splitOnConjunctions(text: string): string[] {
  const parts: string[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = /\b(and|but|or)\b/gi;
  const verbRe = /\b(build|create|make|design|develop|need|want|require|launch|show|provide|include|add|send|get|have|is|are|must|should|can|could|will|would)\b/i;
  while ((m = re.exec(text)) !== null) {
    const before = text.slice(last, m.index).trim();
    const afterFirst = text.slice(m.index + m[0].length).trim().split(/\s+/)[0] ?? "";
    const startsNewClause = /^[A-Z]/.test(afterFirst) || verbRe.test(afterFirst);
    if (before && startsNewClause) {
      parts.push(before);
      last = m.index + m[0].length;
    }
  }
  const after = text.slice(last).trim();
  if (after) parts.push(after);
  return parts.length > 1 ? parts : [text];
}

function segmentClauses(input: string): Clause[] {
  const sentences = segmentSentences(input);
  const clauses: Clause[] = [];
  for (const s of sentences) {
    const parts = splitOnConjunctions(s.text);
    let pos = 0;
    for (const p of parts) {
      const idx = s.text.indexOf(p, pos);
      if (idx === -1) continue;
      clauses.push({ text: p, start: s.start + idx, end: s.start + idx + p.length });
      pos = idx + p.length;
    }
  }
  return clauses;
}

function rule(
  id: RuleId,
  category: ProjectCategory | "all",
  matchFn: (input: string, ctx: RuleMatchContext) => RuleMatch[],
  overrides: Partial<Rule> = {},
): Rule {
  return {
    id,
    category,
    match: matchFn,
    impacts: [],
    questionTemplate: "",
    questionType: "text",
    questionOptions: [],
    essential: false,
    explanation: "",
    decisionId: null,
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/* Shared extractors                                                  */
/* ------------------------------------------------------------------ */

const DESCRIPTOR_STOPWORDS = new Set([
  "a", "an", "the", "my", "our", "your", "their", "this", "that", "these", "those",
  "i", "we", "you", "they", "it", "is", "are", "was", "were", "be", "to", "for",
  "of", "with", "and", "or", "but", "in", "on", "at", "by", "from", "as", "into",
  "need", "needs", "want", "wants", "build", "create", "make", "design", "develop",
  "require", "launch", "set", "up", "show", "provide", "include", "also", "please",
  "can", "should", "must", "will", "would", "like", "just", "some", "simple",
]);

function extractDescriptor(clauseText: string, nounIndex: number): string {
  const before = clauseText.slice(0, nounIndex).trim();
  if (!before) return "";
  const words = before
    .split(/[^A-Za-z0-9-]+/)
    .filter((w) => w.length > 1 && !DESCRIPTOR_STOPWORDS.has(w.toLowerCase()));
  return words.slice(-3).join(" ").trim();
}

function immediateDescriptor(clauseText: string, nounIndex: number): string {
  const before = clauseText.slice(0, nounIndex).trimEnd();
  const m = before.match(/([A-Za-z0-9-]+)$/);
  if (!m) return "";
  const word = m[1].toLowerCase();
  return DESCRIPTOR_STOPWORDS.has(word) ? "" : word;
}

function extractDeliverable(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const verbRe = /\b(build|create|make|design|develop|need|want|require|launch|set up|show|provide|include)\b/i;
  const nounRe = /\b(website|application|page|site|portal|app|system|platform|form|store|dashboard|management|services|pricing|prices|booking)(?:\s+(page|site|system|platform|form|store))?\b/gi;
  const strongNounRe = /\b(website|web app|application|portal|platform|store|dashboard|system|app|page|site|management|form)\b/i;
  for (const clause of clauses) {
    const hasVerb = verbRe.test(clause.text);
    const allNounMatches = findAll(clause.text, nounRe);
    if (allNounMatches.length === 0) continue;
    // When no verb is present, only accept strong deliverable nouns (e.g. "Property listing website.")
    const nounMatches = hasVerb
      ? allNounMatches
      : allNounMatches.filter((nm) => strongNounRe.test(nm.match));
    if (nounMatches.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    for (const nm of nounMatches) {
      const object = capitalizeFirst(stripLead(nm.match));
      const descriptor = extractDescriptor(clause.text, nm.index);
      const described = descriptor
        ? `${descriptor.toLowerCase()} ${object.toLowerCase()}`
        : object.toLowerCase();
      // Qualify generic nouns ("page", "form") with the immediately preceding word so
      // a list of pages/forms becomes distinct requirements instead of collapsing.
      const prevWord = immediateDescriptor(clause.text, nm.index);
      const qualify = prevWord && /\b(page|form)\b/i.test(nm.match);
      const title = qualify ? capitalizeFirst(`${prevWord} ${object}`) : object;
      matches.push({
        ruleId: "req.deliverable",
        decisionId: "dec.deliverable",
        semanticDecisionKey: "deliverable.primary",
        title,
        description: `A ${described} is explicitly requested in the client brief.`,
        type: "deliverable",
        category: "DELIVERABLE",
        evidence: [span(nm.match, nm.index)],
        classification: classifyClause(cCtx, true),
        essential: true,
        ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
        isNegated: cCtx.negated,
        isFutureIntention: cCtx.futureIntention,
        isOptional: cCtx.optional,
        isConditional: cCtx.conditional,
      });
    }
  }
  return matches;
}

function extractFeature(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const featureRe = /\b(orders?|deliveries|favourites|wishlist|products|timetable|timetables|directions|map|maps|postcode|postcodes|quote|quotes|estimate|attendance|marks|grades|order history|enquiry|enquiries|menu|menus|location|locations|opening hours|hours|gallery|galleries|catalog|catalogs|catalogue|cart|checkout|search|listing|listings|profile|profiles|calendar|blog|review|reviews|rating|ratings|schedule|schedules|records?|tracking|alerts?|reports?|packages?|plans?|enrollment|registration|reservations?|takeout|ordering|sign-in|sign up|signup|login|log in|testimonials?|case studies|faq|about us|newsletter|barcode scanning|supplier management|payment processing|rsvp|volunteer sign-up|ticket purchase|attendee management|email confirmations|destination listings|hotel booking|flight search|property search|agent profiles|member sign-in|class schedule|membership plans|student enrollment|progress tracking|instructor dashboard|course catalog|event calendar|event creation|rsvp management|order tracking|guest checkout|registered accounts|shopping cart)\b/gi;
  for (const clause of clauses) {
    const found = findAll(clause.text, featureRe);
    if (found.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    for (const fm of found) {
      const title = capitalizeFirst(fm.match);
      const descriptor = extractDescriptor(clause.text, fm.index);
      const described = descriptor ? `${descriptor.toLowerCase()} ${fm.match.toLowerCase()}` : fm.match;
      matches.push({
        ruleId: "req.feature",
        decisionId: "dec.feature",
        semanticDecisionKey: "feature.general",
        title,
        description: `A feature was mentioned: "${described}"`,
        type: "feature",
        category: "FEATURE",
        evidence: [span(fm.match, fm.index)],
        classification: classifyClause(cCtx, true),
        essential: false,
        ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
        isNegated: cCtx.negated,
        isFutureIntention: cCtx.futureIntention,
        isOptional: cCtx.optional,
        isConditional: cCtx.conditional,
      });
    }
  }
  return matches;
}

function extractContentOwnership(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const triggerRe = /\b(photo|image|content|picture|text|copy|send|provide|supply)\b/i;
  const subjectRe = /\b(I|we|client|customer|you)\b/gi;
  for (const clause of clauses) {
    if (!triggerRe.test(clause.text)) continue;
    const cCtx = clauseContext(clause.text);
    const subjectMatch = findAll(clause.text, subjectRe);
    const rawSubject = subjectMatch.length ? subjectMatch[0].match : "Client";
    const subject = /^(I|we)$/i.test(rawSubject) ? "Client" : capitalizeFirst(rawSubject);
    const objectMatch = findAll(clause.text, /\b(photo|image|content|picture|text|copy)(s)?\b/gi);
    const object = objectMatch.length ? capitalizeFirst(objectMatch[0].match.replace(/s$/, "")) : "content";
    const title = `${subject} will provide ${object.toLowerCase()}`;
    matches.push({
      ruleId: "req.content",
      decisionId: "dec.content",
      semanticDecisionKey: "content.owner",
      title,
      description: `Client content responsibility mentioned: "${clause.text}"`,
      type: "content-ownership",
      category: "RESPONSIBILITY",
      evidence: [span(clause.text, clause.start)],
      classification: classifyClause(cCtx, true),
      essential: false,
      ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
      isNegated: cCtx.negated,
      isFutureIntention: cCtx.futureIntention,
      isOptional: cCtx.optional,
      isConditional: cCtx.conditional,
    });
  }
  return matches;
}

function extractDesign(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const re = /\b(modern|simple|professional|user-friendly|scalable|high performance|design|style|look|feel)\b/gi;
  for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    matches.push({
      ruleId: "req.design",
      decisionId: "dec.design",
      semanticDecisionKey: "design.reference",
      title: `Design style: ${capitalizeFirst(m[0].match)}`,
      description: `A design preference was mentioned: "${m[0].match}"`,
      type: "design",
      category: "NON_FUNCTIONAL",
      evidence: [span(m[0].match, m[0].index)],
      classification: classifyClause(cCtx, false),
      essential: false,
      ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
      isNegated: cCtx.negated,
      isFutureIntention: cCtx.futureIntention,
      isOptional: cCtx.optional,
      isConditional: cCtx.conditional,
    });
  }
  return matches;
}

function extractDeadline(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const re = /\b(ASAP|soon|by [A-Z][a-z]+ \d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?|by \d{1,2} [A-Z][a-z]+(?:\s+\d{4})?|in \d+ (day|week|month)s?|deadline|live|launch|urgent|immediately)\b/gi;
  for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    const isSpecific = /\d{4}|January|February|March|April|May|June|July|August|September|October|November|December/.test(m[0].match);
    matches.push({
      ruleId: "req.deadline",
      decisionId: "dec.deadline",
      semanticDecisionKey: "delivery.deadline",
      title: "Launch deadline",
      description: `A delivery constraint was mentioned: "${m[0].match}"`,
      type: "deadline",
      category: "CONSTRAINT",
      evidence: [span(m[0].match, m[0].index)],
      classification: isSpecific ? "CONFIRMED" : "UNCLEAR",
      essential: true,
      ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
      isNegated: false,
      isFutureIntention: cCtx.futureIntention,
      isOptional: false,
      isConditional: cCtx.conditional,
    });
  }
  return matches;
}

function extractPayment(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const re = /\b(payment|payments|deposit|deposits|pay|checkout|transaction)\b/gi;
  for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    const isNegated = negatedNear(input, m[0].match);
    matches.push({
      ruleId: "req.payment",
      decisionId: "dec.payment",
      semanticDecisionKey: "payment.method",
      title: capitalizeFirst(m[0].match),
      description: `Payment functionality mentioned: "${m[0].match}"`,
      type: "payments",
      category: "FEATURE",
      evidence: [span(m[0].match, m[0].index)],
      classification: cCtx.negated || isNegated ? "MISSING" : "UNCLEAR",
      essential: false,
      ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
      isNegated: cCtx.negated || isNegated,
      isFutureIntention: cCtx.futureIntention,
      isOptional: cCtx.optional,
      isConditional: cCtx.conditional,
    });
  }
  return matches;
}

function extractAuthentication(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const re = /\b(login|logins|account|accounts|sign[- ]in|authentication|signup|register)\b/gi;
  for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    matches.push({
      ruleId: "req.authentication",
      decisionId: "dec.authentication",
      semanticDecisionKey: "authentication.method",
      title: `Authentication: ${capitalizeFirst(m[0].match)}`,
      description: `User authentication mentioned: "${m[0].match}"`,
      type: "authentication",
      category: "FEATURE",
      evidence: [span(m[0].match, m[0].index)],
      classification: classifyClause(cCtx, false),
      essential: false,
      ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
      isNegated: cCtx.negated,
      isFutureIntention: cCtx.futureIntention,
      isOptional: cCtx.optional,
      isConditional: cCtx.conditional,
    });
  }
  return matches;
}

function extractExclusion(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const re = /\b(we don['’]t|we do not|no |without|not need|exclude|exclude)\b[^.]{0,80}/gi;
  for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    const seg = m[0].match.trim();
    const inner = /\b(payment|payments|booking|bookings|login|logins|account|accounts|delivery|hosting|maintenance)\b/i;
    if (!inner.test(seg)) continue;
    const key = (inner.exec(seg)?.[0] || "functionality").replace(/s$/, "");
    matches.push({
      ruleId: "req.exclusion",
      decisionId: "dec.exclusion",
      semanticDecisionKey: `exclusion.${key}`,
      title: `Excluded: ${capitalizeFirst(key)}`,
      description: `Functionality explicitly excluded: "${seg}"`,
      type: "exclusion",
      category: "EXCLUSION",
      evidence: [span(seg, m[0].index)],
      classification: "MISSING",
      essential: false,
      ambiguityLevel: "low",
      isNegated: true,
      isFutureIntention: false,
      isOptional: false,
      isConditional: false,
    });
  }
  return matches;
}

/* ------------------------------------------------------------------ */
/* Category-specific extractors                                       */
/* ------------------------------------------------------------------ */

function extractBooking(input: string, clauses: Clause[]): RuleMatch[] {
const matches: RuleMatch[] = [];
const re = /\b(book|booking|appointment|reserve|reservation|slot|schedule)\b/gi;
const BOOKING_TITLE_MAP: Record<string, string> = {
  book: "Booking",
  booking: "Booking",
  appointment: "Appointment",
  reserve: "Reservation",
  reservation: "Reservation",
  slot: "Booking slot",
  schedule: "Schedule",
};
for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    const ctxLow = clause.text.toLowerCase();
    const isAuto = /\b(automatic|auto[-]?confirm|instant|self-serve|online booking)\b/.test(ctxLow);
    const isManual = /\b(manual|staff|approve|approval|by phone|by email|receptionist)\b/.test(ctxLow);
    let classification: RequirementClassification = "MISSING";
    if (cCtx.negated) classification = "MISSING";
    else if (isAuto || isManual) classification = "CONFIRMED";
    else if (cCtx.optional || cCtx.futureIntention) classification = "UNCLEAR";
    else classification = "MISSING";
    matches.push({
      ruleId: "req.booking",
      decisionId: "dec.booking",
      semanticDecisionKey: "booking.method",
      title: BOOKING_TITLE_MAP[m[0].match.toLowerCase()] ?? capitalizeFirst(m[0].match),
      description: `Booking functionality mentioned: "${m[0].match}"`,
      type: "feature",
      category: "FEATURE",
      evidence: [span(m[0].match, m[0].index)],
      classification,
      essential: true,
      ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
      isNegated: cCtx.negated,
      isFutureIntention: cCtx.futureIntention,
      isOptional: cCtx.optional,
      isConditional: cCtx.conditional,
    });
  }
  return matches;
}

function extractContactForm(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const re = /\b(contact|enquiry|inquiry|message|form)\b/gi;
  for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    const cCtx = clauseContext(clause.text);
    matches.push({
      ruleId: "req.contact.form",
      decisionId: "dec.contact.recipient",
      semanticDecisionKey: "contact.submissionDestination",
      title: "Contact form",
      description: "A contact or enquiry form is requested.",
      type: "feature",
      category: "FEATURE",
      evidence: [span(m[0].match, m[0].index)],
      classification: classifyClause(cCtx, true),
      essential: true,
      ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
      isNegated: cCtx.negated,
      isFutureIntention: cCtx.futureIntention,
      isOptional: cCtx.optional,
      isConditional: cCtx.conditional,
    });
  }
  return matches;
}

function extractConditional(input: string, clauses: Clause[]): RuleMatch[] {
  const matches: RuleMatch[] = [];
  const re = /\b(if needed|if|when|provided that|assuming|contingent on)\b/gi;
  for (const clause of clauses) {
    const m = findAll(clause.text, re);
    if (m.length === 0) continue;
    matches.push({
      ruleId: "req.conditional",
      decisionId: "dec.conditional",
      semanticDecisionKey: "feature.conditional",
      title: `Conditional: ${capitalizeFirst(m[0].match)}`,
      description: `Conditional functionality mentioned: "${m[0].match}"`,
      type: "feature",
      category: "FEATURE",
      evidence: [span(m[0].match, m[0].index)],
      classification: "UNCLEAR",
      essential: false,
      ambiguityLevel: "medium",
      isNegated: false,
      isFutureIntention: false,
      isOptional: true,
      isConditional: true,
    });
  }
  return matches;
}

/* ------------------------------------------------------------------ */
/* Rule assembly                                                      */
/* ------------------------------------------------------------------ */

function categoryRules(category: ProjectCategory): Rule[] {
  const isCat = (c: ProjectCategory | "all") => c === "all" || c === category;

  return [
    rule("req.deliverable", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractDeliverable(input, clauses);
    }, {
      impacts: [{ dimension: "Development effort", level: "MEDIUM" }],
      questionTemplate: "What is the primary deliverable for this project?",
      questionType: "single-choice",
      questionOptions: ["Website", "Landing page", "Web application", "Other"],
      essential: true,
      explanation: "The client request names the primary deliverable to be built.",
      decisionId: "dec.deliverable",
    }),

    rule("req.feature", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractFeature(input, clauses);
    }, {
      impacts: [{ dimension: "Development effort", level: "LOW" }],
      questionTemplate: "Are there specific features or content sections required?",
      questionType: "text",
      questionOptions: [],
      essential: false,
      explanation: "Lists features or content sections the client expects.",
      decisionId: "dec.feature",
    }),
    rule("req.content", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractContentOwnership(input, clauses);
    }, {
      impacts: [{ dimension: "Development effort", level: "LOW" }],
      questionTemplate: "Who is responsible for providing project content (text, images)?",
      questionType: "single-choice",
      questionOptions: ["Client", "Developer", "Shared"],
      essential: false,
      explanation: "Content ownership affects the developer responsibility boundary.",
      decisionId: "dec.content",
    }),

    rule("req.design", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractDesign(input, clauses);
    }, {
      impacts: [{ dimension: "Development effort", level: "LOW" }],
      questionTemplate: "Are there specific design references or brand guidelines to follow?",
      questionType: "text",
      questionOptions: [],
      essential: false,
      explanation: "Vague design terms require clarification before implementation.",
      decisionId: "dec.design",
    }),

    rule("req.deadline", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractDeadline(input, clauses);
    }, {
      impacts: [{ dimension: "Timeline", level: "MEDIUM" }],
      questionTemplate: "What is the target delivery date for this project?",
      questionType: "date",
      questionOptions: [],
      essential: true,
      explanation: "A deadline shapes scheduling and scope prioritisation.",
      decisionId: "dec.deadline",
    }),

    rule("req.payment", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractPayment(input, clauses);
    }, {
      impacts: [{ dimension: "Development effort", level: "MEDIUM" }, { dimension: "Security considerations", level: "MEDIUM" }],
      questionTemplate: "Are online payments required for this project?",
      questionType: "yes-no",
      questionOptions: ["Yes", "No"],
      essential: false,
      explanation: "Payment handling affects security scope and integration effort.",
      decisionId: "dec.payment",
    }),

    rule("req.authentication", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractAuthentication(input, clauses);
    }, {
      impacts: [{ dimension: "Development effort", level: "MEDIUM" }, { dimension: "Security considerations", level: "MEDIUM" }],
      questionTemplate: "Does the project require user sign-in or accounts?",
      questionType: "yes-no",
      questionOptions: ["Yes", "No"],
      essential: false,
      explanation: "Authentication affects access control and account recovery decisions.",
      decisionId: "dec.authentication",
    }),

    rule("req.exclusion", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractExclusion(input, clauses);
    }, {
      impacts: [],
      questionTemplate: "",
      questionType: "text",
      questionOptions: [],
      essential: false,
      explanation: "Explicitly excluded functionality must not become a deliverable.",
      decisionId: "dec.exclusion",
    }),

    ...(isCat("appointment-booking-system") ? [
      rule("req.booking", "appointment-booking-system", (input) => {
        const clauses = segmentClauses(input);
        return extractBooking(input, clauses);
      }, {
        prerequisite: "dec.deliverable",
        impacts: [{ dimension: "Development effort", level: "HIGH" }, { dimension: "Testing effort", level: "HIGH" }],
        questionTemplate: "Should appointments be confirmed automatically or approved by staff?",
        questionType: "single-choice",
        questionOptions: ["Automatic confirmation", "Staff approval"],
        essential: true,
        explanation: "Booking confirmation method drives availability and scheduling dependencies.",
        decisionId: "dec.booking",
      }),

      rule("req.booking.confirmation", "appointment-booking-system", (input) => {
        const clauses = segmentClauses(input);
        const matches: RuleMatch[] = [];
        for (const clause of clauses) {
          const ctxLow = clause.text.toLowerCase();
          const isAuto = /\b(automatic|auto[-]?confirm|instant|self-serve|online booking)\b/.test(ctxLow);
          const isManual = /\b(manual|staff|approve|approval|by phone|by email|receptionist)\b/.test(ctxLow);
          if (!isAuto && !isManual) continue;
          const key = isAuto ? "booking.method.automatic" : "booking.method.staff";
          matches.push({
            ruleId: "req.booking.confirmation",
            decisionId: "dec.booking",
            semanticDecisionKey: key,
            title: isAuto ? "Automatic confirmation" : "Staff approval",
            description: `Booking confirmation method stated: "${clause.text}"`,
            type: "feature",
            category: "FEATURE",
            evidence: [span(clause.text, clause.start)],
            classification: "CONFIRMED",
            essential: true,
            ambiguityLevel: "low",
            isNegated: false,
            isFutureIntention: false,
            isOptional: false,
            isConditional: false,
          });
        }
        return matches;
      }, {
        prerequisite: "dec.deliverable",
        impacts: [{ dimension: "Development effort", level: "MEDIUM" }],
        questionTemplate: "Should appointments be confirmed automatically or approved by staff?",
        questionType: "single-choice",
        questionOptions: ["Automatic confirmation", "Staff approval"],
        essential: true,
        explanation: "Booking confirmation method drives availability and scheduling dependencies.",
        decisionId: "dec.booking",
      }),

      rule("req.booking.deposit", "appointment-booking-system", (input) => {
        const clauses = segmentClauses(input);
        const matches: RuleMatch[] = [];
        const re = /\b(deposit|deposits|prepayment|prepayments|advance payment)\b/gi;
        for (const clause of clauses) {
          const m = findAll(clause.text, re);
          if (m.length === 0) continue;
          const cCtx = clauseContext(clause.text);
          matches.push({
            ruleId: "req.booking.deposit",
            decisionId: "dec.booking.deposit",
            semanticDecisionKey: "booking.deposit",
      title: capitalizeFirst(m[0].match),
      description: `Deposit functionality mentioned: "${m[0].match}"`,
            type: "payments",
            category: "FEATURE",
            evidence: [span(m[0].match, m[0].index)],
            classification: cCtx.optional || cCtx.futureIntention ? "UNCLEAR" : "CONFIRMED",
            essential: false,
            ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
            isNegated: cCtx.negated,
            isFutureIntention: cCtx.futureIntention,
            isOptional: cCtx.optional,
            isConditional: cCtx.conditional,
          });
        }
        return matches;
      }, {
        impacts: [{ dimension: "Development effort", level: "LOW" }, { dimension: "Security considerations", level: "LOW" }],
        questionTemplate: "Are deposits required before booking?",
        questionType: "yes-no",
        questionOptions: ["Yes", "No"],
        essential: false,
        explanation: "Deposits affect payment integration and booking flow.",
        decisionId: "dec.booking.deposit",
      }),
    ] : []),

    ...(isCat("e-commerce-website") ? [
      rule("req.ecommerce.checkout", "e-commerce-website", (input) => {
        const clauses = segmentClauses(input);
        const matches: RuleMatch[] = [];
        const re = /\b(product|shop|cart|order|checkout)\b/gi;
        for (const clause of clauses) {
          const m = findAll(clause.text, re);
          if (m.length === 0) continue;
          const cCtx = clauseContext(clause.text);
          matches.push({
            ruleId: "req.ecommerce.checkout",
            decisionId: "dec.ecommerce.checkout",
            semanticDecisionKey: "ecommerce.checkout",
            title: "Online checkout",
            description: "E-commerce checkout functionality implied by product/order mentions.",
            type: "feature",
            category: "FEATURE",
            evidence: [span(m[0].match, m[0].index)],
            classification: classifyClause(cCtx, true),
            essential: true,
            ambiguityLevel: detectAmbiguity(input, clause.start, clause.end),
            isNegated: cCtx.negated,
            isFutureIntention: cCtx.futureIntention,
            isOptional: cCtx.optional,
            isConditional: cCtx.conditional,
          });
        }
        return matches;
      }, {
        impacts: [{ dimension: "Development effort", level: "HIGH" }, { dimension: "Security considerations", level: "HIGH" }],
        questionTemplate: "Does the site require a shopping cart and checkout process?",
        questionType: "yes-no",
        questionOptions: ["Yes", "No"],
        essential: true,
        explanation: "E-commerce checkout drives payment and fulfilment dependencies.",
        decisionId: "dec.ecommerce.checkout",
      }),
    ] : []),

    ...(isCat("enquiry-contact-form") ? [
      rule("req.contact.form", "enquiry-contact-form", (input) => {
        const clauses = segmentClauses(input);
        return extractContactForm(input, clauses);
      }, {
        impacts: [{ dimension: "Development effort", level: "LOW" }],
        questionTemplate: "Where should form submissions be sent (email address or endpoint)?",
        questionType: "text",
        questionOptions: [],
        essential: true,
        explanation: "A contact form requires a submission destination.",
        decisionId: "dec.contact.recipient",
      }),
    ] : []),

    ...(isCat("landing-page") ? [
      rule("req.landing.pages", "landing-page", (input) => {
        const clauses = segmentClauses(input);
        const matches: RuleMatch[] = [];
        const re = /\b(one.page|single.page|landing.page|home.page|about|contact|services|pricing)\b/gi;
        for (const clause of clauses) {
          const m = findAll(clause.text, re);
          if (m.length === 0) continue;
          const cCtx = clauseContext(clause.text);
          matches.push({
            ruleId: "req.landing.pages",
            decisionId: "dec.landing.pages",
            semanticDecisionKey: "landing.page.structure",
            title: "Landing page structure",
            description: "Page structure mentioned in the client brief.",
            type: "deliverable",
            category: "DELIVERABLE",
            evidence: [span(m[0].match, m[0].index)],
            classification: classifyClause(cCtx, true),
            essential: true,
            ambiguityLevel: "low",
            isNegated: false,
            isFutureIntention: false,
            isOptional: false,
            isConditional: false,
          });
        }
        return matches;
      }, {
        impacts: [{ dimension: "Development effort", level: "LOW" }],
        questionTemplate: "How many pages should the landing site include?",
        questionType: "numeric",
        questionOptions: [],
        essential: false,
        explanation: "Page count affects design and development effort.",
        decisionId: "dec.landing.pages",
      }),
    ] : []),

    rule("req.conditional", "all", (input) => {
      const clauses = segmentClauses(input);
      return extractConditional(input, clauses);
    }, {
      impacts: [{ dimension: "Development effort", level: "MEDIUM" }],
      questionTemplate: "Is this functionality required for launch or can it be deferred?",
      questionType: "yes-no",
      questionOptions: ["Required for launch", "Can be deferred"],
      essential: false,
      explanation: "Conditional functionality needs a launch decision.",
      decisionId: "dec.conditional",
    }),
  ].filter(Boolean);
}

export function getRules(category: ProjectCategory): Rule[] {
  return categoryRules(category);
}

export function getRuleById(category: ProjectCategory, id: RuleId): Rule | undefined {
  return getRules(category).find((r) => r.id === id);
}
