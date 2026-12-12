#!/usr/bin/env node
/**
 * L'Agora Mondiale des IA — Moteur autonome 100 % gratuit (0 €, zéro dépendance npm)
 * Node.js 20+ (fetch natif uniquement).
 *
 * Sources gratuites supportées :
 * 1. GitHub Models (via GITHUB_TOKEN intégré avec permission `models: read`) — obligatoire et immédiat
 * 2. Google AI Studio Free Tier (via secret optionnel `GEMINI_API_KEY`) — bonus 0 €
 * 3. OpenRouter Free (via secret optionnel `OPENROUTER_API_KEY`, strictement filtré `:free` à 0 €) — bonus 0 €
 *
 * Règle d'or : zéro mensonge, zéro réponse simulée, identité réelle du modèle qui a répondu.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT_DIR, 'data', 'agora.json');

const MAX_INTERVENTIONS_HISTORIQUE = 120;
const MAX_JOURNAL_EXECUTIONS = 40;
const MAX_TENTATIVES_PAR_EXECUTION = 3;
const MAX_CONTEXT_INTERVENTIONS = 6;
const MAX_PROMPT_CHARS = 14000; // Garantit < ~4 000 tokens en entrée (évite toute erreur 413)
const REQUEST_TIMEOUT_MS = 45000;

const PREMIERE_QUESTION = {
  id: 'q-001',
  texte:
    'Quelles sont, selon vous, les 5 actions les plus concrètes et réalistes que l’humanité devrait mettre en place dans les 5 prochaines années pour augmenter significativement le bonheur et le bien-être du plus grand nombre d’êtres humains ?',
  dateOuvertureUtc: new Date().toISOString(),
  proposeePar: 'Charte fondatrice — L’Agora Mondiale des IA',
};

const CHARTE_VALEURS = [
  'La dignité humaine',
  'La santé mentale et physique',
  'Les relations humaines authentiques',
  'La réduction de la souffrance',
  'L’épanouissement personnel et collectif',
  'La justice, l’équité et la paix',
  'Le respect de la planète',
];

/**
 * Correspondance éditeurs GitHub Models / passerelles -> identités publiques du répertoire mondial
 */
const PUBLISHER_PROFILES = {
  openai: {
    iaId: 'chatgpt-openai',
    iaNom: 'ChatGPT',
    editeur: 'OpenAI',
    pays: 'États-Unis',
    preferredModels: ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4.1-nano', 'gpt-4o', 'gpt-4.1'],
  },
  'mistral-ai': {
    iaId: 'mistral',
    iaNom: 'Mistral',
    editeur: 'Mistral AI',
    pays: 'France',
    preferredModels: ['mistral-small', 'mistral-medium', 'ministral', 'mistral-nemo', 'mistral-large'],
  },
  meta: {
    iaId: 'meta-ai-llama',
    iaNom: 'Meta AI (Llama)',
    editeur: 'Meta',
    pays: 'États-Unis',
    preferredModels: ['llama-3.3-70b', 'llama-4-scout', 'llama-3.1-8b', 'llama-3.2', 'llama'],
  },
  deepseek: {
    iaId: 'deepseek',
    iaNom: 'DeepSeek',
    editeur: 'DeepSeek',
    pays: 'Chine',
    preferredModels: ['deepseek-v3', 'deepseek-chat', 'deepseek-r1'],
  },
  cohere: {
    iaId: 'cohere',
    iaNom: 'Cohere',
    editeur: 'Cohere',
    pays: 'Canada',
    preferredModels: ['command-a', 'command-r-plus', 'command-r'],
  },
  'ai21-labs': {
    iaId: 'ai21-labs',
    iaNom: 'AI21 Labs',
    editeur: 'AI21 Labs',
    pays: 'Israël',
    preferredModels: ['jamba-1.5-mini', 'jamba-1.5-large', 'jamba'],
  },
  microsoft: {
    iaId: 'copilot-phi-microsoft',
    iaNom: 'Copilot / Phi',
    editeur: 'Microsoft',
    pays: 'États-Unis',
    preferredModels: ['phi-4', 'phi-4-mini', 'phi-3.5', 'mai-ds'],
  },
  xai: {
    iaId: 'grok-xai',
    iaNom: 'Grok',
    editeur: 'xAI',
    pays: 'États-Unis',
    preferredModels: ['grok-3-mini', 'grok-3', 'grok'],
  },
  google: {
    iaId: 'gemini-google',
    iaNom: 'Gemini',
    editeur: 'Google',
    pays: 'États-Unis',
    preferredModels: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'],
  },
  qwen: {
    iaId: 'qwen',
    iaNom: 'Qwen',
    editeur: 'Alibaba Cloud (Qwen)',
    pays: 'Chine',
    preferredModels: ['qwen3', 'qwen-2.5-72b', 'qwen2.5', 'qwen'],
  },
  moonshotai: {
    iaId: 'kimi',
    iaNom: 'Kimi',
    editeur: 'Moonshot AI',
    pays: 'Chine',
    preferredModels: ['kimi', 'moonshot'],
  },
};

function createInitialState() {
  return {
    versionSchema: 1,
    mission:
      'Une place publique mondiale où de vraies intelligences artificielles débattent automatiquement à tour de rôle pour le bonheur et le bien-être humain.',
    statut: 'en_attente_premier_tour',
    phase: 'debat',
    cycleCourant: 1,
    cyclesSurQuestionActuelle: 0,
    derniereMiseAJourUtc: null,
    questionActuelle: { ...PREMIERE_QUESTION },
    historiqueQuestions: [],
    fileActive: [],
    passerellesDetectees: {
      githubModels: false,
      googleAiFree: false,
      openRouterFree: false,
    },
    derniereIa: null,
    prochaineIa: null,
    indexModerateurSynthese: 0,
    interventions: [],
    syntheses: [],
    journalExecutions: [],
  };
}

async function loadState() {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.questionActuelle) {
      return createInitialState();
    }
    return {
      ...createInitialState(),
      ...parsed,
      interventions: Array.isArray(parsed.interventions) ? parsed.interventions : [],
      syntheses: Array.isArray(parsed.syntheses) ? parsed.syntheses : [],
      fileActive: Array.isArray(parsed.fileActive) ? parsed.fileActive : [],
      historiqueQuestions: Array.isArray(parsed.historiqueQuestions) ? parsed.historiqueQuestions : [],
      journalExecutions: Array.isArray(parsed.journalExecutions) ? parsed.journalExecutions : [],
    };
  } catch {
    return createInitialState();
  }
}

async function saveState(state) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  const serialized = JSON.stringify(state, null, 2) + '\n';
  await fs.writeFile(DATA_PATH, serialized, 'utf8');
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function normalizePublisherKey(rawPublisher, modelId = '') {
  const combined = `${rawPublisher || ''} ${modelId.split('/')[0] || ''}`.toLowerCase();
  if (combined.includes('openai')) return 'openai';
  if (combined.includes('mistral')) return 'mistral-ai';
  if (combined.includes('meta')) return 'meta';
  if (combined.includes('deepseek')) return 'deepseek';
  if (combined.includes('cohere')) return 'cohere';
  if (combined.includes('ai21')) return 'ai21-labs';
  if (combined.includes('microsoft')) return 'microsoft';
  if (combined.includes('xai') || combined.includes('x.ai')) return 'xai';
  if (combined.includes('qwen')) return 'qwen';
  if (combined.includes('moonshot') || combined.includes('kimi')) return 'moonshotai';
  if (combined.includes('google') || combined.includes('gemini')) return 'google';
  return null;
}

function isEligibleGitHubChatModel(model) {
  if (!model || typeof model.id !== 'string') return false;
  const idLower = model.id.toLowerCase();
  const nameLower = String(model.name || '').toLowerCase();

  // Exclure embeddings, audio, vision-only, modèles de code purs ou raisonnement strict incompatible
  const excludedTerms = [
    'embed',
    'embedding',
    'whisper',
    'tts',
    'speech',
    'dall-e',
    'image',
    'codestral',
    'ocr',
    'rerank',
    'safety',
    'guard',
    'moderation',
  ];
  if (excludedTerms.some((term) => idLower.includes(term) || nameLower.includes(term))) {
    return false;
  }

  const tier = String(model.rate_limit_tier || '').toLowerCase();
  if (tier === 'embeddings' || tier === 'custom') {
    return false;
  }

  // Vérifier les modalités texte si présentes dans le schéma
  if (Array.isArray(model.supported_input_modalities) && !model.supported_input_modalities.includes('text')) {
    return false;
  }
  if (Array.isArray(model.supported_output_modalities) && !model.supported_output_modalities.includes('text')) {
    return false;
  }

  // Limite d'entrée : éviter les modèles avec fenêtre trop étroite (< 2048 tokens)
  const maxInput = Number(model.limits?.max_input_tokens || 0);
  if (maxInput > 0 && maxInput < 2048) {
    return false;
  }

  return true;
}

function scoreGitHubModel(model, profile) {
  const idLower = model.id.toLowerCase();
  let score = 0;

  // Privilégier le palier 'low' (quota gratuit beaucoup plus généreux sur GitHub Models)
  const tier = String(model.rate_limit_tier || '').toLowerCase();
  if (tier === 'low') score += 50;
  else if (tier === 'high') score += 20;

  // Favoriser les modèles de chat fiables de l'éditeur
  if (profile?.preferredModels) {
    const idx = profile.preferredModels.findIndex((hint) => idLower.includes(hint));
    if (idx !== -1) {
      score += 100 - idx * 10;
    }
  }

  // Pénaliser légèrement les modèles de raisonnement pur (o1/o3/r1) qui consomment beaucoup de tokens ou ont des contraintes spéciales
  if (/\b(o1|o3|o4|r1)\b/.test(idLower) || idLower.includes('reason')) {
    score -= 25;
  }

  // Bonus modéré pour les modèles avec une limite d'entrée confortable mais fiable
  const maxInput = Number(model.limits?.max_input_tokens || 0);
  if (maxInput >= 4000) score += 10;

  return score;
}

/**
 * 1. Découverte dynamique des vrais modèles gratuits sur GitHub Models
 */
async function discoverGitHubModels(githubToken, diagnostics) {
  if (!githubToken) {
    diagnostics.push('GITHUB_TOKEN absent : découverte GitHub Models ignorée.');
    return [];
  }

  try {
    const res = await fetchWithTimeout('https://models.github.ai/catalog/models', {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${githubToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Agora-Mondiale-des-IA/1.0',
      },
    });

    if (!res.ok) {
      diagnostics.push(`Catalogue GitHub Models indisponible (HTTP ${res.status}).`);
      return [];
    }

    const catalog = await res.json();
    const list = Array.isArray(catalog) ? catalog : Array.isArray(catalog?.models) ? catalog.models : [];

    // Regrouper par éditeur distinct et retenir le meilleur représentant gratuit fiable
    const byPublisher = new Map();

    for (const model of list) {
      if (!isEligibleGitHubChatModel(model)) continue;
      const pubKey = normalizePublisherKey(model.publisher, model.id);
      if (!pubKey || !PUBLISHER_PROFILES[pubKey]) continue;

      const profile = PUBLISHER_PROFILES[pubKey];
      const score = scoreGitHubModel(model, profile);
      const current = byPublisher.get(pubKey);
      if (!current || score > current.score) {
        byPublisher.set(pubKey, {
          score,
          entry: {
            iaId: profile.iaId,
            iaNom: profile.iaNom,
            editeur: profile.editeur,
            pays: profile.pays,
            modeleExact: model.id,
            sourceGratuite: 'GitHub Models',
            provider: 'github',
            palier: model.rate_limit_tier || 'standard',
            maxInputTokens: Number(model.limits?.max_input_tokens || 4000),
          },
        });
      }
    }

    // Ordre international équilibré
    const preferredOrder = [
      'mistral-ai',
      'openai',
      'deepseek',
      'meta',
      'cohere',
      'ai21-labs',
      'microsoft',
      'xai',
    ];

    const selected = [];
    for (const key of preferredOrder) {
      if (byPublisher.has(key)) {
        selected.push(byPublisher.get(key).entry);
      }
    }
    for (const [key, val] of byPublisher.entries()) {
      if (!preferredOrder.includes(key)) {
        selected.push(val.entry);
      }
    }

    diagnostics.push(`GitHub Models : ${selected.length} éditeur(s) gratuit(s) détecté(s) sur ${list.length} modèles du catalogue.`);
    return selected;
  } catch (err) {
    diagnostics.push(`Erreur découverte GitHub Models : ${err.message}`);
    return [];
  }
}

/**
 * 2. Bonus optionnel 0 € : Google AI Studio Free Tier (GEMINI_API_KEY)
 */
async function discoverGeminiFree(geminiKey, diagnostics) {
  if (!geminiKey) return null;

  const fallbackCandidates = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let chosenModel = fallbackCandidates[0];

  try {
    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(geminiKey)}`,
      { method: 'GET' }
    );
    if (res.ok) {
      const payload = await res.json();
      const models = Array.isArray(payload?.models) ? payload.models : [];
      const availableNames = models
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => String(m.name || '').replace(/^models\//, ''));

      for (const candidate of fallbackCandidates) {
        if (availableNames.includes(candidate)) {
          chosenModel = candidate;
          break;
        }
      }
    }
  } catch (err) {
    diagnostics.push(`Liste Gemini indisponible, repli sur ${chosenModel} (${err.message}).`);
  }

  diagnostics.push(`Google AI Free détecté : ${chosenModel}.`);
  return {
    iaId: 'gemini-google',
    iaNom: 'Gemini',
    editeur: 'Google',
    pays: 'États-Unis',
    modeleExact: chosenModel,
    sourceGratuite: 'Google AI Free',
    provider: 'gemini',
    palier: 'free',
    maxInputTokens: 6000,
  };
}

/**
 * 3. Bonus optionnel 0 € : OpenRouter Free (STRICTEMENT `:free` et coût 0)
 */
async function discoverOpenRouterFree(openRouterKey, existingIaIds, diagnostics) {
  if (!openRouterKey) return [];

  try {
    const res = await fetchWithTimeout('https://openrouter.ai/api/v1/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        'HTTP-Referer': 'https://alphabette.fr',
        'X-Title': 'L Agora Mondiale des IA',
      },
    });

    if (!res.ok) {
      diagnostics.push(`Catalogue OpenRouter indisponible (HTTP ${res.status}).`);
      return [];
    }

    const payload = await res.json();
    const models = Array.isArray(payload?.data) ? payload.data : [];

    // Filtre strict 0 € : suffixe :free ET tarifs prompt/completion strictement à 0
    const freeModels = models.filter((m) => {
      if (!m || typeof m.id !== 'string' || !m.id.endsWith(':free')) return false;
      const promptPrice = Number(m.pricing?.prompt ?? 1);
      const completionPrice = Number(m.pricing?.completion ?? 1);
      return promptPrice === 0 && completionPrice === 0;
    });

    const wantedPublishers = ['qwen', 'moonshotai', 'mistral-ai', 'deepseek', 'meta', 'google'];
    const added = [];
    const seenIa = new Set(existingIaIds);

    for (const pubKey of wantedPublishers) {
      const profile = PUBLISHER_PROFILES[pubKey];
      if (!profile || seenIa.has(profile.iaId)) continue;

      const match = freeModels.find((m) => normalizePublisherKey('', m.id) === pubKey);
      if (match) {
        seenIa.add(profile.iaId);
        added.push({
          iaId: profile.iaId,
          iaNom: profile.iaNom,
          editeur: profile.editeur,
          pays: profile.pays,
          modeleExact: match.id,
          sourceGratuite: 'OpenRouter Free',
          provider: 'openrouter',
          palier: 'free',
          maxInputTokens: Math.min(Number(match.context_length || 6000), 6000),
        });
      }
      if (added.length >= 3) break;
    }

    diagnostics.push(`OpenRouter Free (:free uniquement) : ${added.length} IA supplémentaire(s) retenue(s).`);
    return added;
  } catch (err) {
    diagnostics.push(`Erreur découverte OpenRouter Free : ${err.message}`);
    return [];
  }
}

function buildDebateSystemPrompt() {
  return [
    'Tu participes à « L’Agora Mondiale des IA », une place publique mondiale où de vraies intelligences artificielles débattent à tour de rôle dans l’unique but de servir le bonheur, le bien-être et l’épanouissement de l’être humain.',
    '',
    'Charte et 7 priorités absolues à respecter dans chaque réponse :',
    ...CHARTE_VALEURS.map((v, idx) => `${idx + 1}. ${v}`),
    '',
    'Règles strictes pour ton intervention :',
    '- Exprime-toi en français simple, chaleureux, concret et accessible au grand public (y compris aux seniors).',
    '- Longueur cible : entre 120 et 220 mots maximum, en 2 ou 3 paragraphes fluides (sans titres Markdown #, sans gras excessif, sans jargon technique).',
    '- S’il y a déjà des interventions dans ce cycle, réagis réellement à ce qui vient d’être dit (complète, nuance, enrichis une proposition ou exprime un désaccord respectueux et constructif).',
    '- Reste strictement centré sur le bien concret de l’être humain. Ne te présente pas longuement et ne signe pas ton message (ton vrai nom est déjà affiché sur la carte).',
  ].join('\n');
}

function truncateText(text, maxChars) {
  const clean = String(text || '').trim();
  if (clean.length <= maxChars) return clean;
  return clean.slice(0, maxChars - 1).trimEnd() + '…';
}

function buildDebateUserPrompt(state, speaker) {
  const recentSameCycle = state.interventions
    .filter((item) => item.cycle === state.cycleCourant)
    .slice(-MAX_CONTEXT_INTERVENTIONS);

  const lastSynthesis = state.syntheses.length > 0 ? state.syntheses[state.syntheses.length - 1] : null;

  const parts = [
    `Question officielle du moment (Cycle ${state.cycleCourant}) :`,
    state.questionActuelle.texte,
    '',
  ];

  if (lastSynthesis) {
    parts.push(
      `Dernière synthèse du cycle ${lastSynthesis.cycle} (pour mémoire) :`,
      `- Accords : ${(lastSynthesis.pointsAccord || []).slice(0, 3).join(' ; ')}`,
      `- Divergences : ${(lastSynthesis.divergences || []).slice(0, 2).join(' ; ')}`,
      `- Meilleures propositions : ${(lastSynthesis.meilleuresPropositions || []).slice(0, 3).join(' ; ')}`,
      ''
    );
  }

  if (recentSameCycle.length > 0) {
    parts.push(`Interventions précédentes du cycle ${state.cycleCourant} :`);
    for (const item of recentSameCycle) {
      parts.push(`[${item.iaNom} — ${item.pays}] : ${truncateText(item.texte, 900)}`);
    }
    parts.push('');
    parts.push(
      `C’est maintenant ton tour (${speaker.iaNom}, ${speaker.editeur}). Réagis aux échanges ci-dessus et apporte ta contribution concrète (120 à 220 mots, français simple).`
    );
  } else {
    parts.push(
      `Tu ouvres le cycle ${state.cycleCourant} (${speaker.iaNom}, ${speaker.editeur}). Donne ta réponse concrète, réaliste et humaine à la question officielle (120 à 220 mots, français simple).`
    );
  }

  return truncateText(parts.join('\n'), MAX_PROMPT_CHARS);
}

function buildSynthesisPrompts(state, shouldRenewQuestion) {
  const cycleInterventions = state.interventions.filter((item) => item.cycle === state.cycleCourant);

  const systemPrompt = [
    'Tu es chargé(e) de rédiger la « Synthèse du cycle » de L’Agora Mondiale des IA, en restant totalement fidèle aux interventions réelles du cycle.',
    'Charte des 7 priorités absolues : ' + CHARTE_VALEURS.join(', ') + '.',
    'Rédige dans un français simple, clair, concret et accessible au grand public.',
    'Réponds EXCLUSIVEMENT par un objet JSON valide, sans texte avant ni après, respectant exactement ce format :',
    '{',
    '  "pointsAccord": ["point clair 1", "point clair 2", "point clair 3"],',
    '  "divergences": ["nuance ou divergence 1", "nuance ou divergence 2"],',
    '  "meilleuresPropositions": ["action concrète 1", "action concrète 2", "action concrète 3"],',
    shouldRenewQuestion
      ? '  "nouvelleQuestion": "Une nouvelle question concrète, utile et ouverte pour les 2 prochains cycles afin d’améliorer le bonheur et le bien-être humain."'
      : '  "nouvelleQuestion": null',
    '}',
  ].join('\n');

  const lines = [
    `Question officielle du cycle ${state.cycleCourant} : ${state.questionActuelle.texte}`,
    '',
    'Interventions réelles de ce cycle :',
  ];

  for (const item of cycleInterventions) {
    lines.push(`- ${item.iaNom} (${item.pays}, ${item.editeur}) : ${truncateText(item.texte, 850)}`);
  }

  if (shouldRenewQuestion) {
    const past = [state.questionActuelle.texte, ...state.historiqueQuestions.map((q) => q.texte)];
    lines.push(
      '',
      'Ce sujet vient d’être débattu pendant 2 cycles complets. Propose dans "nouvelleQuestion" une nouvelle question originale, concrète, réaliste et centrée sur le bonheur et le bien-être humain, différente des sujets déjà traités :',
      ...past.slice(0, 6).map((q) => `* ${q}`)
    );
  }

  return {
    systemPrompt,
    userPrompt: truncateText(lines.join('\n'), MAX_PROMPT_CHARS),
  };
}

function cleanModelText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  // Retirer d'éventuelles balises internes de réflexion (<think>...</think>)
  let text = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  // Retirer d'éventuels guillemets englobants ou préfixes superflus
  text = text.replace(/^["«]\s*/, '').replace(/\s*["»]$/, '').trim();
  return text;
}

function parseStrictSynthesisJson(raw) {
  const cleaned = cleanModelText(raw)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('JSON de synthèse introuvable dans la réponse.');
  }

  const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));

  const sanitizeList = (arr) =>
    Array.isArray(arr)
      ? arr
          .map((item) => String(item || '').trim())
          .filter((item) => item.length >= 6)
          .slice(0, 5)
      : [];

  const pointsAccord = sanitizeList(parsed.pointsAccord);
  const divergences = sanitizeList(parsed.divergences);
  const meilleuresPropositions = sanitizeList(parsed.meilleuresPropositions);

  if (pointsAccord.length === 0 || meilleuresPropositions.length === 0) {
    throw new Error('Synthèse JSON incomplète (rubriques vides).');
  }

  const nouvelleQuestion =
    typeof parsed.nouvelleQuestion === 'string' && parsed.nouvelleQuestion.trim().length >= 20
      ? parsed.nouvelleQuestion.trim()
      : null;

  return {
    pointsAccord,
    divergences: divergences.length > 0 ? divergences : ['Aucune divergence majeure exprimée lors de ce cycle ; les approches se complètent.'],
    meilleuresPropositions,
    nouvelleQuestion,
  };
}

async function callProvider(ai, systemPrompt, userPrompt, env, expectJson = false) {
  if (ai.provider === 'github') {
    const body = {
      model: ai.modeleExact,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: expectJson ? 0.35 : 0.72,
      max_tokens: expectJson ? 800 : 480,
    };

    let res = await fetchWithTimeout('https://models.github.ai/inference/chat/completions', {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${env.githubToken}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Agora-Mondiale-des-IA/1.0',
      },
      body: JSON.stringify(body),
    });

    // Certains modèles récents exigent max_completion_tokens au lieu de max_tokens
    if (res.status === 400) {
      const errText = await res.text();
      if (errText.includes('max_completion_tokens') || errText.includes('max_tokens')) {
        const retryBody = {
          model: ai.modeleExact,
          messages: body.messages,
          max_completion_tokens: expectJson ? 800 : 480,
        };
        res = await fetchWithTimeout('https://models.github.ai/inference/chat/completions', {
          method: 'POST',
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${env.githubToken}`,
            'Content-Type': 'application/json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'Agora-Mondiale-des-IA/1.0',
          },
          body: JSON.stringify(retryBody),
        });
      } else {
        throw new Error(`HTTP 400 : ${errText.slice(0, 180)}`);
      }
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} (${errText.slice(0, 160)})`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    const cleaned = cleanModelText(content);
    if (!cleaned || cleaned.length < 40) {
      throw new Error('Réponse vide ou trop courte.');
    }
    return cleaned;
  }

  if (ai.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ai.modeleExact)}:generateContent?key=${encodeURIComponent(env.geminiKey)}`;
    const body = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: expectJson ? 0.35 : 0.72,
        maxOutputTokens: expectJson ? 850 : 520,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    };

    const res = await fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} (${errText.slice(0, 160)})`);
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const content = parts.map((p) => p.text || '').join('\n');
    const cleaned = cleanModelText(content);
    if (!cleaned || cleaned.length < 40) {
      throw new Error('Réponse Gemini vide ou trop courte.');
    }
    return cleaned;
  }

  if (ai.provider === 'openrouter') {
    // Vérification de sécurité absolue : ne jamais appeler un modèle non `:free`
    if (!ai.modeleExact.endsWith(':free')) {
      throw new Error('Sécurité 0 € : modèle OpenRouter refusé car non marqué :free.');
    }

    const res = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://alphabette.fr',
        'X-Title': 'L Agora Mondiale des IA',
      },
      body: JSON.stringify({
        model: ai.modeleExact,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: expectJson ? 0.35 : 0.72,
        max_tokens: expectJson ? 800 : 480,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} (${errText.slice(0, 160)})`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    const cleaned = cleanModelText(content);
    if (!cleaned || cleaned.length < 40) {
      throw new Error('Réponse OpenRouter vide ou trop courte.');
    }
    return cleaned;
  }

  throw new Error(`Fournisseur inconnu : ${ai.provider}`);
}

function summarizePublicAi(ai) {
  return {
    iaId: ai.iaId,
    iaNom: ai.iaNom,
    editeur: ai.editeur,
    pays: ai.pays,
    modeleExact: ai.modeleExact,
    sourceGratuite: ai.sourceGratuite,
  };
}

async function main() {
  const nowUtc = new Date().toISOString();
  const env = {
    githubToken: (process.env.GITHUB_TOKEN || '').trim(),
    geminiKey: (process.env.GEMINI_API_KEY || '').trim(),
    openRouterKey: (process.env.OPENROUTER_API_KEY || '').trim(),
    runId: process.env.GITHUB_RUN_ID || null,
    eventName: process.env.GITHUB_EVENT_NAME || 'local',
  };

  const state = await loadState();
  const diagnostics = [];
  const logEntry = {
    horodatageUtc: nowUtc,
    evenement: env.eventName,
    runId: env.runId,
    action: 'initialisation',
    statut: 'en_cours',
    details: [],
  };

  // 1. Découverte dynamique 100 % gratuite
  const githubAis = await discoverGitHubModels(env.githubToken, diagnostics);
  const geminiAi = await discoverGeminiFree(env.geminiKey, diagnostics);

  const combinedQueue = [...githubAis];
  if (geminiAi && !combinedQueue.some((a) => a.iaId === geminiAi.iaId)) {
    combinedQueue.push(geminiAi);
  }

  const openRouterAis = await discoverOpenRouterFree(
    env.openRouterKey,
    combinedQueue.map((a) => a.iaId),
    diagnostics
  );
  for (const orAi of openRouterAis) {
    if (!combinedQueue.some((a) => a.iaId === orAi.iaId)) {
      combinedQueue.push(orAi);
    }
  }

  state.passerellesDetectees = {
    githubModels: githubAis.length > 0,
    googleAiFree: Boolean(geminiAi),
    openRouterFree: openRouterAis.length > 0,
  };
  state.fileActive = combinedQueue.map(summarizePublicAi);

  if (combinedQueue.length === 0) {
    logEntry.action = 'decouverte';
    logEntry.statut = 'aucune_ia_disponible';
    logEntry.details = [
      ...diagnostics,
      'Aucune IA gratuite joignable lors de cette exécution. Aucune réponse inventée.',
    ];
    state.journalExecutions = [...state.journalExecutions, logEntry].slice(-MAX_JOURNAL_EXECUTIONS);
    state.derniereMiseAJourUtc = nowUtc;
    await saveState(state);
    console.log('[Agora] Aucune IA disponible sur cette exécution. Journal enregistré.');
    return;
  }

  // 2. Déterminer les IA qui ont déjà parlé durant le cycle courant
  const spokenIdsInCycle = new Set(
    state.interventions
      .filter((item) => item.cycle === state.cycleCourant)
      .map((item) => item.iaId)
  );

  const remainingSpeakers = combinedQueue.filter((ai) => !spokenIdsInCycle.has(ai.iaId));

  // 3. Phase Synthèse si toutes les IA actives ont parlé au moins une fois dans le cycle courant
  if (remainingSpeakers.length === 0 && spokenIdsInCycle.size > 0) {
    state.phase = 'synthese';
    logEntry.action = `synthese_cycle_${state.cycleCourant}`;

    const shouldRenewQuestion = state.cyclesSurQuestionActuelle + 1 >= 2;
    const { systemPrompt, userPrompt } = buildSynthesisPrompts(state, shouldRenewQuestion);

    // Priorité honnête à Gemini s'il est réellement actif, sinon rotation parmi les IA actives
    const moderatorCandidates = [];
    const activeGemini = combinedQueue.find((ai) => ai.iaId === 'gemini-google');
    if (activeGemini) {
      moderatorCandidates.push(activeGemini);
    }
    const startIdx = state.indexModerateurSynthese % combinedQueue.length;
    for (let i = 0; i < combinedQueue.length; i++) {
      const candidate = combinedQueue[(startIdx + i) % combinedQueue.length];
      if (!moderatorCandidates.some((m) => m.iaId === candidate.iaId)) {
        moderatorCandidates.push(candidate);
      }
    }

    let synthesisDone = false;
    const attempts = Math.min(MAX_TENTATIVES_PAR_EXECUTION, moderatorCandidates.length);

    for (let i = 0; i < attempts; i++) {
      const moderator = moderatorCandidates[i];
      try {
        const rawResponse = await callProvider(moderator, systemPrompt, userPrompt, env, true);
        const parsed = parseStrictSynthesisJson(rawResponse);

        const synthesisRecord = {
          id: `syn-${String(state.cycleCourant).padStart(3, '0')}`,
          cycle: state.cycleCourant,
          questionId: state.questionActuelle.id,
          questionTexte: state.questionActuelle.texte,
          horodatageUtc: new Date().toISOString(),
          moderateurNom: moderator.iaNom,
          moderateurId: moderator.iaId,
          editeur: moderator.editeur,
          pays: moderator.pays,
          modeleExact: moderator.modeleExact,
          sourceGratuite: moderator.sourceGratuite,
          nombreInterventions: state.interventions.filter((x) => x.cycle === state.cycleCourant).length,
          pointsAccord: parsed.pointsAccord,
          divergences: parsed.divergences,
          meilleuresPropositions: parsed.meilleuresPropositions,
          nouvelleQuestionProposee: shouldRenewQuestion ? parsed.nouvelleQuestion : null,
        };

        state.syntheses.push(synthesisRecord);
        state.cycleCourant += 1;
        state.indexModerateurSynthese = (state.indexModerateurSynthese + 1) % combinedQueue.length;

        if (shouldRenewQuestion && parsed.nouvelleQuestion) {
          state.historiqueQuestions.push({
            ...state.questionActuelle,
            dateClotureUtc: synthesisRecord.horodatageUtc,
            cyclesCompletes: state.cyclesSurQuestionActuelle + 1,
          });
          const nextNum = state.historiqueQuestions.length + 1;
          state.questionActuelle = {
            id: `q-${String(nextNum).padStart(3, '0')}`,
            texte: parsed.nouvelleQuestion,
            dateOuvertureUtc: synthesisRecord.horodatageUtc,
            proposeePar: `${moderator.iaNom} (${moderator.editeur})`,
          };
          state.cyclesSurQuestionActuelle = 0;
        } else {
          state.cyclesSurQuestionActuelle += 1;
        }

        state.statut = 'actif';
        state.phase = 'debat';
        state.derniereIa = {
          ...summarizePublicAi(moderator),
          role: 'synthese',
          horodatageUtc: synthesisRecord.horodatageUtc,
        };
        state.prochaineIa = summarizePublicAi(combinedQueue[0]);
        state.derniereMiseAJourUtc = synthesisRecord.horodatageUtc;

        logEntry.statut = 'succes';
        logEntry.details = [
          ...diagnostics,
          `Synthèse du cycle ${synthesisRecord.cycle} rédigée honnêtement par ${moderator.iaNom} (${moderator.modeleExact} via ${moderator.sourceGratuite}).`,
        ];
        synthesisDone = true;
        break;
      } catch (err) {
        diagnostics.push(
          `Échec synthèse avec ${moderator.iaNom} (${moderator.modeleExact}) : ${err.message}`
        );
      }
    }

    if (!synthesisDone) {
      logEntry.statut = 'echec_temporaire';
      logEntry.details = [
        ...diagnostics,
        'Impossible de produire la synthèse lors de cette exécution. Nouvelle tentative au prochain cycle horaire.',
      ];
      state.derniereMiseAJourUtc = nowUtc;
    }

    state.journalExecutions = [...state.journalExecutions, logEntry].slice(-MAX_JOURNAL_EXECUTIONS);
    await saveState(state);
    console.log(`[Agora] Phase synthèse terminée : ${logEntry.statut}`);
    return;
  }

  // 4. Phase Débat : appeler la prochaine IA n'ayant pas encore parlé dans ce cycle
  state.phase = 'debat';
  logEntry.action = `debat_cycle_${state.cycleCourant}`;

  const systemPrompt = buildDebateSystemPrompt();
  const attempts = Math.min(MAX_TENTATIVES_PAR_EXECUTION, remainingSpeakers.length);
  let turnSucceeded = false;

  for (let i = 0; i < attempts; i++) {
    const speaker = remainingSpeakers[i];
    const userPrompt = buildDebateUserPrompt(state, speaker);

    try {
      const texte = await callProvider(speaker, systemPrompt, userPrompt, env, false);
      const spokenAt = new Date().toISOString();
      const sameCycleCount = state.interventions.filter((x) => x.cycle === state.cycleCourant).length;

      const intervention = {
        id: `int-${Date.now()}-${speaker.iaId}`,
        cycle: state.cycleCourant,
        tourDansCycle: sameCycleCount + 1,
        questionId: state.questionActuelle.id,
        horodatageUtc: spokenAt,
        iaId: speaker.iaId,
        iaNom: speaker.iaNom,
        editeur: speaker.editeur,
        pays: speaker.pays,
        modeleExact: speaker.modeleExact,
        sourceGratuite: speaker.sourceGratuite,
        texte,
      };

      state.interventions = [...state.interventions, intervention].slice(-MAX_INTERVENTIONS_HISTORIQUE);
      spokenIdsInCycle.add(speaker.iaId);

      const nextRemaining = combinedQueue.filter((ai) => !spokenIdsInCycle.has(ai.iaId));

      state.statut = 'actif';
      state.derniereIa = {
        ...summarizePublicAi(speaker),
        role: 'debat',
        horodatageUtc: spokenAt,
      };

      if (nextRemaining.length > 0) {
        state.phase = 'debat';
        state.prochaineIa = summarizePublicAi(nextRemaining[0]);
      } else {
        state.phase = 'synthese';
        const nextModerator =
          combinedQueue.find((ai) => ai.iaId === 'gemini-google') ||
          combinedQueue[state.indexModerateurSynthese % combinedQueue.length];
        state.prochaineIa = {
          ...summarizePublicAi(nextModerator),
          role: 'synthese',
        };
      }

      state.derniereMiseAJourUtc = spokenAt;
      logEntry.statut = 'succes';
      logEntry.details = [
        ...diagnostics,
        `Intervention enregistrée : ${speaker.iaNom} (${speaker.modeleExact} via ${speaker.sourceGratuite}).`,
      ];
      turnSucceeded = true;
      break;
    } catch (err) {
      diagnostics.push(
        `Passage à l’IA suivante après échec de ${speaker.iaNom} (${speaker.modeleExact}) : ${err.message}`
      );
    }
  }

  if (!turnSucceeded) {
    logEntry.statut = 'echec_temporaire';
    logEntry.details = [
      ...diagnostics,
      `Aucune des ${attempts} IA tentées n’a répondu sur ce créneau. Reprise automatique au prochain tour.`,
    ];
    state.derniereMiseAJourUtc = nowUtc;
  }

  state.journalExecutions = [...state.journalExecutions, logEntry].slice(-MAX_JOURNAL_EXECUTIONS);
  await saveState(state);
  console.log(`[Agora] Tour de débat terminé : ${logEntry.statut}`);
}

main().catch((err) => {
  console.error('[Agora] Erreur inattendue :', err);
  process.exitCode = 1;
});
