(function (Boteco) {
  'use strict';

  const STORAGE_KEYS = {
    CONFIG: 'botecoMatiasConfig',
    HISTORY: 'botecoMatiasConversationV2',
    PROVIDER_KEYS: 'botecoMatiasProviderKeys',
    PROVIDER_KEYS_REMEMBER: 'botecoMatiasRememberKeys',
    CHARACTER_MEMORY: 'botecoMatiasCharacterMemoryV1',
    METRICS: 'botecoMatiasMetricsV1'
  };

  const AI = {
    TIMEOUT_MS: 180000,
    MAX_TOKENS: 320,
    MAX_REPLY_LENGTH: 4000,
    // Janela deslizante enviada ao provedor (modo normal).
    HISTORY_LIMIT: 8,
    // Lookback entregue ao cliente direto para montar o rolling summary
    // local das mensagens fora da janela (nunca enviado inteiro ao provedor).
    REQUEST_HISTORY_LIMIT: 24
  };

  const ECONOMIC = {
    MAX_TOKENS: 160,
    HISTORY_LIMIT: 4,
    REQUEST_HISTORY_LIMIT: 12,
    MAX_CLIENTS: 2,
    MIN_DELAY_MS: 90000,
    MAX_DELAY_MS: 150000,
    PROVIDER_MIN_GAP_MS: 6000,
    RETRY_BACKOFF_MS: 12000
  };

  const TARGETS = {
    ALL: 'todos',
    MATIAS: 'matias'
  };

  const LIMITS = {
    MAX_CLIENTS: 4,
    MAX_NAME_LENGTH: 20,
    MAX_SKILL_LENGTH: 40,
    MAX_SKILLS: 20,
    HISTORY_LIMIT: 80,
    REQUEST_HISTORY_LIMIT: 24,
    MESSAGE_LENGTH: 4000,
    NAME_LENGTH: 40,
    ERROR_DETAIL_LENGTH: 260,
    GROUP_CONTEXT_MESSAGES: 6
  };

  const TIMING = {
    MESSAGE_MIN_MS: 3500,
    MESSAGE_MAX_MS: 9000,
    MESSAGE_MS_PER_CHAR: 65,
    FACE_EXTRA_MS: 8000,
    FACE_DEFAULT_MS: 14000,
    REQUEST_TIMEOUT_MS: 50000,
    RESPONSE_DELAY_MS: 350,
    GROUP_RESPONSE_DELAY_MIN_MS: 400,
    GROUP_RESPONSE_DELAY_EXTRA_MS: 300,
    GROUP_ROUND_DELAY_MIN_MS: 800,
    GROUP_ROUND_DELAY_EXTRA_MS: 700,
    TYPING_MS_PER_CHAR: 33,
    SAVE_FEEDBACK_MS: 1800
  };

  const GROUP = {
    MIN_PARTICIPANTS: 2,
    MAX_PARTICIPANTS: 3,
    MIN_ROUNDS: 2,
    MAX_ROUNDS: 3,
    BARMAN_CHANCE: 0.5,
    END_CHANCE: 0.3,
    // Teto de falas espontâneas (grupo) por mensagem do usuário.
    MAX_SPONTANEOUS_NORMAL: 2,
    MAX_SPONTANEOUS_ECONOMIC: 1
  };

  const TURN_QUEUE = {
    // Jitter entre turnos automáticos (grupo/papo espontâneo).
    JITTER_MIN_MS: 450,
    JITTER_MAX_MS: 1200,
    // Pesos da seleção ponderada (menção/afinidade com o tema).
    MENTION_WEIGHT: 4,
    AFFINITY_WEIGHT: 2
  };

  const CONTEXT = {
    WINDOW_NORMAL_MESSAGES: 8,
    WINDOW_ECONOMIC_MESSAGES: 4,
    SUMMARY_LOOKBACK_NORMAL_MESSAGES: 24,
    SUMMARY_LOOKBACK_ECONOMIC_MESSAGES: 12,
    SUMMARY_MAX_SENTENCES: 5,
    SUMMARY_MAX_CHARS: 600,
    SUMMARY_EXCERPT_CHARS: 140,
    MEMORY_MAX_CHARS: 300,
    MEMORY_RECENT_MESSAGES: 2
  };

  const RATE_LIMIT = {
    WINDOW_MS: 60000,
    SAFE_RPM: 12,
    SAFE_TPM: 8000,
    COOLDOWN_MIN_MS: 15000,
    COOLDOWN_MAX_MS: 60000,
    RETRY_BACKOFF_MS: [1500, 3000, 6000],
    RETRY_JITTER_MS: 500,
    MAX_RETRIES_PER_PROVIDER: 1,
    ESTIMATED_CHARS_PER_TOKEN: 3.5
  };

  const AUTO = {
    // Espaçamento técnico entre turnos (infra, não decide conteúdo).
    MIN_DELAY_MS: 20000,
    MAX_DELAY_MS: 45000,
    MIN_DELAY_ECO_MS: 45000,
    MAX_DELAY_ECO_MS: 90000,
    PAUSE_MS: 3500,
    SPEECH_MIN_MS: 4500,
    SPEECH_MAX_MS: 10000,
    SPEECH_MS_PER_CHAR: 70,
    // Limites técnicos de segurança (não são limite de conteúdo/conversa).
    MAX_FORMAT_RETRIES: 2,
    MAX_CONSECUTIVE_ERRORS: 3
  };

  const DRUNK = {
    STEP: 5,
    MAX: 100
  };

  const NAMES = {
    USER: 'Você',
    SYSTEM: 'Sistema',
    BOTECO: 'Bar',
    AI_ERROR: 'Erro de IA'
  };

  const SKIN_TONES = ['#ffd1aa', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#3d2210'];
  const SKIN_LABELS = ['Muito claro', 'Claro', 'Médio-claro', 'Médio', 'Castanho', 'Castanho escuro', 'Escuro'];
  const HAIR_COLORS = ['#090806', '#2c222b', '#4a3628', '#71635a', '#b7a69e', '#e3ccb8', '#8f2b2b', '#422c1b'];
  const SHIRT_COLORS = ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51', '#1d3557', '#457b9d', '#555555', '#5e548e'];
  const PANTS_COLORS = ['#3b2f2f', '#264653', '#4a3628', '#2f3e2e', '#3d2b4f', '#5c4a2d'];
  const HAIR_STYLES = ['short', 'medium', 'long', 'ponytail', 'curly', 'bald', 'spiky', 'buzz'];
  const HAIR_NAMED = {
    '#090806': 'Preto',
    '#2c222b': 'Preto suave',
    '#4a3628': 'Castanho',
    '#422c1b': 'Castanho escuro',
    '#71635a': 'Grisalho',
    '#b7a69e': 'Prata',
    '#e3ccb8': 'Loiro claro',
    '#c9a24a': 'Loiro',
    '#8f2b2b': 'Ruivo'
  };
  const BEARD_TYPES = ['none', 'stubble', 'full', 'goatee'];
  const GLASSES_TYPES = ['none', 'round', 'square'];
  const HAIR_STYLE_OPTS = [['auto', 'Automático'], ['short', 'Curto'], ['medium', 'Médio'], ['long', 'Longo'], ['ponytail', 'Longo (rabo de cavalo)'], ['curly', 'Cacheado'], ['spiky', 'Espetado'], ['buzz', 'Raspado'], ['bald', 'Careca']];
  const BEARD_OPTS = [['none', 'Sem barba'], ['stubble', 'Barba por fazer'], ['full', 'Barba cheia'], ['goatee', 'Cavanhaque']];
  const GLASSES_OPTS = [['none', 'Sem óculos'], ['round', 'Redondos'], ['square', 'Quadrados']];

  Boteco.constants = {
    STORAGE_KEYS,
    AI,
    TARGETS,
    LIMITS,
    TIMING,
    GROUP,
    AUTO,
    TURN_QUEUE,
    CONTEXT,
    RATE_LIMIT,
    DRUNK,
    NAMES,
    ECONOMIC,
    SKIN_TONES,
    SKIN_LABELS,
    HAIR_COLORS,
    SHIRT_COLORS,
    PANTS_COLORS,
    HAIR_STYLES,
    HAIR_NAMED,
    BEARD_TYPES,
    GLASSES_TYPES,
    HAIR_STYLE_OPTS,
    BEARD_OPTS,
    GLASSES_OPTS
  };
})(window.Boteco = window.Boteco || {});
