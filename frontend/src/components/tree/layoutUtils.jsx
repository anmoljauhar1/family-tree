export function buildFamilyTree(persons) {
  const people = Array.isArray(persons) ? persons : [];
  const nodes = people.map(person => ({
    id: `person-${person.id}`,
    type: 'personNode',
    position: { x: 0, y: 0 },
    data: person,
  }));
  const byId = new Map(nodes.map(node => [node.data.id, node]));
  const generation = new Map(people.map(person => [person.id, 0]));
  const children = new Map(people.map(person => [person.id, []]));
  const parentCount = new Map();
  const spouses = new Map();
  const edges = [];

  for (const person of people) {
    const parents = new Set();
    for (const [role, color] of [['father', '#3b82f6'], ['mother', '#ec4899']]) {
      const parent = byId.get(person[role]);
      if (!parent || parent.data.id === person.id) continue;
      parents.add(parent.data.id);
      edges.push({
        id: `edge-${role}-${parent.data.id}-${person.id}`,
        source: parent.id,
        target: byId.get(person.id).id,
        sourceHandle: 'children',
        targetHandle: 'parents',
        type: 'smoothstep',
        style: { stroke: color, strokeWidth: 2 },
      });
    }
    parentCount.set(person.id, parents.size);
    for (const id of parents) children.get(id).push(person.id);

    if (byId.has(person.spouse) && person.spouse !== person.id &&
        !spouses.has(person.id) && !spouses.has(person.spouse)) {
      spouses.set(person.id, person.spouse);
      spouses.set(person.spouse, person.id);
    }
  }

  // Process each child after all known parents, so the longest line determines its row.
  const ready = people.filter(person => parentCount.get(person.id) === 0).map(person => person.id);
  for (let index = 0; index < ready.length; index++) {
    const id = ready[index];
    for (const child of children.get(id)) {
      generation.set(child, Math.max(generation.get(child), generation.get(id) + 1));
      const remaining = parentCount.get(child) - 1;
      parentCount.set(child, remaining);
      if (remaining === 0) ready.push(child);
    }
  }

  // Align partners when moving one to the other's row leaves every child below them.
  for (const [id, spouseId] of spouses) {
    const spouseRow = generation.get(spouseId);
    if (generation.get(id) < spouseRow &&
        children.get(id).every(child => generation.get(child) > spouseRow)) {
      generation.set(id, spouseRow);
    }
  }

  const rows = new Map();
  for (const node of nodes) {
    const row = generation.get(node.data.id);
    if (!rows.has(row)) rows.set(row, new Set());
    rows.get(row).add(node.data.id);
  }

  for (const [row, remaining] of rows) {
    let column = 0;
    for (const id of remaining) {
      byId.get(id).position = { x: column++ * 300, y: row * 240 };
      const spouseId = spouses.get(id);
      if (remaining.delete(spouseId)) {
        byId.get(spouseId).position = { x: column++ * 300, y: row * 240 };
      }
    }
  }

  for (const [id, spouseId] of spouses) {
    if (id > spouseId) continue;
    const pair = [byId.get(id), byId.get(spouseId)].sort((a, b) => a.position.x - b.position.x);
    edges.push({
      id: `edge-spouse-${id}-${spouseId}`,
      source: pair[0].id,
      target: pair[1].id,
      sourceHandle: 'spouse-right',
      targetHandle: 'spouse-left',
      type: 'straight',
      style: { stroke: '#8b5cf6', strokeWidth: 2, strokeDasharray: '5,5' },
    });
  }

  return { nodes, edges };
}
