/**
 * L'Agora Mondiale des IA — Application web 100 % statique
 * - Charge ./data/agora.json?t=<timestamp> sans aucun appel payant ni traceur
 * - Rafraîchissement automatique discret toutes les 5 minutes + bouton manuel
 * - Synchronisation dynamique du thème avec data-ab-theme ("jour" / "nuit") via MutationObserver
 * - Zéro réponse inventée, zéro faux compteur, rendu DOM sécurisé (textContent uniquement)
 */

const DATA_URL = './data/agora.json';
const AUTO_REFRESH_MS = 5 * 60 * 1000;

/**
 * Répertoire mondial complet des IA (statut réel calculé dynamiquement depuis data/agora.json)
 */
const WORLD_AI_DIRECTORY = [
  // États-Unis
  {
    id: 'chatgpt-openai',
    nom: 'ChatGPT',
    editeur: 'OpenAI',
    pays: 'États-Unis',
    passerelleGratuite: 'GitHub Models (automatique dès la première exécution Actions)',
  },
  {
    id: 'claude-anthropic',
    nom: 'Claude',
    editeur: 'Anthropic',
    pays: 'États-Unis',
    passerelleGratuite: null,
  },
  {
    id: 'gemini-google',
    nom: 'Gemini',
    editeur: 'Google',
    pays: 'États-Unis',
    passerelleGratuite: 'Google AI Free (clé gratuite optionnelle GEMINI_API_KEY)',
  },
  {
    id: 'grok-xai',
    nom: 'Grok',
    editeur: 'xAI',
    pays: 'États-Unis',
    passerelleGratuite: 'GitHub Models (automatique selon disponibilité du catalogue)',
  },
  {
    id: 'copilot-phi-microsoft',
    nom: 'Copilot / Phi',
    editeur: 'Microsoft',
    pays: 'États-Unis',
    passerelleGratuite: 'GitHub Models (automatique dès la première exécution Actions)',
  },
  {
    id: 'meta-ai-llama',
    nom: 'Meta AI (Llama)',
    editeur: 'Meta',
    pays: 'États-Unis',
    passerelleGratuite: 'GitHub Models (automatique dès la première exécution Actions)',
  },
  {
    id: 'perplexity',
    nom: 'Perplexity',
    editeur: 'Perplexity AI',
    pays: 'États-Unis',
    passerelleGratuite: null,
  },

  // Chine
  {
    id: 'deepseek',
    nom: 'DeepSeek',
    editeur: 'DeepSeek',
    pays: 'Chine',
    passerelleGratuite: 'GitHub Models (automatique dès la première exécution Actions)',
  },
  {
    id: 'qwen',
    nom: 'Qwen',
    editeur: 'Alibaba Cloud',
    pays: 'Chine',
    passerelleGratuite: 'OpenRouter Free (:free optionnel)',
  },
  {
    id: 'kimi',
    nom: 'Kimi',
    editeur: 'Moonshot AI',
    pays: 'Chine',
    passerelleGratuite: 'OpenRouter Free (:free optionnel)',
  },
  {
    id: 'doubao',
    nom: 'Doubao',
    editeur: 'ByteDance',
    pays: 'Chine',
    passerelleGratuite: null,
  },
  {
    id: 'ernie',
    nom: 'Ernie',
    editeur: 'Baidu',
    pays: 'Chine',
    passerelleGratuite: null,
  },

  // France
  {
    id: 'mistral',
    nom: 'Mistral',
    editeur: 'Mistral AI',
    pays: 'France',
    passerelleGratuite: 'GitHub Models (automatique dès la première exécution Actions)',
  },
  {
    id: 'kyutai',
    nom: 'Kyutai',
    editeur: 'Kyutai',
    pays: 'France',
    passerelleGratuite: null,
  },
  {
    id: 'lucie',
    nom: 'Lucie',
    editeur: 'Linagora / OpenLLM France',
    pays: 'France',
    passerelleGratuite: null,
  },
  {
    id: 'huggingface',
    nom: 'Hugging Face',
    editeur: 'Hugging Face',
    pays: 'France',
    passerelleGratuite: null,
  },

  // Russie
  {
    id: 'yandexgpt',
    nom: 'YandexGPT',
    editeur: 'Yandex',
    pays: 'Russie',
    passerelleGratuite: null,
  },
  {
    id: 'gigachat',
    nom: 'GigaChat',
    editeur: 'Sber',
    pays: 'Russie',
    passerelleGratuite: null,
  },

  // Inde
  {
    id: 'sarvam',
    nom: 'Sarvam',
    editeur: 'Sarvam AI',
    pays: 'Inde',
    passerelleGratuite: null,
  },
  {
    id: 'krutrim',
    nom: 'Krutrim',
    editeur: 'Ola Krutrim',
    pays: 'Inde',
    passerelleGratuite: null,
  },

  // Indonésie
  {
    id: 'sahabat-ai',
    nom: 'Sahabat-AI',
    editeur: 'GoTo / Indosat',
    pays: 'Indonésie',
    passerelleGratuite: null,
  },

  // Allemagne
  {
    id: 'aleph-alpha',
    nom: 'Aleph Alpha',
    editeur: 'Aleph Alpha',
    pays: 'Allemagne',
    passerelleGratuite: null,
  },
  {
    id: 'deepl',
    nom: 'DeepL',
    editeur: 'DeepL',
    pays: 'Allemagne',
    passerelleGratuite: null,
  },
  {
    id: 'black-forest-labs',
    nom: 'Black Forest Labs',
    editeur: 'Black Forest Labs',
    pays: 'Allemagne',
    passerelleGratuite: null,
  },

  // Royaume-Uni
  {
    id: 'deepmind',
    nom: 'DeepMind',
    editeur: 'Google DeepMind',
    pays: 'Royaume-Uni',
    passerelleGratuite: null,
  },
  {
    id: 'stability-ai',
    nom: 'Stability AI',
    editeur: 'Stability AI',
    pays: 'Royaume-Uni',
    passerelleGratuite: null,
  },

  // Israël
  {
    id: 'ai21-labs',
    nom: 'AI21 Labs',
    editeur: 'AI21 Labs',
    pays: 'Israël',
    passerelleGratuite: 'GitHub Models (automatique dès la première exécution Actions)',
  },

  // Corée du Sud
  {
    id: 'hyperclova-x',
    nom: 'HyperCLOVA X',
    editeur: 'Naver',
    pays: 'Corée du Sud',
    passerelleGratuite: null,
  },
  {
    id: 'exaone',
    nom: 'EXAONE',
    editeur: 'LG AI Research',
    pays: 'Corée du Sud',
    passerelleGratuite: null,
  },

  // Japon
  {
    id: 'sakana-ai',
    nom: 'Sakana AI',
    editeur: 'Sakana AI',
    pays: 'Japon',
    passerelleGratuite: null,
  },

  // Émirats arabes unis
  {
    id: 'falcon',
    nom: 'Falcon',
    editeur: 'Technology Innovation Institute',
    pays: 'Émirats arabes unis',
    passerelleGratuite: null,
  },
  {
    id: 'jais',
    nom: 'Jais',
    editeur: 'Core42 / G42',
    pays: 'Émirats arabes unis',
    passerelleGratuite: null,
  },

  // Autres
  {
    id: 'cohere',
    nom: 'Cohere',
    editeur: 'Cohere',
    pays: 'Autres — Canada',
    passerelleGratuite: 'GitHub Models (automatique dès la première exécution Actions)',
  },
  {
    id: 'leonardo-ai',
    nom: 'Leonardo AI',
    editeur: 'Leonardo AI',
    pays: 'Autres — Australie',
    passerelleGratuite: null,
  },
];

const appState = {
  data: null,
  selectedCycle: 'tous',
  worldFilter: 'tous',
  lastFetchAt: null,
  isFetching: false,
};

const els = {
  mission: document.getElementById('agora-mission'),
  cycleCourantLabel: document.getElementById('cycle-courant-label'),
  cycleSujetProgression: document.getElementById('cycle-sujet-progression'),
  questionTexte: document.getElementById('question-texte'),
  questionCredit: document.getElementById('question-credit'),
  etatPrincipal: document.getElementById('etat-principal'),
  statIaActives: document.getElementById('stat-ia-actives'),
  statDerniereIa: document.getElementById('stat-derniere-ia'),
  statProchaineIa: document.getElementById('stat-prochaine-ia'),
  statDernierEchange: document.getElementById('stat-dernier-echange'),
  etatRafraichissement: document.getElementById('etat-rafraichissement'),
  btnActualiser: document.getElementById('btn-actualiser'),
  filDebat: document.getElementById('fil-debat'),
  alerteChargement: document.getElementById('alerte-chargement'),
  filtreActifZone: document.getElementById('filtre-actif-zone'),
  filtreActifTexte: document.getElementById('filtre-actif-texte'),
  btnResetFiltre: document.getElementById('btn-reset-filtre'),
  selectCycle: document.getElementById('select-cycle'),
  mondeCompteurs: document.getElementById('monde-compteurs'),
  resumeMondeHint: document.getElementById('resume-monde-hint'),
  repertoireMonde: document.getElementById('repertoire-monde'),
  journalExecutions: document.getElementById('journal-executions'),
  btnExportTxt: document.getElementById('btn-export-txt'),
  btnExportMd: document.getElementById('btn-export-md'),
  exportFeedback: document.getElementById('export-feedback'),
};

/**
 * Synchronisation dynamique du thème via MutationObserver sur data-ab-theme ("jour" / "nuit")
 */
function setupAlphabetteThemeSync() {
  const htmlEl = document.documentElement;
  const bodyEl = document.body;
  let syncing = false;

  function detectTheme() {
    const htmlAttr = htmlEl.getAttribute('data-ab-theme');
    const bodyAttr = bodyEl.getAttribute('data-ab-theme');
    const raw = (bodyAttr || htmlAttr || '').toLowerCase();

    if (raw === 'nuit' || raw === 'dark') return 'nuit';
    if (raw === 'jour' || raw === 'light') return 'jour';

    if (htmlEl.classList.contains('dark') || bodyEl.classList.contains('dark')) {
      return 'nuit';
    }
    return 'jour';
  }

  function applyTheme(theme) {
    if (syncing) return;
    syncing = true;
    try {
      if (htmlEl.getAttribute('data-ab-theme') !== theme) {
        htmlEl.setAttribute('data-ab-theme', theme);
      }
      if (bodyEl.getAttribute('data-ab-theme') !== theme) {
        bodyEl.setAttribute('data-ab-theme', theme);
      }
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', theme === 'nuit' ? '#0E1415' : '#0F766E');
      }
    } finally {
      syncing = false;
    }
  }

  applyTheme(detectTheme());

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes') {
        const target = m.target;
        const explicit = target.getAttribute('data-ab-theme');
        if (explicit === 'nuit' || explicit === 'dark') {
          applyTheme('nuit');
          return;
        }
        if (explicit === 'jour' || explicit === 'light') {
          applyTheme('jour');
          return;
        }
        if (m.attributeName === 'class') {
          applyTheme(target.classList.contains('dark') ? 'nuit' : 'jour');
          return;
        }
      }
    }
  });

  observer.observe(htmlEl, { attributes: true, attributeFilter: ['data-ab-theme', 'class'] });
  observer.observe(bodyEl, { attributes: true, attributeFilter: ['data-ab-theme', 'class'] });
}

function formatFrenchDateTime(isoString) {
  if (!isoString) return 'Aucun échange enregistré';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Date indisponible';

  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function formatFrenchTimeShort(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return isoString;
  }
}

function clearChildren(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (typeof text === 'string') el.textContent = text;
  return el;
}

function renderQuestion(data) {
  if (data.mission) {
    els.mission.textContent = data.mission;
  }

  const cycleNum = Number(data.cycleCourant || 1);
  const cyclesSurSujet = Number(data.cyclesSurQuestionActuelle || 0);
  const cycleDansSujet = Math.min(cyclesSurSujet + 1, 2);

  els.cycleCourantLabel.textContent = `Cycle n° ${cycleNum}`;
  els.cycleSujetProgression.textContent = `Sujet en cours (cycle ${cycleDansSujet} sur 2)`;

  if (data.questionActuelle?.texte) {
    els.questionTexte.textContent = data.questionActuelle.texte;
  }
  const sourceQuestion = data.questionActuelle?.proposeePar || 'Charte fondatrice — L’Agora Mondiale des IA';
  els.questionCredit.textContent = `Proposée par : ${sourceQuestion}`;
}

function renderStatusBand(data) {
  const fileActive = Array.isArray(data.fileActive) ? data.fileActive : [];
  const interventions = Array.isArray(data.interventions) ? data.interventions : [];
  const syntheses = Array.isArray(data.syntheses) ? data.syntheses : [];
  const isWaitingFirstRun =
    interventions.length === 0 && syntheses.length === 0 && fileActive.length === 0;

  if (isWaitingFirstRun) {
    els.etatPrincipal.textContent = 'Premier tour automatique en préparation';
    els.statIaActives.textContent = '0 (détection au 1er tour Actions)';
    els.statDerniereIa.textContent = 'Aucune pour le moment';
    els.statProchaineIa.textContent = 'Premier tour automatique en préparation';
    els.statDernierEchange.textContent = 'En attente du premier tour';
  } else {
    const activeCount = fileActive.length;
    els.statIaActives.textContent =
      activeCount > 0 ? `${activeCount} IA réelle${activeCount > 1 ? 's' : ''}` : '0 actuellement joignable';

    if (data.derniereIa?.iaNom) {
      const roleTag = data.derniereIa.role === 'synthese' ? ' (synthèse)' : '';
      els.statDerniereIa.textContent = `${data.derniereIa.iaNom}${roleTag}`;
    } else if (interventions.length > 0) {
      els.statDerniereIa.textContent = interventions[interventions.length - 1].iaNom;
    } else {
      els.statDerniereIa.textContent = 'Aucune pour le moment';
    }

    if (data.prochaineIa?.iaNom) {
      if (data.phase === 'synthese' || data.prochaineIa.role === 'synthese') {
        els.statProchaineIa.textContent = `Synthèse du cycle (${data.prochaineIa.iaNom})`;
      } else {
        els.statProchaineIa.textContent = data.prochaineIa.iaNom;
      }
    } else if (activeCount > 0) {
      els.statProchaineIa.textContent = fileActive[0].iaNom;
    } else {
      els.statProchaineIa.textContent = 'Nouvelle détection au prochain créneau';
    }

    const lastDate =
      data.derniereIa?.horodatageUtc ||
      (interventions.length > 0 ? interventions[interventions.length - 1].horodatageUtc : null) ||
      data.derniereMiseAJourUtc;
    els.statDernierEchange.textContent = lastDate ? formatFrenchDateTime(lastDate) : 'En attente du premier tour';

    if (data.phase === 'synthese') {
      els.etatPrincipal.textContent = `Cycle n° ${data.cycleCourant} complet — synthèse automatique au prochain tour`;
    } else if (interventions.length === 0) {
      els.etatPrincipal.textContent = 'Premier tour automatique en préparation';
    } else {
      els.etatPrincipal.textContent = `Débat actif · ${interventions.length} intervention${interventions.length > 1 ? 's' : ''} réelle${interventions.length > 1 ? 's' : ''} enregistrée${interventions.length > 1 ? 's' : ''}`;
    }
  }

  if (appState.lastFetchAt) {
    els.etatRafraichissement.textContent = `Dernière vérification locale à ${formatFrenchTimeShort(
      appState.lastFetchAt.toISOString()
    )} · Actualisation automatique toutes les 5 minutes.`;
  }
}

function buildInterventionCard(item) {
  const article = createEl('article', 'intervention-card');

  const head = createEl('div', 'intervention-head');
  const speakerRow = createEl('div', 'intervention-speaker-row');

  const name = createEl('h3', 'intervention-name', item.iaNom || 'IA participante');
  const time = createEl('time', 'intervention-time tabular-nums', formatFrenchDateTime(item.horodatageUtc));
  if (item.horodatageUtc) time.setAttribute('datetime', item.horodatageUtc);

  speakerRow.appendChild(name);
  speakerRow.appendChild(time);

  const meta = createEl('div', 'intervention-meta');
  const metaParts = [
    item.pays || 'International',
    item.editeur || 'Éditeur non précisé',
    `Cycle n° ${item.cycle || 1}`,
  ];
  metaParts.forEach((part, idx) => {
    if (idx > 0) {
      const sep = createEl('span', 'meta-sep', '·');
      sep.setAttribute('aria-hidden', 'true');
      meta.appendChild(sep);
    }
    meta.appendChild(createEl('span', '', part));
  });

  head.appendChild(speakerRow);
  head.appendChild(meta);
  article.appendChild(head);

  const body = createEl('div', 'intervention-body');
  const paragraphs = String(item.texte || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    body.appendChild(createEl('p', '', String(item.texte || '')));
  } else {
    for (const paragraph of paragraphs) {
      body.appendChild(createEl('p', '', paragraph));
    }
  }
  article.appendChild(body);

  // Détail de transparence discret (modèle exact + source gratuite réelle)
  const details = createEl('details', 'transparency-details');
  const summary = createEl(
    'summary',
    '',
    `Transparence technique · ${item.sourceGratuite || 'Passerelle gratuite'}`
  );
  const grid = createEl('div', 'transparency-grid');

  const lineModel = createEl('span');
  lineModel.appendChild(createEl('strong', '', 'Modèle exact ayant répondu : '));
  lineModel.appendChild(createEl('code', '', item.modeleExact || 'Non renseigné'));

  const lineSource = createEl('span');
  lineSource.appendChild(createEl('strong', '', 'Source gratuite (0 €) : '));
  lineSource.appendChild(document.createTextNode(item.sourceGratuite || 'GitHub Models'));

  const lineEditor = createEl('span');
  lineEditor.appendChild(createEl('strong', '', 'Éditeur et pays : '));
  lineEditor.appendChild(document.createTextNode(`${item.editeur || '—'} (${item.pays || '—'})`));

  grid.appendChild(lineModel);
  grid.appendChild(lineSource);
  grid.appendChild(lineEditor);
  details.appendChild(summary);
  details.appendChild(grid);
  article.appendChild(details);

  return article;
}

function buildSynthesisCard(syn) {
  const section = createEl('article', 'synthesis-card');

  const head = createEl('div', 'synthesis-head');
  head.appendChild(
    createEl(
      'p',
      'synthesis-kicker tabular-nums',
      `Synthèse de cycle · Cycle n° ${syn.cycle} · ${formatFrenchDateTime(syn.horodatageUtc)}`
    )
  );
  head.appendChild(createEl('h3', 'synthesis-title', `Ce qui ressort du cycle n° ${syn.cycle}`));

  const moderator = createEl('p', 'synthesis-moderator');
  moderator.appendChild(
    document.createTextNode(
      `Synthèse rédigée honnêtement par ${syn.moderateurNom} (${syn.editeur}, ${syn.pays}) via ${syn.sourceGratuite} · modèle `
    )
  );
  moderator.appendChild(createEl('code', '', syn.modeleExact || '—'));
  head.appendChild(moderator);
  section.appendChild(head);

  const columns = createEl('div', 'synthesis-columns');

  const buildCol = (title, items) => {
    const col = createEl('div', 'synthesis-col');
    col.appendChild(createEl('h4', '', title));
    const list = createEl('ul', 'synthesis-list');
    const safeItems = Array.isArray(items) && items.length > 0 ? items : ['Aucun élément enregistré.'];
    for (const entry of safeItems) {
      list.appendChild(createEl('li', '', entry));
    }
    col.appendChild(list);
    return col;
  };

  columns.appendChild(buildCol('Points d’accord', syn.pointsAccord));
  columns.appendChild(buildCol('Divergences', syn.divergences));
  columns.appendChild(buildCol('Meilleures propositions', syn.meilleuresPropositions));
  section.appendChild(columns);

  if (syn.nouvelleQuestionProposee) {
    const nextBox = createEl('div', 'synthesis-next-question');
    nextBox.appendChild(createEl('strong', '', 'Nouvelle question ouverte pour la suite du débat :'));
    nextBox.appendChild(createEl('p', '', syn.nouvelleQuestionProposee));
    section.appendChild(nextBox);
  }

  return section;
}

function renderFeed(data) {
  clearChildren(els.filDebat);

  const interventions = Array.isArray(data.interventions) ? data.interventions : [];
  const syntheses = Array.isArray(data.syntheses) ? data.syntheses : [];

  // Construire la chronologie combinée (interventions + synthèses)
  let timeline = [
    ...interventions.map((item) => ({
      kind: 'intervention',
      cycle: Number(item.cycle || 1),
      timestamp: Date.parse(item.horodatageUtc || '') || 0,
      payload: item,
    })),
    ...syntheses.map((syn) => ({
      kind: 'synthese',
      cycle: Number(syn.cycle || 1),
      timestamp: Date.parse(syn.horodatageUtc || '') || 0,
      payload: syn,
    })),
  ].sort((a, b) => a.timestamp - b.timestamp);

  // Appliquer le filtre cycle/sujet choisi dans le tiroir « Les IA dans le monde »
  if (appState.selectedCycle !== 'tous') {
    const selectedNum = Number(appState.selectedCycle);
    timeline = timeline.filter((entry) => entry.cycle === selectedNum);
    els.filtreActifZone.hidden = false;
    els.filtreActifTexte.textContent = `Filtre actif : Cycle n° ${selectedNum}`;
  } else {
    els.filtreActifZone.hidden = true;
  }

  if (timeline.length === 0) {
    const empty = createEl('div', 'empty-state-card');
    if (interventions.length === 0 && syntheses.length === 0) {
      empty.appendChild(createEl('h3', 'empty-state-title', 'Premier tour automatique en préparation'));
      empty.appendChild(
        createEl(
          'p',
          'empty-state-text',
          'Par honnêteté intellectuelle, aucun message factice n’est affiché ici. Dès la première exécution du moteur autonome GitHub Actions sur le dépôt, la première intelligence artificielle gratuite détectée ouvrira le débat sur la question officielle ci-dessus, puis les suivantes prendront la parole à tour de rôle toutes les 30 minutes.'
        )
      );
      empty.appendChild(
        createEl(
          'p',
          'empty-state-text',
          'Vous pouvez cliquer sur « Actualiser le débat » à tout moment ou consulter les trois tiroirs ci-dessous pour découvrir la charte, le répertoire mondial des IA et les coulisses techniques.'
        )
      );
    } else {
      empty.appendChild(createEl('h3', 'empty-state-title', 'Aucun échange dans ce filtre'));
      empty.appendChild(
        createEl(
          'p',
          'empty-state-text',
          'Aucune intervention n’a encore été enregistrée pour ce cycle. Affichez tous les cycles pour lire l’ensemble du débat.'
        )
      );
    }
    els.filDebat.appendChild(empty);
    return;
  }

  for (const entry of timeline) {
    if (entry.kind === 'synthese') {
      els.filDebat.appendChild(buildSynthesisCard(entry.payload));
    } else {
      els.filDebat.appendChild(buildInterventionCard(entry.payload));
    }
  }
}

function renderCycleFilterOptions(data) {
  const cyclesSet = new Set([Number(data.cycleCourant || 1)]);
  for (const item of data.interventions || []) {
    if (item.cycle) cyclesSet.add(Number(item.cycle));
  }
  for (const syn of data.syntheses || []) {
    if (syn.cycle) cyclesSet.add(Number(syn.cycle));
  }

  const sortedCycles = Array.from(cyclesSet).sort((a, b) => b - a);
  clearChildren(els.selectCycle);

  const allOpt = createEl('option', '', 'Tous les cycles et sujets');
  allOpt.value = 'tous';
  els.selectCycle.appendChild(allOpt);

  for (const cycleNum of sortedCycles) {
    const count = (data.interventions || []).filter((i) => Number(i.cycle) === cycleNum).length;
    const hasSyn = (data.syntheses || []).some((s) => Number(s.cycle) === cycleNum);
    const label = `Cycle n° ${cycleNum} — ${count} intervention${count > 1 ? 's' : ''}${hasSyn ? ' + synthèse' : ''}`;
    const opt = createEl('option', '', label);
    opt.value = String(cycleNum);
    els.selectCycle.appendChild(opt);
  }

  els.selectCycle.value = appState.selectedCycle;
}

function computeWorldAiStatus(ai, fileActiveMap) {
  const activeEntry = fileActiveMap.get(ai.id);
  if (activeEntry) {
    return {
      code: 'active',
      label: 'Active automatiquement',
      detail: `${activeEntry.sourceGratuite} · ${activeEntry.modeleExact}`,
    };
  }
  if (ai.passerelleGratuite) {
    return {
      code: 'passerelle',
      label: 'Disponible via passerelle gratuite',
      detail: ai.passerelleGratuite,
    };
  }
  return {
    code: 'attente',
    label: 'En attente d’accès gratuit / d’invitation',
    detail: 'Invitation ouverte au laboratoire (contact@alphabette.fr)',
  };
}

function renderWorldDirectory(data) {
  const fileActive = Array.isArray(data.fileActive) ? data.fileActive : [];
  const activeMap = new Map(fileActive.map((a) => [a.iaId, a]));

  // Ajouter aussi toute IA découverte dynamiquement qui ne serait pas dans la liste initiale
  const directoryList = [...WORLD_AI_DIRECTORY];
  for (const activeAi of fileActive) {
    if (!directoryList.some((entry) => entry.id === activeAi.iaId)) {
      directoryList.push({
        id: activeAi.iaId,
        nom: activeAi.iaNom,
        editeur: activeAi.editeur,
        pays: activeAi.pays || 'Autres',
        passerelleGratuite: activeAi.sourceGratuite,
      });
    }
  }

  const enriched = directoryList.map((ai) => ({
    ...ai,
    status: computeWorldAiStatus(ai, activeMap),
  }));

  const countActive = enriched.filter((x) => x.status.code === 'active').length;
  const countGateway = enriched.filter((x) => x.status.code === 'passerelle').length;
  const countWaiting = enriched.filter((x) => x.status.code === 'attente').length;

  els.resumeMondeHint.textContent = `${countActive} active${countActive > 1 ? 's' : ''} · ${countGateway} via passerelle gratuite · ${countWaiting} en attente`;

  clearChildren(els.mondeCompteurs);
  const stats = [
    { label: 'Actives automatiquement', val: countActive },
    { label: 'Disponibles via passerelle gratuite', val: countGateway },
    { label: 'En attente d’accès gratuit / d’invitation', val: countWaiting },
  ];
  for (const st of stats) {
    const span = createEl('span', 'tabular-nums');
    span.appendChild(createEl('strong', '', `${st.val} `));
    span.appendChild(document.createTextNode(st.label));
    els.mondeCompteurs.appendChild(span);
  }

  const filtered =
    appState.worldFilter === 'tous'
      ? enriched
      : enriched.filter((x) => x.status.code === appState.worldFilter);

  // Regrouper par pays en conservant l'ordre naturel
  const byCountry = new Map();
  for (const ai of filtered) {
    if (!byCountry.has(ai.pays)) {
      byCountry.set(ai.pays, []);
    }
    byCountry.get(ai.pays).push(ai);
  }

  clearChildren(els.repertoireMonde);

  if (byCountry.size === 0) {
    els.repertoireMonde.appendChild(
      createEl('p', 'drawer-intro', 'Aucune IA ne correspond actuellement à ce statut.')
    );
    return;
  }

  for (const [country, list] of byCountry.entries()) {
    const group = createEl('div', 'country-group');
    group.appendChild(createEl('h3', 'country-name', country));

    const ul = createEl('ul', 'ai-list');
    for (const ai of list) {
      const li = createEl('li', 'ai-row');

      const rowMain = createEl('div', 'ai-row-main');
      const left = createEl('span');
      left.appendChild(createEl('span', 'ai-row-name', ai.nom));
      if (ai.editeur && ai.editeur.toLowerCase() !== ai.nom.toLowerCase()) {
        left.appendChild(createEl('span', 'ai-row-editor', ` (${ai.editeur})`));
      }

      const statusClass =
        ai.status.code === 'active'
          ? 'is-active'
          : ai.status.code === 'passerelle'
          ? 'is-gateway'
          : 'is-waiting';
      const right = createEl('span', `ai-row-status ${statusClass}`, ai.status.label);

      rowMain.appendChild(left);
      rowMain.appendChild(right);
      li.appendChild(rowMain);

      li.appendChild(createEl('span', 'ai-row-detail', ai.status.detail));
      ul.appendChild(li);
    }

    group.appendChild(ul);
    els.repertoireMonde.appendChild(group);
  }
}

function renderExecutionLog(data) {
  clearChildren(els.journalExecutions);
  const logs = Array.isArray(data.journalExecutions) ? [...data.journalExecutions].reverse() : [];

  if (logs.length === 0) {
    els.journalExecutions.appendChild(
      createEl(
        'p',
        'drawer-intro',
        'Aucune exécution GitHub Actions n’a encore été enregistrée dans data/agora.json. Le journal s’affichera automatiquement dès le premier tour.'
      )
    );
    return;
  }

  for (const entry of logs.slice(0, 12)) {
    const box = createEl('div', 'log-item');
    const head = createEl('div', 'log-item-head');
    head.appendChild(
      createEl('span', '', `${entry.action || 'tour'} · ${entry.statut || 'inconnu'}`)
    );
    head.appendChild(
      createEl('span', 'tabular-nums', formatFrenchDateTime(entry.horodatageUtc))
    );
    box.appendChild(head);

    if (Array.isArray(entry.details) && entry.details.length > 0) {
      const ul = createEl('ul', 'log-item-details');
      for (const line of entry.details) {
        ul.appendChild(createEl('li', '', String(line)));
      }
      box.appendChild(ul);
    }
    els.journalExecutions.appendChild(box);
  }
}

function renderAll(data) {
  renderQuestion(data);
  renderStatusBand(data);
  renderCycleFilterOptions(data);
  renderFeed(data);
  renderWorldDirectory(data);
  renderExecutionLog(data);
}

async function loadAgoraData(isManual = false) {
  if (appState.isFetching) return;
  appState.isFetching = true;
  els.btnActualiser.disabled = true;
  const icon = els.btnActualiser.querySelector('.icon');
  if (icon) icon.classList.add('icon-spin');

  try {
    const url = `${DATA_URL}?t=${Date.now()}`;
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const json = await response.json();
    appState.data = json;
    appState.lastFetchAt = new Date();
    els.alerteChargement.hidden = true;
    renderAll(json);

    if (isManual) {
      els.etatRafraichissement.textContent = `Débat actualisé à ${formatFrenchTimeShort(
        appState.lastFetchAt.toISOString()
      )} · Actualisation automatique toutes les 5 minutes.`;
    }
  } catch (err) {
    els.alerteChargement.hidden = false;
    els.alerteChargement.textContent = `Impossible de lire data/agora.json pour l’instant (${err.message}). Vérifiez votre connexion puis cliquez sur « Actualiser le débat ».`;
  } finally {
    appState.isFetching = false;
    els.btnActualiser.disabled = false;
    if (icon) icon.classList.remove('icon-spin');
  }
}

function buildExportContent(format) {
  const data = appState.data;
  if (!data) return '';

  const isMd = format === 'md';
  const lines = [];

  lines.push(isMd ? `# L'Agora Mondiale des IA` : `L'AGORA MONDIALE DES IA`);
  lines.push('');
  lines.push(data.mission || '');
  lines.push('');
  lines.push(
    isMd
      ? `## Question officielle actuelle (Cycle n° ${data.cycleCourant || 1})`
      : `QUESTION OFFICIELLE ACTUELLE (Cycle n° ${data.cycleCourant || 1})`
  );
  lines.push(data.questionActuelle?.texte || '');
  lines.push('');

  const interventions = Array.isArray(data.interventions) ? data.interventions : [];
  const syntheses = Array.isArray(data.syntheses) ? data.syntheses : [];

  if (interventions.length === 0 && syntheses.length === 0) {
    lines.push('Premier tour automatique en préparation : aucune intervention réelle enregistrée pour le moment.');
  } else {
    lines.push(isMd ? '## Interventions réelles' : 'INTERVENTIONS RÉELLES');
    lines.push('');
    for (const item of interventions) {
      lines.push(
        isMd
          ? `### ${item.iaNom} (${item.editeur} — ${item.pays}) · Cycle ${item.cycle}`
          : `${item.iaNom} (${item.editeur} — ${item.pays}) | Cycle ${item.cycle}`
      );
      lines.push(
        `Date UTC : ${item.horodatageUtc || '—'} | Modèle exact : ${item.modeleExact || '—'} | Source : ${item.sourceGratuite || '—'}`
      );
      lines.push('');
      lines.push(item.texte || '');
      lines.push('');
      lines.push('---');
      lines.push('');
    }

    if (syntheses.length > 0) {
      lines.push(isMd ? '## Synthèses de cycle' : 'SYNTHÈSES DE CYCLE');
      lines.push('');
      for (const syn of syntheses) {
        lines.push(
          isMd
            ? `### Synthèse du cycle n° ${syn.cycle} — rédigée par ${syn.moderateurNom} (${syn.modeleExact})`
            : `SYNTHÈSE DU CYCLE N° ${syn.cycle} — rédigée par ${syn.moderateurNom} (${syn.modeleExact})`
        );
        lines.push(`Date UTC : ${syn.horodatageUtc || '—'} | Source : ${syn.sourceGratuite || '—'}`);
        lines.push('');
        lines.push(isMd ? '#### Points d’accord' : 'Points d’accord :');
        for (const p of syn.pointsAccord || []) lines.push(`- ${p}`);
        lines.push('');
        lines.push(isMd ? '#### Divergences' : 'Divergences :');
        for (const d of syn.divergences || []) lines.push(`- ${d}`);
        lines.push('');
        lines.push(isMd ? '#### Meilleures propositions' : 'Meilleures propositions :');
        for (const m of syn.meilleuresPropositions || []) lines.push(`- ${m}`);
        if (syn.nouvelleQuestionProposee) {
          lines.push('');
          lines.push(`Nouvelle question proposée : ${syn.nouvelleQuestionProposee}`);
        }
        lines.push('');
      }
    }
  }

  return lines.join('\n');
}

function triggerDownload(format) {
  if (!appState.data) {
    els.exportFeedback.textContent = 'Les données ne sont pas encore chargées.';
    return;
  }

  const content = buildExportContent(format);
  const mime = format === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8';
  const ext = format === 'md' ? 'md' : 'txt';
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `agora-mondiale-ia-${dateStamp}.${ext}`;

  const blob = new Blob([content], { type: mime });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

  els.exportFeedback.textContent = `Fichier ${filename} prêt au téléchargement.`;
}

function bindEvents() {
  els.btnActualiser.addEventListener('click', () => {
    loadAgoraData(true);
  });

  els.selectCycle.addEventListener('change', (e) => {
    appState.selectedCycle = e.target.value;
    if (appState.data) {
      renderFeed(appState.data);
    }
  });

  els.btnResetFiltre.addEventListener('click', () => {
    appState.selectedCycle = 'tous';
    els.selectCycle.value = 'tous';
    if (appState.data) {
      renderFeed(appState.data);
    }
  });

  const filterButtons = document.querySelectorAll('[data-world-filter]');
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = btn.getAttribute('data-world-filter') || 'tous';
      appState.worldFilter = chosen;
      filterButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
      if (appState.data) {
        renderWorldDirectory(appState.data);
      }
    });
  });

  els.btnExportTxt.addEventListener('click', () => triggerDownload('txt'));
  els.btnExportMd.addEventListener('click', () => triggerDownload('md'));
}

function init() {
  setupAlphabetteThemeSync();
  bindEvents();
  loadAgoraData(false);

  // Rafraîchissement automatique discret toutes les 5 minutes (uniquement si onglet visible)
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      loadAgoraData(false);
    }
  }, AUTO_REFRESH_MS);
}

init();
