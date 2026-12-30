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
export const UEBUNGEN = Object.fromEntries(Object.entries(L).map(([id, [name, art, haupt, n]]) => [id, { id, name, art, haupt, neben: n ? n.split(' ') : [] }]));

export const PLAENE = [
  { id: 'ganz', name: 'Ganzkörper', uebungen: ['kniebeuge', 'bankdruecken', 'rudernlh', 'schulterdruecken', 'beinbeuger', 'plank'] },
  { id: 'push', name: 'Drücken: Brust, Schultern, Trizeps', uebungen: ['bankdruecken', 'schraegbank', 'schulterdruecken', 'seitheben', 'trizepskabel'] },
  { id: 'pull', name: 'Ziehen: Rücken und Bizeps', uebungen: ['latzug', 'rudernkabel', 'facepulls', 'rueckenstrecker', 'curlkh'] },
  { id: 'beine', name: 'Beine und Bauch', uebungen: ['kniebeuge', 'rdl', 'beinpresse', 'wadenstehend', 'beinheben'] },
  { id: 'daheim', name: 'Zuhause ohne Geräte', uebungen: ['liegestuetze', 'kniebeugekg', 'glutebridge', 'sypoba', 'plank', 'mountain'] }
];
