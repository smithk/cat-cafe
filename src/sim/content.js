// The fixed lists that cats and objects are built from, and a check that gives
// readable messages when a data file has a mistake in it.

export const PROPERTIES = ['warm', 'soft', 'high', 'noisy', 'smelly', 'breakable', 'scary', 'shiny', 'tasty', 'hideable'];
// The full game will also have: launch, open and close, attract, scare.
export const ACTIONS = ['make a sound', 'glow', 'roll', 'shake'];
// The full game will also have: person comes near, another object activates.
export const TRIGGERS = ['timer', 'tap', 'cat touches it'];
export const TRAITS = ['lazy', 'bossy', 'shy', 'greedy', 'clingy', 'clumsy', 'brave', 'nosy', 'playful'];
export const HABITS = ['steals spots', 'steals food', 'knocks things over', 'none'];
export const PATTERNS = ['patches', 'stripes', 'socks', 'plain'];
// Where a cat can be petted.
export const SPOTS = ['head', 'chin', 'back', 'belly', 'tail', 'paws'];
export const BUILDS = ['round', 'scruffy', 'sleek'];
// How a cat carries its tail: slow and heavy, up like a question mark, or never quite still.
export const TAILS = ['sweepy', 'proud', 'flicky'];

export function checkContent(cats, objects) {
  const problems = [];
  const list = (who, field, value, allowed) => {
    if (!Array.isArray(value)) return problems.push(`${who}: "${field}" should be a list, like ["${allowed[0]}"].`);
    for (const v of value) {
      if (!allowed.includes(v)) problems.push(`${who}: "${v}" is not a choice for ${field}. Choices: ${allowed.join(', ')}.`);
    }
  };
  const ids = (what, items) => {
    const seen = new Set();
    for (const item of items) {
      if (typeof item.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id)) problems.push(`A ${what} needs an "id" made of small letters, numbers or dashes.`);
      else if (seen.has(item.id)) problems.push(`Two ${what}s have the id "${item.id}". Each needs its own.`);
      seen.add(item.id);
      if (typeof item.name !== 'string' || !item.name) problems.push(`The ${what} "${item.id}" needs a name.`);
    }
  };
  if (!Array.isArray(cats) || !cats.length) return ['cats.json needs a list called "cats" with at least one cat.'];
  if (!Array.isArray(objects) || !objects.length) return ['objects.json needs a list called "objects" with at least one object.'];
  ids('cat', cats);
  ids('object', objects);
  for (const c of cats) {
    list(c.name, 'loves', c.loves, PROPERTIES);
    list(c.name, 'fears', c.fears, PROPERTIES);
    list(c.name, 'traits', c.traits, TRAITS);
    list(c.name, 'habit', [c.habit], HABITS);
    list(c.name, 'pattern', [c.pattern], PATTERNS);
    list(c.name, 'build', [c.build], BUILDS);
    if (c.tail !== undefined) list(c.name, 'tail', [c.tail], TAILS); // may be left out
    if (c.petting !== undefined) { // may be left out
      list(c.name, 'petting likes', c.petting?.likes, SPOTS);
      list(c.name, 'petting dislikes', c.petting?.dislikes, SPOTS);
    }
    for (const k of ['fur', 'patches', 'eyes', 'collar']) {
      if (!/^#[0-9a-f]{6}$/i.test(c[k])) problems.push(`${c.name}: "${k}" should be a colour like "#e8944a".`);
    }
  }
  for (const o of objects) {
    list(o.name, 'properties', o.properties, PROPERTIES);
    list(o.name, 'actions', o.actions, ACTIONS);
    list(o.name, 'triggers', o.triggers, TRIGGERS);
    for (const k of ['width', 'height']) {
      if (!(o[k] >= 30 && o[k] <= 400)) problems.push(`${o.name}: "${k}" should be a number from 30 to 400.`);
    }
  }
  return problems;
}

export function makeContent(cats, objects) {
  const problems = checkContent(cats, objects);
  if (problems.length) throw new Error(problems.join('\n'));
  return {
    cats: new Map(cats.map((c) => [c.id, c])),
    objects: new Map(objects.map((o) => [o.id, o])),
  };
}
