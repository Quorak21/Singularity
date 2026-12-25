export function nextEntityId(state: { nextId: number }): number {
  const id = state.nextId;
  state.nextId += 1;
  return id;
}
