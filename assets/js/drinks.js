(function (Boteco) {
  'use strict';

  const C = Boteco.constants;
  const text = Boteco.text;

  const DRINK_WORDS = ['cerveja', 'gelada', 'breja', 'chope', 'chopp', 'bebida', 'bebidas', 'drink', 'drinks', 'dose', 'pinga', 'cachaca', 'caipirinha', 'vinho', 'rodada'];
  const DRINK_VERBS = ['bebe', 'beber', 'toma', 'tomar', 'brinda', 'brindar'];
  const ORDER_WORDS = ['serve', 'servir', 'manda', 'mande', 'traz', 'traga', 'poe', 'ponha', 'paga', 'pague', 'abre', 'abra', 'desce', 'desca', 'quero', 'queria', 'toma', 'bebe', 'beber', 'brinda', 'brindar', 'manda vir', 'me ve', 'me da', 'coloca', 'bota'];
  const ALL_WORDS = ['todos', 'todo mundo', 'geral', 'galera', 'pessoal', 'a mesa', 'na mesa', 'rodada', 'turma'];
  const TOGETHER_WORDS = ['comigo', 'junto', 'juntos', 'junto comigo', 'brinde', 'brindar'];
  const MATIAS_WORDS = ['matias'];

  function normalize(textValue) {
    if (text && text.normalizeChatText) return text.normalizeChatText(textValue);
    return String(textValue || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function hasWord(normalizedText, words) {
    if (text && text.hasAnyWord) return text.hasAnyWord(normalizedText, words);
    return words.some(word => {
      if (!word) return false;
      const pattern = new RegExp('(^|[^a-z0-9])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)');
      return pattern.test(normalizedText);
    });
  }

  function addDrunk(character, amount) {
    if (!character) return 0;
    character.drunk = Math.max(0, Math.min(C.DRUNK.MAX, (Number(character.drunk) || 0) + amount));
    return character.drunk;
  }

  function findPeopleByExactName(people, normalizedText) {
    const targets = [];
    for (const person of people) {
      const name = normalize(person.name);
      if (!name) continue;
      const pattern = new RegExp('(^|[^a-z0-9])' + (text && text.escapeRegExp ? text.escapeRegExp(name) : name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) + '([^a-z0-9]|$)');
      if (pattern.test(normalizedText)) {
        if (!targets.find(t => t.id === person.id)) targets.push(person);
      }
    }
    return targets;
  }

  function findPeopleByLooseName(people, normalizedText) {
    const targets = [];
    for (const person of people) {
      const name = normalize(person.name);
      if (!name) continue;
      if (normalizedText.indexOf(name) !== -1) {
        if (!targets.find(t => t.id === person.id)) targets.push(person);
      }
    }
    return targets;
  }

  function findPeopleByPreposition(people, normalizedText) {
    const targets = [];
    for (const person of people) {
      const name = normalize(person.name);
      const parts = name.split(/[^a-z0-9]+/).filter(Boolean);
      if (!parts.length) continue;
      const joined = parts.join('[^a-z0-9]+');
      const escapedJoined = text && text.escapeRegExp ? text.escapeRegExp(joined) : joined.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp('(para|pra|pro|ao|a)\\s+' + escapedJoined);
      if (pattern.test(normalizedText)) {
        if (!targets.find(t => t.id === person.id)) targets.push(person);
      }
    }
    return targets;
  }

  function applyDrinkOrder(message, targetId, characters) {
    const list = Array.isArray(characters) ? characters : [];
    const normalizedText = normalize(message);
    const hasDrink = hasWord(normalizedText, DRINK_WORDS);
    const hasVerb = hasWord(normalizedText, ORDER_WORDS) || hasWord(normalizedText, DRINK_VERBS);
    const barman = list.find(c => c.isBarman);
    const people = list.filter(c => !c.isBarman);
    const mentionsMatias = hasWord(normalizedText, MATIAS_WORDS);
    const drinkToAll = hasWord(normalizedText, ALL_WORDS);
    const together = hasWord(normalizedText, TOGETHER_WORDS);

    // Aceita lista de ids (menções) ou o formato antigo em string.
    const targetIds = Array.isArray(targetId) ? targetId.map(String) : null;
    const allTarget = targetIds ? targetIds.length === 0 : targetId === 'todos';
    const matiasTarget = targetIds
      ? Boolean(barman && targetIds.indexOf(String(barman.id)) !== -1)
      : targetId === 'matias';
    const addressedToMatias = matiasTarget || mentionsMatias;
    if (barman && together && !drinkToAll && addressedToMatias && (hasDrink || hasWord(normalizedText, DRINK_VERBS))) {
      const level = addDrunk(barman, C.DRUNK.STEP);
      return { message: `🍺 Matias bebeu junto com você. Embriaguez do Matias: ${level}%.` };
    }

    if (!hasDrink && !hasVerb) return null;

    let targets = [];
    if (drinkToAll) {
      targets = people.slice();
    } else {
      targets = findPeopleByExactName(people, normalizedText);
      if (!targets.length && !matiasTarget && !allTarget) {
        targets = targetIds
          ? people.filter(person => targetIds.indexOf(String(person.id)) !== -1)
          : people.filter(person => person.id === targetId);
      }
      if (!targets.length && matiasTarget && hasVerb) {
        targets = findPeopleByLooseName(people, normalizedText);
        if (!targets.length) {
          targets = findPeopleByPreposition(people, normalizedText);
        }
        if (!targets.length && normalizedText.indexOf('para') !== -1) {
          targets = findPeopleByLooseName(people, normalizedText);
        }
      }
      if (!targets.length && addressedToMatias && hasVerb) {
        targets = findPeopleByLooseName(people, normalizedText);
        if (!targets.length) {
          targets = findPeopleByPreposition(people, normalizedText);
        }
      }
    }

    if (!targets.length) return null;

    targets.forEach(person => addDrunk(person, C.DRUNK.STEP));
    const summary = targets.map(person => `${person.name} ${person.drunk}%`).join(', ');
    const label = targets.length > 1 ? 'uma rodada para todos' : `uma bebida para ${targets[0].name}`;
    return { message: `🍺 Matias serviu ${label} (+5%). Agora: ${summary}.` };
  }

  Boteco.drinks = { DRINK_WORDS, DRINK_VERBS, ORDER_WORDS, ALL_WORDS, TOGETHER_WORDS, addDrunk, applyDrinkOrder, normalize };
})(window.Boteco = window.Boteco || {});
