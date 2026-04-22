export function buildFamilyTree(persons) {
  if (!Array.isArray(persons) || persons.length === 0) {
    return { nodes: [], edges: [] };
  }

  const nodes = [];
  const edges = [];
  const personMap = new Map(); // id -> nodeId
  const childrenMap = new Map(); // parentId -> [childIds]
  const spouseMap = new Map(); // personId -> [spouseIds]

  // Create nodes and maps
  persons.forEach((person) => {
    const nodeId = `person-${person.id}`;
    personMap.set(person.id, nodeId);
    nodes.push({
      id: nodeId,
      type: 'personNode',
      position: { x: 0, y: 0 },
      data: person,
    });
    childrenMap.set(person.id, []);
    spouseMap.set(person.id, []);
  });

  // Build parent-child and spouse relationships
  persons.forEach((person) => {
    if (person.father && personMap.has(person.father)) {
      childrenMap.get(person.father).push(person.id);
    }
    if (person.mother && personMap.has(person.mother)) {
      if (!childrenMap.get(person.mother).includes(person.id)) {
        childrenMap.get(person.mother).push(person.id);
      }
    }
    
    // Handle multiple spouses
    if (person.spouses && Array.isArray(person.spouses)) {
      person.spouses.forEach(spouse => {
        if (personMap.has(spouse.id)) {
          spouseMap.get(person.id).push(spouse.id);
        }
      });
    }
  });

  // Find root persons (no parents)
  let rootPersons = persons.filter(p => !p.father && !p.mother).map(p => p.id);
  if (rootPersons.length === 0) rootPersons = [persons[0]?.id];

  // Assign generations using BFS
  const generationMap = new Map();
  const queue = [...rootPersons];
  rootPersons.forEach(id => generationMap.set(id, 0));
  while (queue.length) {
    const current = queue.shift();
    const currentGen = generationMap.get(current);
    const children = childrenMap.get(current) || [];
    children.forEach(child => {
      if (!generationMap.has(child) || generationMap.get(child) > currentGen + 1) {
        generationMap.set(child, currentGen + 1);
        queue.push(child);
      }
    });
  }

  // Group by generation
  const genGroups = new Map();
  persons.forEach(p => {
    const gen = generationMap.get(p.id) ?? 0;
    if (!genGroups.has(gen)) genGroups.set(gen, []);
    genGroups.get(gen).push(p.id);
  });

  const VERTICAL_SPACING = 280;
  const HORIZONTAL_SPACING = 320;
  const SPOUSE_OFFSET = 140; // half distance between spouses

  // Position nodes generation by generation
  for (let gen = 0; gen < genGroups.size; gen++) {
    const ids = genGroups.get(gen) || [];
    
    // Separate into spouse pairs and singles
    const paired = new Set();
    const singles = [];
    const pairs = [];

    for (const id of ids) {
      if (paired.has(id)) continue;
      const spouseIds = spouseMap.get(id) || [];
      
      // Find first spouse that's in this generation
      let foundSpouse = false;
      for (const spouseId of spouseIds) {
        if (ids.includes(spouseId) && !paired.has(spouseId)) {
          pairs.push([id, spouseId]);
          paired.add(id);
          paired.add(spouseId);
          foundSpouse = true;
          break;
        }
      }
      
      if (!foundSpouse) {
        singles.push(id);
      }
    }

    let currentX = 0;
    // Position spouse pairs
    for (const [p1, p2] of pairs) {
      const node1Id = personMap.get(p1);
      const node2Id = personMap.get(p2);
      const node1 = nodes.find(n => n.id === node1Id);
      const node2 = nodes.find(n => n.id === node2Id);
      if (node1 && node2) {
        const centerX = currentX;
        node1.position = { x: centerX - SPOUSE_OFFSET, y: gen * VERTICAL_SPACING };
        node2.position = { x: centerX + SPOUSE_OFFSET, y: gen * VERTICAL_SPACING };
        currentX += HORIZONTAL_SPACING;
      }
    }

    // Position singles
    for (let i = 0; i < singles.length; i++) {
      const id = singles[i];
      const nodeId = personMap.get(id);
      const node = nodes.find(n => n.id === nodeId);
      if (node) {
        node.position = { x: currentX, y: gen * VERTICAL_SPACING };
        currentX += HORIZONTAL_SPACING;
      }
    }
  }

  // Adjust children positions to be centered under their parents (optional but looks better)
  for (const person of persons) {
    const childId = person.id;
    const childNodeId = personMap.get(childId);
    const childNode = nodes.find(n => n.id === childNodeId);
    if (!childNode) continue;

    const parentX = [];
    if (person.father && personMap.has(person.father)) {
      const fatherNode = nodes.find(n => n.id === personMap.get(person.father));
      if (fatherNode) parentX.push(fatherNode.position.x);
    }
    if (person.mother && personMap.has(person.mother)) {
      const motherNode = nodes.find(n => n.id === personMap.get(person.mother));
      if (motherNode) parentX.push(motherNode.position.x);
    }
    if (parentX.length > 0) {
      const avgX = parentX.reduce((a, b) => a + b, 0) / parentX.length;
      childNode.position.x = avgX;
    }
  }

  // Create edges for father, mother, spouses
  persons.forEach((person) => {
    const sourceId = personMap.get(person.id);
    if (person.father && personMap.has(person.father)) {
      edges.push({
        id: `edge-father-${person.father}-${person.id}`,
        source: personMap.get(person.father),
        target: sourceId,
        type: 'smoothstep',
        style: { stroke: '#3b82f6', strokeWidth: 2 },
      });
    }
    if (person.mother && personMap.has(person.mother)) {
      edges.push({
        id: `edge-mother-${person.mother}-${person.id}`,
        source: personMap.get(person.mother),
        target: sourceId,
        type: 'smoothstep',
        style: { stroke: '#ec4899', strokeWidth: 2 },
      });
    }
    
    // Handle multiple spouses
    if (person.spouses && Array.isArray(person.spouses)) {
      person.spouses.forEach(spouse => {
        if (personMap.has(spouse.id)) {
          const [idA, idB] = [person.id, spouse.id].sort((a, b) => a - b);
          const edgeId = `edge-spouse-${idA}-${idB}`;
          if (!edges.some(e => e.id === edgeId)) {
            edges.push({
              id: edgeId,
              source: personMap.get(idA),
              target: personMap.get(idB),
              type: 'straight',
              style: { stroke: '#8b5cf6', strokeWidth: 2, strokeDasharray: '5,5' },
            });
          }
        }
      });
    }
  });

  return { nodes, edges };
}