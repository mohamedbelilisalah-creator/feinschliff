export interface WritingTaskSeed {
  key: string;
  title: string;
  prompt: string;
  taskType: "EMAIL" | "COMPLAINT" | "REQUEST" | "OPINION" | "REGISTER_SWITCH";
  register: "FORMAL" | "INFORMAL";
  timeLimitSec: number;
  sourceText?: string;
}

export const WRITING_TASK_SEEDS: WritingTaskSeed[] = [
  {
    key: "email-formal-termin",
    title: "E-Mail: Termin absagen (formell)",
    prompt:
      "Sie haben am Freitag einen Termin beim Zahnarzt, können aber nicht kommen. Schreiben Sie eine formelle E-Mail an die Praxis: Sagen Sie den Termin ab, nennen Sie einen Grund und bitten Sie um einen neuen Termin. (mind. 40 Wörter)",
    taskType: "EMAIL",
    register: "FORMAL",
    timeLimitSec: 1200,
  },
  {
    key: "email-informal-einladung",
    title: "E-Mail: Einladung (informell)",
    prompt:
      "Eine Freundin / ein Freund hat bald Geburtstag. Schreiben Sie eine informelle Nachricht: Gratulieren Sie, schlagen Sie vor, gemeinsam etwas zu unternehmen, und fragen Sie nach der Zeit. (mind. 40 Wörter)",
    taskType: "EMAIL",
    register: "INFORMAL",
    timeLimitSec: 900,
  },
  {
    key: "complaint-formal-lieferung",
    title: "Beschwerde: Falsche Lieferung",
    prompt:
      "Sie haben online eine Jacke bestellt, aber die falsche Größe erhalten. Schreiben Sie eine formelle Beschwerde an den Kundenservice: Beschreiben Sie das Problem, sagen Sie, was Sie erwarten, und setzen Sie eine Frist. (mind. 50 Wörter)",
    taskType: "COMPLAINT",
    register: "FORMAL",
    timeLimitSec: 1500,
  },
  {
    key: "request-formal-auskunft",
    title: "Anfrage: Auskunft zu einem Kurs",
    prompt:
      "Sie interessieren sich für einen Deutschkurs an einer Volkshochschule. Schreiben Sie eine formelle E-Mail: Stellen Sie sich kurz vor, fragen Sie nach Beginn, Kosten und Niveau, und bitten Sie um weitere Informationen. (mind. 50 Wörter)",
    taskType: "REQUEST",
    register: "FORMAL",
    timeLimitSec: 1500,
  },
  {
    key: "opinion-formal-homeoffice",
    title: "Meinung: Homeoffice",
    prompt:
      "In einem Forum wird diskutiert: „Homeoffice ist besser als Arbeit im Büro.“ Schreiben Sie Ihre Meinung: Nennen Sie zwei Argumente, geben Sie ein Beispiel aus Ihrem Alltag und ziehen Sie ein Fazit. (mind. 60 Wörter)",
    taskType: "OPINION",
    register: "FORMAL",
    timeLimitSec: 1800,
  },
  {
    key: "opinion-informal-stadt-land",
    title: "Meinung: Stadt oder Land",
    prompt:
      "Eine Freundin fragt dich, ob sie in die Stadt oder aufs Land ziehen soll. Schreib ihr eine Nachricht mit deiner Meinung: Nenn Vor- und Nachteile und gib einen konkreten Rat. (mind. 50 Wörter)",
    taskType: "OPINION",
    register: "INFORMAL",
    timeLimitSec: 1200,
  },
  // Register-switch drills: same content, du → Sie or informal → formal.
  {
    key: "register-du-to-sie",
    title: "Register: von „du“ zu „Sie“",
    prompt:
      "Schreiben Sie den folgenden informellen Text in die formelle Sie-Form um. Inhalt und Reihenfolge bleiben gleich — nur Anrede, Ton und Höflichkeit ändern sich.",
    taskType: "REGISTER_SWITCH",
    register: "FORMAL",
    timeLimitSec: 600,
    sourceText:
      "Hi Anna, kannst du mir mal eben helfen? Ich hab dein Paket angenommen, du kannst es jederzeit bei mir abholen. Sag einfach Bescheid, wann du kommst. LG",
  },
  {
    key: "register-sie-to-du",
    title: "Register: von „Sie“ zu „du“",
    prompt:
      "Schreiben Sie die folgende formelle Nachricht in die informelle du-Form um — so, wie Sie sie an eine gute Freundin schreiben würden.",
    taskType: "REGISTER_SWITCH",
    register: "INFORMAL",
    timeLimitSec: 600,
    sourceText:
      "Sehr geehrte Frau Weber, leider muss ich Ihnen mitteilen, dass ich am Samstag verhindert bin. Könnten Sie den Termin bitte verschieben? Ich bedanke mich im Voraus. Mit freundlichen Grüßen",
  },
];
