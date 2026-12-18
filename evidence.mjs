// Conservative bilingual cues narrow the model's choices. They never create
// findings. Match word starts so Latvian inflections can share a stem.
const cues = {
  obligation: "shall|must|required to|obligat|undertakes|pienākum|jā|apņemas",
  deadline:
    "deadline|due by|by \\d|within \\d|no later|closes?|termiņ|līdz |laikā|beidz",
  liability: "liab|indemn|damages|atbildīb|zaudējum|atlīdzin",
  termination: "terminat|cancel|rescind|izbeig|lauzt|uzteik|atkāpties",
  renewal: "renew|extend|extension|pagarin|atjauno",
  "personal data":
    "personal data|personal information|identifi|email|address|personas dat|personas kod|adrese|e-past",
  retention: "retention|retain|kept|stored for|delet|glabā|saglabā|dzēš",
  transfer: "transfer|disclos|share|sent to|nodod|nodošan|nosūt|izpauž",
  consent: "consent|opt.in|piekri|piekrit",
  "legal basis":
    "legal basis|legitimate interest|lawful|tiesisk|juridisk|leģitīm",
  supplier: "supplier|vendor|seller|issued by|piegādātāj|pārdevēj|izrakstītāj",
  amount:
    "amount|total|subtotal|balance|eur|usd|gbp|summa|kopā|apmaksai|eiro|[0-9]+[.,][0-9]{2}",
  "due date":
    "due|pay by|payable by|payment term|apmaksas termiņ|maksājuma termiņ|jāsamaksā|apmaksāt līdz",
  discrepancy:
    "discrep|mismatch|incorrect|duplicate|does not match|neatbil|nesakrīt|dublikāt|kļūdain",
  forecast: "forecast|expect|predict|projected|estimat|prognoz|paredz|plānot",
  actual: "actual|spent|incurred|realised|faktisk|iztērē|samaksā",
  variance:
    "variance|deviation|exceed|over budget|under budget|above|below|difference|novirz|pārsnied|starpīb|mazāk|vairāk",
  assumption: "assum|presum|based on|pieņēm|pieņemot|pamatojoties",
  milestone:
    "milestone|completed|delivered|finished|launched|posm|pabeig|sasnieg|ieviest",
  blocker:
    "block|prevent|cannot|unable|stalled|stuck|šķērsl|kavē|nevar|bloķ|aptur|trūkst",
  owner: "owner|responsible|assigned to|in charge|atbild|īpašniek|uzticēts",
  decision:
    "decision|decid|approved|agreed|resolved to|nolēm|lēmum|apstiprin|vienojās",
  "next step": "next|will|plan to|follow.up|turpmāk|nākam|plānots|jā",
  risk: "risk|may|might|could|possible|potential|threat|uncertain|iespēj|var |varētu|draud|apdraud",
  impact:
    "impact|result|consequence|affected|disrupt|unable|unavailable|lost|delayed by|ietekm|sekas|rezultāt|skār|nepieejam|aizkavēj|zaudē",
  mitigation:
    "mitigat|reduce|avoid|prevent|contingency|mazin|samazin|novēr|rezerv",
  dependency:
    "depend|relies|rely|requires|prerequisite|atkar|nepieciešam|priekšnosacīj",
  requirement: "require|mandatory|must|shall|prasīb|obligāt|jā",
  evidence:
    "evidence|attached|provided|submitted|logs? |recorded|pierādīj|pievienot|iesnieg|žurnāl|reģistrēt",
  exclusion: "exclu|disqualif|ineligible|izslēg|noraid|neatbilst",
  gap: "missing|absent|lacks?|not provided|not submitted|trūk|nav iesnieg|nav pievienot|neiesnieg",
  incident:
    "incident|error|fail|broken|outage|unavailable|cannot|not working|kļūd|kļūm|atteic|nedarbo|nevar|bojāt",
  "service request":
    "please|request|install|provide|order|lūdz|piepras|uzstād|instal|pasūt",
  access:
    "access|permission|login|log in|sign.in|locked|piekļ|tiesīb|pieslēg|pieteikties|bloķēt",
  hardware:
    "hardware|screen|monitor|display|laptop|keyboard|printer|mouse|battery|disk|dator|ekrān|tastatūr|printer|pele|akumulator|iekārt",
  software:
    "software|application|app |program|windows|outlook|install|programmatūr|lietotn|instal",
  network:
    "network|wi.fi|wifi|vpn|internet|ethernet|router|dns|tīkl|maršrutētāj|savienojum",
  urgency: "urgent|critical|immediately|asap|steidz|kritis|nekavēj",
  symptom:
    "symptom|error|fail|flicker|crash|freeze|slow|unable|cannot|unavailable|simptom|kļūd|nedarbo|mirgo|lēn|nevar|iestrēg",
  cause: "cause|due to|because|caused|reason|cēlon|iemesl|izrais|dēļ",
  resolution:
    "resol|fixed|repair|solved|restored|risinājum|novēr|salabo|atrisin|atjauno",
  verification: "verif|confirm|tested|test |passed|pārbaud|apstiprin|test",
  escalation:
    "escalat|forwarded|referred|second.line|tier |eskal|nodot|pārsūt|līmeņa",
  achievement:
    "achiev|accomplish|successfully|completed|sasnieg|panāk|pabeig|veiksmīgi",
  priority: "priorit|focus|most important|svarīgāk|galven|uzmanīb",
  metric: "[0-9]|percent|metric|ratio|kpi|rādītāj|procent",
  asset:
    "asset|server|database|router|device|host|switch|iekārt|ierīc|aktīv|datubāz",
  configuration:
    "config|setting|enabled|disabled|port |konfigur|iestat|ieslēg|izslēg",
  monitoring: "monitor|dashboard|alert|track|uzraug|pārraug|brīdin|novēro",
  "missing information":
    "missing|unknown|undocumented|not documented|not specified|trūk|nezinām|nav norād|nav dokument",
  timeline:
    "[0-9]{1,2}:[0-9]{2}|started|began|ended|timeline|sākās|beidzās|plkst",
  recovery: "recover|restor|resum|back online|atjaun|atsāk",
  "follow-up": "follow.up|next step|will |action item|turpmāk|nākam|jā",
  scope:
    "scope|deploy|upgrade|replace|migrate|change to|tvērum|apjom|ievieš|jaunin|nomain|migrāc",
  approval: "approv|authori[sz]ed|sign.off|apstiprin|saskaņo|atļauj",
  test: "test|validat|verif|pārbaud|izmēģin",
  rollback:
    "rollback|roll back|revert|restore previous|atcelšan|atgriez|atjaunot iepriekš",
};

const patterns = new Map(
  Object.entries(cues).map(([label, cue]) => [
    label,
    new RegExp("(?:^|[^\\p{L}\\p{N}])(?:" + cue + ")", "iu"),
  ]),
);
// Suppress bare field names and short document titles, not an entire
// paragraph just because it mentions a template.
const title =
  /(?:^|\s)(?:template|handbook|agenda|contents|index|register|checklist|guidelines|veidne|paraugs|rokasgrāmata|darba kārtība|saturs|reģistrs|kontrolsaraksts|vadlīnijas)[.!]?$/iu;
const formField =
  /(?:\b(?:field|column|checkbox)\b.*\b(?:optional|required|mandatory|blank|empty)\b|(?:lauks|kolonna|rūtiņa).*(?:obligāt|tukš|nepieciešam))/iu;
const referenceTitle =
  /^(?:guide to |overview of |how to |introduction to )|(?:procedures?|manual|procedūr\p{L}* apraksts|pamācība|ceļvedis|instrukcija)\.?$/iu;
const affectedUsers =
  /(?:\b(?:customers?|clients?|staff|users?|teams?|operators?|drivers?|employees?)\b|(?:klient|lietotāj|operator|vadītāj|darbiniek|komand)\p{L}*)/iu;
const unableToWork =
  /(?:\b(?:cannot|could not|unable to|can't|couldn't|were prevented from|lost access)\b|nevarēj|nespēj|nebija iespējams|nevar\b)/iu;
const unconfirmed = new Map([
  [
    "approval",
    /(?:pending|awaiting|requested|request for|not (?:yet )?approved|denied|rejected|gaida|pieprasīt|lūdz|nav (?:vēl )?(?:saņemt|apstiprin|saskaņot)|noraidīt)/iu,
  ],
  [
    "decision",
    /(?:no decision|not (?:yet )?decided|undecided|decision (?:is )?pending|nav (?:vēl )?(?:pieņemt|izlem|nolem)|lēmums atlikts)/iu,
  ],
  [
    "liability",
    /(?:does not (?:cover|discuss|address|mention)|not discussed|no mention of|neaplūko|neapskata|nav (?:aprakstīt|minēt|aplūkot))/iu,
  ],
  [
    "risk",
    /(?:no (?:known |new )?risks?\b|risks? (?:ruled out|eliminated)|nav (?:jaunu )?risku|risks novērsts)/iu,
  ],
  [
    "resolution",
    /(?:not (?:yet )?(?:fixed|resolved)|unresolved|nav (?:atrisināt|novērst))/iu,
  ],
]);
export function candidates(text, labels) {
  const line = text.normalize("NFKC").trim();
  if (
    !line ||
    /[:：]$/u.test(line) ||
    (line.length <= 80 &&
      !/[.!?;:]/u.test(line.slice(0, -1)) &&
      title.test(line))
  )
    return [];
  if (
    line.length <= 120 &&
    !/[:;!?]/u.test(line) &&
    (formField.test(line) || referenceTitle.test(line))
  )
    return [];
  // Affected people being unable to work is an operational consequence.
  // Keep the symptom tag for technical symptoms without user impact.
  const userImpact =
    labels.includes("impact") &&
    labels.includes("symptom") &&
    affectedUsers.test(line) &&
    unableToWork.test(line);
  const result = labels.filter(
    (label) =>
      (userImpact && label === "impact") ||
      (!(userImpact && label === "symptom") &&
        patterns.get(label).test(line) &&
        !unconfirmed.get(label)?.test(line)),
  );
  if (
    result.includes("incident") &&
    result.some((x) =>
      ["hardware", "software", "access", "network"].includes(x),
    )
  )
    return result.filter((x) => x !== "incident");
  // Do not mistake a missing submission for a tender requirement.
  if (result.includes("gap"))
    return result.filter((x) => x !== "requirement" && x !== "evidence");
  return result;
}
