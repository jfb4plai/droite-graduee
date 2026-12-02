'use strict';
// Ateliers SUGGÉRÉS (facultatifs) — chaque entrée pré-remplit le formulaire enseignant.
// L'enseignant peut tout modifier avant de lancer. Rien n'est imposé.
// Références : Référentiel de mathématiques FWB (tronc commun), P1 à P6,
// bloc 3.1 « Comparer, ordonner, situer des nombres » et « Les chaînes numériques ».
// Hors corpus RISS : aucune référence scientifique n'est citée ici.

// Règle de réglage : l'élève place la pièce par pas ; le pas = degré de précision.
// Les nombres à placer sont donc des multiples du pas.

const CONS = {
  1: {
    'P1-P2': [
      'Regarde le nombre de la pièce.',
      'Repère le 0 et le dernier nombre.',
      'Glisse la pièce vers l\'endroit estimé.',
      'Clique sur « Valider ».',
      'Compare avec la bonne position.'
    ],
    'P3-P4': [
      'Lis le nombre de la pièce.',
      'Repère les deux nombres qui l\'encadrent.',
      'Glisse la pièce entre les deux.',
      'Clique sur « Valider ».',
      'Compare avec la bonne position.'
    ],
    'P5-P6': [
      'Lis le nombre de la pièce.',
      'Repère les graduations entières.',
      'Repère les graduations plus petites.',
      'Glisse la pièce à l\'endroit estimé.',
      'Clique sur « Valider ».'
    ]
  },
  2: {
    'P1-P2': [
      'Regarde la taille du bloc.',
      'Prends un bloc dans la réserve.',
      'Glisse le bloc sur une droite.',
      'Répète avec un autre bloc.',
      'Compte à voix haute chaque saut.',
      'Clique sur « Terminer ».'
    ],
    'P3-P4': [
      'Regarde l\'unité des droites.',
      'Prends un bloc dans la réserve.',
      'Glisse le bloc au début d\'une droite.',
      'Répète jusqu\'au bout de la droite.',
      'Compte les blocs.',
      'Clique sur « Terminer ».'
    ],
    'P5-P6': [
      'Regarde l\'unité décimale du bloc.',
      'Prends un bloc dans la réserve.',
      'Glisse le bloc sur une droite.',
      'Répète jusqu\'au bout.',
      'Compte à voix haute.',
      'Clique sur « Terminer ».'
    ]
  },
  3: {
    'P1-P2': [
      'Regarde la droite du haut.',
      'Lis le nombre indiqué.',
      'Glisse la pièce sur chaque droite.',
      'Clique sur « Valider ».',
      'Compare avec la droite du haut.',
      'Clique sur « Suivant ».'
    ],
    'P3-P4': [
      'Lis le nombre indiqué.',
      'Regarde l\'échelle de chaque droite.',
      'Estime la place sur chaque droite.',
      'Glisse une pièce sur chaque droite.',
      'Clique sur « Valider ».',
      'Clique sur « Suivant ».'
    ],
    'P5-P6': [
      'Lis le nombre indiqué.',
      'Regarde l\'échelle de chaque droite.',
      'Glisse une pièce sur chaque droite.',
      'Clique sur « Valider ».',
      'Compare les droites.',
      'Clique sur « Suivant ».'
    ]
  }
};

const R31 = 'Savoir-faire, bloc 3.1 – Comparer, ordonner, situer des nombres';
const RCH = 'Savoir, bloc 3.1 – Les chaînes numériques';

export const ATELIERS = [
  // ───────── ① ESTIMATION ─────────
  { niveau:'P1-P2', act:1, titre:'Bande de 0 à 10', ref:`${R31} (P1 : position d'un nombre sur une bande numérique)`,
    a1:{ start:0, end:10, step:1, ticks:'all', nums:'all', pieces:[3,7,5,9] } },
  { niveau:'P1-P2', act:1, titre:'Bande de 0 à 20, repères tous les 5', ref:`${R31} (P1 : jusqu'à 20, par encadrement ou approximation)`,
    a1:{ start:0, end:20, step:1, ticks:'all', nums:'every', every:5, pieces:[4,12,17,9] } },
  { niveau:'P1-P2', act:1, titre:'Bande de 0 à 100, précision à la dizaine', ref:`${R31} (P2 : jusqu'à 100, selon un degré de précision donné)`,
    a1:{ start:0, end:100, step:10, ticks:[50], nums:'all', pieces:[30,70,40,90] } },

  { niveau:'P3-P4', act:1, titre:'Droite de 0 à 1 000, précision à la dizaine', ref:`${R31} (P3 : jusqu'à 1 000 sur une portion de droite graduée)`,
    a1:{ start:0, end:1000, step:10, ticks:[500], nums:'all', pieces:[250,640,910,380] } },
  { niveau:'P3-P4', act:1, titre:'Portion de droite de 300 à 400', ref:`${R31} (P3 : portion de droite numérique, le début n'est pas 0)`,
    a1:{ start:300, end:400, step:1, ticks:[350], nums:'all', pieces:[325,347,372,398] } },
  { niveau:'P3-P4', act:1, titre:'Dixièmes de 0 à 10', ref:`${R31} (P4 : nombre décimal limité au dixième sur une portion de droite)`,
    a1:{ start:0, end:10, step:0.1, ticks:[5], nums:'all', pieces:[2.4,7.5,9.1,0.8] } },

  { niveau:'P5-P6', act:1, titre:'Centièmes de 0 à 1', ref:`${R31} (P5-P6 : décimaux sur une droite graduée et sous-graduée)`,
    a1:{ start:0, end:1, step:0.01, ticks:[0.5], nums:'all', pieces:[0.35,0.8,0.05,0.62] } },
  { niveau:'P5-P6', act:1, titre:'Millièmes de 2,3 à 2,4', ref:`${R31} (P6 : nombre limité au millième, portion de droite)`,
    a1:{ start:2.3, end:2.4, step:0.001, ticks:[2.35], nums:'all', pieces:[2.347,2.381,2.305,2.36] } },
  { niveau:'P5-P6', act:1, titre:'Grands nombres de 0 à 1 000 000', ref:`Extension hors référentiel : le référentiel P5-P6 demande de nommer les grands nombres (millions, milliards) et de placer des nombres limités au millième sur une droite, pas de placer de grands entiers`,
    a1:{ start:0, end:1000000, step:10000, ticks:[500000], nums:'all', pieces:[250000,720000,990000,430000] } },

  // ───────── ② APPRENTISSAGE ─────────
  { niveau:'P1-P2', act:2, titre:'Compter par 5 jusqu\'à 20', ref:`${RCH} (P1 : compter par 5 jusqu'à 20)`,
    a2:{ n:2, unit:5, l1:[0,20], lines:[[0,20,5]] } },
  { niveau:'P1-P2', act:2, titre:'Compter par 2 jusqu\'à 20', ref:`${RCH} (P1-P2 : compter par 2 jusqu'à 20)`,
    a2:{ n:3, unit:2, l1:[0,20], lines:[[0,20,2],[0,10,2]] } },
  { niveau:'P1-P2', act:2, titre:'Compter par 10 jusqu\'à 100', ref:`${RCH} (P2 : compter par 10 jusqu'à 100)`,
    a2:{ n:2, unit:10, l1:[0,100], lines:[[0,100,10]] } },

  { niveau:'P3-P4', act:2, titre:'Compter par 25 jusqu\'à 100', ref:`${RCH} (P3 : compter par 25)`,
    a2:{ n:3, unit:25, l1:[0,100], lines:[[0,100,25],[0,50,25]] } },
  { niveau:'P3-P4', act:2, titre:'Compter par 100 jusqu\'à 1 000', ref:`${RCH} (P3 : compter par 100 jusqu'à 1 000)`,
    a2:{ n:3, unit:100, l1:[0,1000], lines:[[0,1000,100],[0,500,100]] } },
  { niveau:'P3-P4', act:2, titre:'Compter par 250 jusqu\'à 2 000', ref:`${RCH} (P4 : compter par 250 jusqu'à 2 000)`,
    a2:{ n:3, unit:250, l1:[0,2000], lines:[[0,2000,250],[0,1000,250]] } },

  { niveau:'P5-P6', act:2, titre:'Compter par 0,5 jusqu\'à 2', ref:`${RCH} (P5 : compter par 0,5 jusqu'à 2)`,
    a2:{ n:2, unit:0.5, l1:[0,2], lines:[[0,2,0.5]] } },
  { niveau:'P5-P6', act:2, titre:'Compter par 0,25 jusqu\'à 2', ref:`${RCH} (P5 : compter par 0,25 jusqu'à 2)`,
    a2:{ n:3, unit:0.25, l1:[0,2], lines:[[0,2,0.25],[0,1,0.25]] } },
  { niveau:'P5-P6', act:2, titre:'Compter par 0,1 jusqu\'à 1', ref:`${RCH} (P5 : compter par 0,1)`,
    a2:{ n:2, unit:0.1, l1:[0,1], lines:[[0,1,0.1]] } },

  // ───────── ③ MIX ─────────
  // Transposition : le référentiel ne décrit pas la comparaison d'échelles ; lien indirect avec « situer des nombres ».
  { niveau:'P1-P2', act:3, titre:'Référence et bande de 0 à 20', ref:`${R31} (transposition : comparer deux échelles)`,
    a3:{ lines:[{ start:0, end:20, step:1, ticks:'all', nums:'all' }], pieces:[15,7,12] } },
  { niveau:'P1-P2', act:3, titre:'Référence et bandes de 0 à 10 et de 0 à 20', ref:`${R31} (transposition : comparer deux échelles)`,
    a3:{ lines:[{ start:0, end:10, step:1, ticks:'all', nums:'all' },{ start:0, end:20, step:1, ticks:'all', nums:'all' }], pieces:[7,3,9] } },
  { niveau:'P1-P2', act:3, titre:'Référence et droite de 0 à 50', ref:`${R31} (transposition : comparer deux échelles)`,
    a3:{ lines:[{ start:0, end:50, step:10, ticks:'all', nums:'all' }], pieces:[30,10,40,20] } },

  { niveau:'P3-P4', act:3, titre:'Référence et droites de 0 à 200 et de 0 à 50', ref:`${R31} (transposition : comparer deux échelles)`,
    a3:{ lines:[{ start:0, end:200, step:20, ticks:'all', nums:'all' },{ start:0, end:50, step:5, ticks:'all', nums:'all' }], pieces:[25,40,10,45] } },
  { niveau:'P3-P4', act:3, titre:'Référence et droites de 0 à 500 et de 0 à 1 000', ref:`${R31} (transposition : comparer deux échelles)`,
    a3:{ lines:[{ start:0, end:500, step:50, ticks:'all', nums:'all' },{ start:0, end:1000, step:100, ticks:'all', nums:'all' }], pieces:[40,200,400,350] } },
  { niveau:'P3-P4', act:3, titre:'Référence et droite décimale de 0 à 10', ref:`${R31} (P4 : dixièmes ; transposition pour la comparaison d'échelles)`,
    a3:{ lines:[{ start:0, end:10, step:0.1, ticks:[1,2,3,4,5,6,7,8,9], nums:'all' }], pieces:[2.4,7.5,9.1] } },

  { niveau:'P5-P6', act:3, titre:'Référence et droite décimale de 0 à 1', ref:`${R31} (P5-P6 : décimaux ; transposition pour la comparaison d'échelles)`,
    a3:{ lines:[{ start:0, end:1, step:0.1, ticks:'all', nums:'all' }], pieces:[0.5,0.2,0.9,0.7] } },
  { niveau:'P5-P6', act:3, titre:'Référence et droites de 0 à 1 000 et de 0 à 10 000', ref:`${R31} (transposition : comparer deux échelles)`,
    a3:{ lines:[{ start:0, end:1000, step:100, ticks:'all', nums:'all' },{ start:0, end:10000, step:1000, ticks:'all', nums:'all' }], pieces:[350,720,40,900] } },
  { niveau:'P5-P6', act:3, titre:'Référence et droites de 0 à 10 000 et de 0 à 1 000 000', ref:`Extension hors référentiel : grands entiers (voir l'atelier ① Grands nombres) et comparaison d'échelles (transposition)`,
    a3:{ lines:[{ start:0, end:10000, step:1000, ticks:'all', nums:'all' },{ start:0, end:1000000, step:100000, ticks:'all', nums:'all' }], pieces:[2500,7200,9900] } }
];

// ───────── Appui RISS ─────────
// Sources lues dans le corpus RISS : mémoire Sayegh 2021 (dumas-03285680), lu en partie (texte tronqué).
// Les études de Siegler, Booth, Schneider, Link, Peeters, etc. sont citées EN SECONDE MAIN via ce mémoire
// (les originaux ne sont pas dans le corpus). Mémoire d'orthophonie : pas une revue à comité de lecture.
const SAY = 'Sayegh 2021 (dumas-03285680)';
const RS = {
  est: `Le placement de nombres sur une ligne numérique est lié aux performances en mathématiques (${SAY}, citant la méta-analyse de Schneider et al. 2018, r = 0,443). Source citée en seconde main.`,
  rep: `Peu de repères : sur une ligne de 0 à 1, un repère au milieu ou aucun donne de meilleures estimations que des repères en dixièmes, quarts ou cinquièmes (${SAY}, citant Siegler et Thompson 2014). Transposé ici à d'autres lignes : inférence de ma part. Source citée en seconde main.`,
  lin100: `La représentation de 0 à 100 devient linéaire vers 8-9 ans (${SAY}, citant Booth et Siegler 2006) : en P2, une précision grossière (dizaine) est prudente. Inférence de ma part, à ajuster selon la classe.`,
  lin1000: `La représentation de 0 à 1 000 devient linéaire vers 9-10 ans ou au CE2 selon les auteurs (${SAY}). Source citée en seconde main.`,
  cnt: `Le comptage est une stratégie d'estimation sur ligne numérique et les épreuves de ligne sont corrélées au comptage (${SAY}). Appui indirect, source citée en seconde main.`,
  prop: `Le raisonnement proportionnel est une stratégie et un facteur de réussite à l'estimation sur ligne (${SAY}, citant Barth et Paladino 2011 ; Slusser et al. 2013). Appui indirect : aucune étude du corpus sur la comparaison de lignes d'échelles différentes.`,
  dec: `Non validé par RISS : aucune étude lue sur la ligne numérique décimale (seulement un extrait de Wacheux 2012, dumas-00742728, non lu en entier).`,
  none: `Non validé par RISS pour ces grands nombres.`,
  sol: `Complément : marcher sur une ligne au sol est plus efficace qu'un entraînement sur tablette (Link 2013, cité par ${SAY}).`
};

export function rissFor(a){
  const parts = [];
  if(a.act===1){
    const c = a.a1;
    parts.push(RS.est);
    if(c.ticks !== 'all') parts.push(RS.rep);
    if(a.niveau==='P1-P2' && c.end===100) parts.push(RS.lin100);
    if(a.niveau==='P3-P4' && c.end===1000) parts.push(RS.lin1000);
    if(c.step < 1) parts.push(RS.dec);
    if(c.end >= 1000000) parts.push(RS.none);
    parts.push(RS.sol);
  } else if(a.act===2){
    parts.push(RS.cnt);
    if(a.a2.unit < 1) parts.push(RS.dec);
  } else {
    parts.push(RS.prop);
    if(a.a3.lines.some(l=>l.step < 1)) parts.push(RS.dec);
    if(a.a3.lines.some(l=>l.end >= 1000000)) parts.push(RS.none);
  }
  return parts.join(' ');
}

export function consignesFor(act, niveau){
  return (CONS[act] && CONS[act][niveau]) ? CONS[act][niveau].slice() : [];
}
