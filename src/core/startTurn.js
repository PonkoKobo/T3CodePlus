const hooks = new WeakMap();

// Plan mode determines the kind of send before project notes can change its text.
export function hookStartTurn(command, kind, handler) {
  if (command?.label !== "environment-data:commands:thread:start-turn" ||
      typeof command.run !== "function") return null;
  let entry = hooks.get(command);
  if (!entry) {
    const original = command.run;
    const handlers = new Map();
    function runWithHooks(registry, request) {
      const run = (input) => original.call(this, registry, input);
      const send = (input) => {
        const notes = handlers.get("notes");
        return notes ? notes(input, run) : run(input);
      };
      const plan = handlers.get("plan");
      return plan ? plan(request, send, registry) : send(request);
    }
    entry = { original, handlers, runWithHooks };
    hooks.set(command, entry);
    command.run = runWithHooks;
  }
  entry.handlers.set(kind, handler);
  return () => {
    if (entry.handlers.get(kind) !== handler) return;
    entry.handlers.delete(kind);
    if (entry.handlers.size) return;
    if (command.run === entry.runWithHooks) command.run = entry.original;
    hooks.delete(command);
  };
}
