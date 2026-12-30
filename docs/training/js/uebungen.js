export const MUSKELN = {
  brust: 'Brust', schultern: 'Schultern', bizeps: 'Bizeps', trizeps: 'Trizeps', ruecken: 'Rücken', bauch: 'Bauch',
  beine: 'Oberschenkel', po: 'Po und Beinrückseite', waden: 'Waden'
};

// Art: g = Gewicht und Wiederholungen, k = Körpergewicht (Zusatzgewicht möglich), z = Zeit
// [Name, Art, Hauptmuskel, weitere Muskeln]
const L = {
  bankdruecken: ['Bankdrücken Langhantel', 'g', 'brust', 'trizeps schultern'], khbank: ['Bankdrücken Kurzhantel', 'g', 'brust', 'trizeps schultern'],
  schraegbank: ['Schrägbankdrücken', 'g', 'brust', 'schultern trizeps'], brustpresse: ['Brustpresse Maschine', 'g', 'brust', 'trizeps schultern'],
  butterfly: ['Butterfly', 'g', 'brust', ''], fliegende: ['Fliegende Kurzhantel', 'g', 'brust', ''], kabelzugbrust: ['Kabelzug über Kreuz', 'g', 'brust', ''],
  liegestuetze: ['Liegestütze', 'k', 'brust', 'trizeps schultern bauch'], dips: ['Dips', 'k', 'trizeps', 'brust schultern'],
  schulterdruecken: ['Schulterdrücken Kurzhantel', 'g', 'schultern', 'trizeps'], militaerpresse: ['Überkopfdrücken Langhantel', 'g', 'schultern', 'trizeps bauch'],
  schulterpresse: ['Schulterpresse Maschine', 'g', 'schultern', 'trizeps'], seitheben: ['Seitheben', 'g', 'schultern', ''], frontheben: ['Frontheben', 'g', 'schultern', ''],
  reversefly: ['Reverse Butterfly', 'g', 'schultern', 'ruecken'], facepulls: ['Face Pulls', 'g', 'schultern', 'ruecken'],
  klimmzug: ['Klimmzüge', 'k', 'ruecken', 'bizeps'], chinups: ['Klimmzüge Untergriff', 'k', 'ruecken', 'bizeps'], latzug: ['Latzug', 'g', 'ruecken', 'bizeps'],
  rudernlh: ['Rudern Langhantel', 'g', 'ruecken', 'bizeps'], rudernkh: ['Rudern Kurzhantel einarmig', 'g', 'ruecken', 'bizeps'], rudernkabel: ['Rudern am Kabelzug', 'g', 'ruecken', 'bizeps'],
  rudernmaschine: ['Rudern Maschine', 'g', 'ruecken', 'bizeps'], rueckenstrecker: ['Rückenstrecker', 'k', 'ruecken', 'po'], ueberzuege: ['Überzüge am Kabel', 'g', 'ruecken', 'trizeps'], shrugs: ['Shrugs', 'g', 'ruecken', 'schultern'],
  pullthrough: ['Cable Pull-Through', 'g', 'po', 'ruecken'], rudernbrust: ['Rudern mit Brustauflage', 'g', 'ruecken', 'bizeps schultern'], pallof: ['Pallof Press', 'g', 'bauch', 'schultern'], reversecrunch: ['Reverse Crunch', 'k', 'bauch', ''], einbeinbruecke: ['Beckenheben einbeinig', 'k', 'po', 'bauch'],
  beckenkippen: ['Pelvic Tilt (Beckenkippen)', 'k', 'bauch', 'po'], hueftbeuger: ['Hüftbeuger dehnen', 'z', 'beine', ''],
  kreuzheben: ['Kreuzheben', 'g', 'po', 'ruecken beine'], rdl: ['Rumänisches Kreuzheben', 'g', 'po', 'ruecken'], hipthrust: ['Hip Thrust', 'g', 'po', 'beine'], glutebridge: ['Beckenheben', 'k', 'po', 'bauch'],
  beinbeuger: ['Beinbeuger Maschine', 'g', 'po', 'waden'], abduktion: ['Abduktion Maschine', 'g', 'po', ''], kbswing: ['Kettlebell Swing', 'g', 'po', 'ruecken schultern'],
  kniebeuge: ['Kniebeuge Langhantel', 'g', 'beine', 'po ruecken'], frontkniebeuge: ['Frontkniebeuge', 'g', 'beine', 'po bauch'], goblet: ['Goblet Squat', 'g', 'beine', 'po bauch'], kniebeugekg: ['Kniebeuge ohne Gewicht', 'k', 'beine', 'po'],
  beinpresse: ['Beinpresse', 'g', 'beine', 'po'], beinstrecker: ['Beinstrecker', 'g', 'beine', ''], ausfallschritte: ['Ausfallschritte', 'g', 'beine', 'po'], bulgarisch: ['Bulgarische Kniebeuge', 'g', 'beine', 'po'], stepups: ['Step-ups', 'g', 'beine', 'po'],
  adduktion: ['Adduktion Maschine', 'g', 'beine', ''], wandsitz: ['Wandsitzen', 'z', 'beine', 'po'],
  wadenstehend: ['Wadenheben stehend', 'g', 'waden', ''], wadensitzend: ['Wadenheben sitzend', 'g', 'waden', ''], wadenpresse: ['Wadendrücken Beinpresse', 'g', 'waden', ''], seilspringen: ['Seilspringen', 'z', 'waden', 'beine schultern'],
  curlkh: ['Bizepscurl Kurzhantel', 'g', 'bizeps', ''], curllh: ['Bizepscurl SZ-Stange', 'g', 'bizeps', ''], hammercurl: ['Hammercurl', 'g', 'bizeps', ''], curlkabel: ['Bizepscurl Kabelzug', 'g', 'bizeps', ''], preacher: ['Scottcurl', 'g', 'bizeps', ''],
  trizepskabel: ['Trizepsdrücken Kabelzug', 'g', 'trizeps', ''], trizepsueberkopf: ['Trizepsdrücken über Kopf', 'g', 'trizeps', ''], stirndruecken: ['Stirndrücken', 'g', 'trizeps', ''], engbank: ['Enges Bankdrücken', 'g', 'trizeps', 'brust'],
  plank: ['Plank', 'z', 'bauch', 'schultern'], seitstuetz: ['Seitstütz', 'z', 'bauch', 'schultern'], crunch: ['Crunches', 'k', 'bauch', ''], crunchmaschine: ['Crunch Maschine', 'g', 'bauch', ''], beinheben: ['Beinheben', 'k', 'bauch', ''],
  russian: ['Russian Twist', 'k', 'bauch', ''], abwheel: ['Bauchroller', 'k', 'bauch', 'schultern ruecken'], deadbug: ['Dead Bug', 'k', 'bauch', ''], hollow: ['Hollow Hold', 'z', 'bauch', ''], mountain: ['Mountain Climbers', 'z', 'bauch', 'beine schultern'],
  sypoba: ['SYPOBA Balance', 'z', 'bauch', 'beine waden'], sypobaliege: ['SYPOBA Liegestütze', 'k', 'brust', 'bauch schultern trizeps'], sypobaknie: ['SYPOBA Kniebeuge', 'k', 'beine', 'po waden bauch'], burpees: ['Burpees', 'k', 'beine', 'brust schultern bauch'], farmer: ["Farmer's Walk", 'z', 'ruecken', 'bauch schultern waden']
};
// Beweglichkeit und Haltung: zählt nicht als Muskelreiz, nicht für Punkte und nicht für Bestwerte
const SANFT = ['beckenkippen', 'hueftbeuger'];
export const UEBUNGEN = Object.fromEntries(Object.entries(L).map(([id, [name, art, haupt, n]]) => [id, { id, name, art, haupt, neben: n ? n.split(' ') : [], sanft: SANFT.includes(id) }]));

export const HINWEIS = {
  beckenkippen: 'Rückenlage, Knie angewinkelt. Bauch und Po anspannen, bis der untere Rücken flach aufliegt. 3 Sekunden halten.',
  hueftbeuger: 'Halbkniend. Zuerst den Po anspannen und das Becken aufrichten, dann leicht nach vorne. Zeit gilt pro Seite.',
  hipthrust: 'Kinn leicht zur Brust, Rippen unten. Oben das Becken aufrichten und den Po 1 Sekunde fest anspannen, nicht ins Hohlkreuz.',
  pullthrough: 'Hüfte nach hinten schieben, Rücken gerade. Aufrichten, bis du stehst, nicht nach hinten lehnen.',
  glutebridge: 'Zuerst das Becken aufrichten, dann heben. Oben 2 Sekunden halten.',
  einbeinbruecke: 'Becken auf beiden Seiten gleich hoch halten. Wiederholungen gelten pro Seite.',
  deadbug: 'Der untere Rücken bleibt die ganze Zeit am Boden. Langsam. Wiederholungen gelten pro Seite.',
  plank: 'Po anspannen und das Becken aufrichten. Aufhören, sobald der Rücken durchhängt.',
  seitstuetz: 'Körper bildet eine gerade Linie. Zeit gilt pro Seite.',
  pallof: 'Becken und Rippen bleiben gerade, der Körper dreht nicht mit. Wiederholungen gelten pro Seite.',
  reversecrunch: 'Das Becken langsam einrollen, ohne Schwung.',
  beinpresse: 'Nur so tief, dass der untere Rücken am Polster bleibt.', beinbeuger: 'Die Hüfte bleibt auf dem Polster.',
  schulterpresse: 'Rippen unten halten, nicht ins Hohlkreuz drücken.', schulterdruecken: 'Bauch und Po anspannen, nicht ins Hohlkreuz drücken.',
  brustpresse: 'Schulterblätter nach hinten unten, Po und Rücken bleiben an der Lehne.', khbank: 'Schulterblätter nach hinten unten, der Po bleibt auf der Bank.',
  schraegbank: 'Der Po bleibt auf der Bank.', latzug: 'Zur oberen Brust ziehen, nicht nach hinten schwingen.', rudernbrust: 'Die Brust bleibt am Polster, so wird der untere Rücken entlastet.', facepulls: 'Zur Stirn ziehen, Ellbogen hoch.'
};

// Eine Zeile: [Übung, Sätze, von, bis, Pause in Sekunden]. Bei Zeitübungen sind von und bis Sekunden.
const HER = ['beckenkippen', 2, 10, 12, 30];
export const PLAENE = [
  { id: 'g', gruppe: 'Dein Wochenprogramm', name: 'G: Po und Bauch', uebungen: [HER, ['hipthrust', 4, 8, 12, 150], ['pullthrough', 3, 10, 15, 90], ['deadbug', 3, 8, 12, 60], ['pallof', 3, 10, 12, 60], ['abduktion', 3, 12, 20, 60], ['plank', 3, 30, 45, 60]] },
  { id: 'p', gruppe: 'Dein Wochenprogramm', name: 'P: Brust, Schultern, Arme', uebungen: [HER, ['brustpresse', 3, 8, 12, 120], ['schulterpresse', 3, 8, 12, 120], ['facepulls', 3, 12, 20, 60], ['schraegbank', 3, 8, 12, 90], ['seitheben', 3, 12, 20, 60], ['trizepskabel', 3, 10, 15, 60], ['curlkabel', 3, 10, 15, 60]] },
  { id: 'f', gruppe: 'Dein Wochenprogramm', name: 'F: Beine und Rücken', uebungen: [HER, ['beinpresse', 3, 8, 12, 150], ['latzug', 3, 8, 12, 120], ['beinbeuger', 3, 10, 15, 90], ['rudernbrust', 3, 8, 12, 90], ['reversecrunch', 3, 10, 15, 60], ['wadenstehend', 3, 10, 15, 60]] },
  { id: 'becken', gruppe: 'Für das Becken, jederzeit', name: 'Becken-Routine', kurz: true, uebungen: [HER, ['hueftbeuger', 2, 30, 45, 15], ['glutebridge', 2, 12, 20, 45], ['deadbug', 2, 8, 12, 45], ['seitstuetz', 2, 20, 40, 45]] },
  { id: 'b-ruecken', gruppe: 'Einzelne Bereiche', name: 'Rücken', uebungen: [['latzug', 4, 8, 12, 120], ['rudernbrust', 3, 8, 12, 90], ['rudernkabel', 3, 10, 12, 90], ['facepulls', 3, 12, 20, 60], ['curlkh', 3, 10, 15, 60], ['deadbug', 3, 8, 12, 60]] },
  { id: 'b-brust', gruppe: 'Einzelne Bereiche', name: 'Brust', uebungen: [['khbank', 4, 8, 12, 120], ['schraegbank', 3, 8, 12, 90], ['butterfly', 3, 10, 15, 60], ['trizepskabel', 3, 10, 15, 60], ['plank', 3, 30, 45, 60]] },
  { id: 'b-oben', gruppe: 'Einzelne Bereiche', name: 'Oberkörper', uebungen: [['brustpresse', 3, 8, 12, 120], ['latzug', 3, 8, 12, 120], ['schulterdruecken', 3, 8, 12, 90], ['rudernbrust', 3, 8, 12, 90], ['seitheben', 3, 12, 20, 60], ['curlkh', 2, 10, 15, 60], ['trizepskabel', 2, 10, 15, 60]] },
  { id: 'b-beine', gruppe: 'Einzelne Bereiche', name: 'Beine und Po', uebungen: [HER, ['hipthrust', 3, 8, 12, 150], ['beinpresse', 3, 8, 12, 150], ['beinbeuger', 3, 10, 15, 90], ['abduktion', 3, 12, 20, 60], ['wadenstehend', 3, 10, 15, 60]] },
  { id: 'b-bauch', gruppe: 'Einzelne Bereiche', name: 'Bauch', uebungen: [HER, ['deadbug', 3, 8, 12, 60], ['reversecrunch', 3, 10, 15, 60], ['pallof', 3, 10, 12, 60], ['seitstuetz', 3, 20, 40, 45], ['plank', 3, 30, 45, 60]] },
  { id: 'zuhause', gruppe: 'Ohne Geräte', name: 'Zuhause', uebungen: [HER, ['einbeinbruecke', 3, 8, 15, 60], ['liegestuetze', 3, 6, 15, 90], ['kniebeugekg', 3, 12, 25, 60], ['deadbug', 3, 8, 12, 60], ['seitstuetz', 3, 20, 40, 45], ['sypoba', 3, 30, 60, 45]] }
];
export const ALTEPLAENE = ['ganz', 'push', 'pull', 'beine', 'daheim'];
