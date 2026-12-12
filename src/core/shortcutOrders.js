import { decodeModelKey } from "./favoriteOrder.js";

// A project is the rendezvous point, independent of the draft that happens to be open.
// Only model keys and opaque project IDs may appear on disk. Do not serialize settings objects.
export const shortcutDirectory = ".t3plus-shortcuts";
export const favoriteOrderKey = env => "t3p.favorite-order:" + env;
export const projectOrderKey = "t3p.project-order";
let events;
export const orderEvents = () => events ??= new EventTarget();
export const changedOrder = key => events?.dispatchEvent(new CustomEvent("changed", {detail:key}));
export const projectListChanged = () => events?.dispatchEvent(new Event("inventory"));

// A remote client may receive the order before its first draft picker has mounted.
// Apply it as soon as that picker supplies real keys, without creating projects from a snapshot.
let currentPins;
export function keepPinOrder(tokens, remote) {
  currentPins = tokens && remote ? { tokens, remote } : null;
}
export function syncedPinOrder(keys) {
  return currentPins ? applyProjectOrder(keys, currentPins.remote, currentPins.tokens) : keys;
}

const ignorePath = shortcutDirectory + "/.gitignore";
const ignoreContents = "# T3CodePlus shortcut order\n*\n";
const clientPattern = /^[a-f0-9]{32}$/;
const tokenPattern = /^[a-f0-9]{64}$/;
const fields = ["favorites", "projects"];
const MAX_SIZE = 256 * 1024;

export async function orderToken(parts) {
  const bytes = new TextEncoder().encode(JSON.stringify(parts));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,"0")).join("");
}

export function validOrder(field, keys) {
  if (!Array.isArray(keys) || keys.length > 512 || new Set(keys).size !== keys.length) return false;
  return keys.every(key => {
    if (typeof key !== "string" || key.length > 512 || /[\x00-\x1f\x7f]/.test(key)) return false;
    if (field === "projects") return tokenPattern.test(key);
    const model = decodeModelKey(key);
    return field === "favorites" && !!model && key === `model:${model.instanceId.length}:${model.instanceId}${model.slug}`;
  });
}

// Match grouped sidebar keys through their actual project IDs. Different grouping modes can
// describe the same project using different local keys, including absolute paths.
export async function projectTokens(groups, environmentId, scope) {
  const result = new Map();
  for (const group of groups) {
    const key = group.projectKey ?? group.key;
    if (!group.pinned || typeof key !== "string" || !Array.isArray(group.memberProjectRefs)) continue;
    const ids = group.memberProjectRefs.filter(ref => ref?.environmentId === environmentId && typeof ref.projectId === "string")
      .map(ref => ref.projectId);
    if (ids.length) result.set(key, ids);
  }
  const unique = [...new Set([...result.values()].flat())];
  const tokens = new Map(await Promise.all(unique.map(async id => [id, await orderToken([scope,id])])));
  return new Map([...result].map(([key,ids]) => [key, ids.map(id => tokens.get(id))]));
}

export function orderedTokens(keys, tokens) {
  return [...new Set(keys.flatMap(key => tokens.get(key) ?? []))];
}

// Reorder the matched slots only. This must never create or remove pins, or move another host's slots.
export function applyProjectOrder(local, remote, tokens) {
  const ranks = new Map(remote.map((token,i) => [token,i]));
  const rank = key => Math.min(...(tokens.get(key) ?? []).map(token => ranks.get(token) ?? Infinity));
  const known = local.filter(key => rank(key) < Infinity).sort((a,b) => rank(a)-rank(b));
  let i = 0;
  return local.map(key => rank(key) < Infinity ? known[i++] : key);
}

function parse(contents) {
  if (typeof contents !== "string" || contents.length > MAX_SIZE) throw new Error();
  const value = JSON.parse(contents);
  if (value?.version !== 1 || Object.keys(value).some(k => k !== "version" && !fields.includes(k))) throw new Error();
  for (const key of fields) {
    if (!(key in value)) continue;
    const item = value[key];
    if (!Number.isSafeInteger(item?.revision) || item.revision < 1 || item.revision >= Number.MAX_SAFE_INTEGER ||
        !validOrder(key,item.keys) || Object.keys(item).some(k => k !== "revision" && k !== "keys")) throw new Error();
  }
  return value;
}

async function readOrders(workspace, scope, writer, active) {
  const ignore = await workspace.read(ignorePath);
  if (ignore.exists === false) {
    if (!active()) return;
    await workspace.write(ignorePath, ignoreContents);
  } else if (ignore.truncated || ignore.contents?.replaceAll("\r\n","\n") !== ignoreContents) {
    throw new Error("A different .gitignore already exists in the shortcuts folder.");
  }
  const list = await workspace.list(shortcutDirectory);
  if (list.truncated) throw new Error("The shortcuts folder listing was incomplete.");
  const prefix = `${shortcutDirectory}/${scope}-`;
  const clients = list.entries.filter(({kind, path}) => kind === "file" && path.startsWith(prefix) &&
    path.endsWith(".json") && clientPattern.test(path.slice(prefix.length,-5)));
  if (clients.length > 64) throw new Error("Too many devices in the shortcuts folder.");
  const latest = {};
  let mine = { version:1 };
  for (let i = 0; i < clients.length; i += 6) {
    if (!active()) return;
    const batch = await Promise.all(clients.slice(i,i+6).map(async ({path}) => {
      const file = await workspace.read(path);
      try {
        if (file.truncated || file.exists === false) throw new Error();
        return { data:parse(file.contents), id:path.slice(prefix.length,-5) };
      } catch { throw new Error("A shortcut file is incomplete or invalid. Nothing was replaced."); }
    }));
    for (const {data,id} of batch) {
      if (id === writer) mine = data;
      for (const name of fields) {
        const next = data[name], prev = latest[name];
        if (next && (!prev || next.revision > prev.revision || (next.revision === prev.revision && id > prev.id))) {
          latest[name] = { ...next, id };
        }
      }
    }
  }
  return { latest, mine, path:prefix + writer + ".json" };
}

// One file per device. Independent counters let a phone's project edit and a desktop's model
// edit coexist. A simultaneous edit of the same list resolves identically on every client.
export async function exchangeOrders(workspace, { scope, writer, active, readLocal, apply, acknowledge }) {
  if (!tokenPattern.test(scope) || !clientPattern.test(writer)) throw new Error("Invalid shortcut connection.");
  const remote = await readOrders(workspace, scope, writer, active);
  if (!remote || !active()) return;
  const { latest, mine, path } = remote;
  const { orders, pending } = readLocal();
  const pull = {}, publish = {};
  let dirty = false;
  for (const key of fields) {
    const local = orders[key];
    if (!validOrder(key, local)) throw new Error("This order can’t be synced safely.");
    const other = latest[key];
    if (!pending[key] && other) {
      pull[key] = other.keys;
      continue;
    }
    if (!local.length) continue;
    // A disconnected device can see only some of the projects. Keep unmatched IDs in place.
    let keys = local;
    if (key === "projects" && other) {
      const set = new Set(local);
      let cursor = 0;
      keys = other.keys.map(token => set.has(token) ? local[cursor++] : token).concat(local.slice(cursor));
    }
    if (pending[key]) publish[key] = pending[key];
    if (JSON.stringify(keys) === JSON.stringify(other?.keys)) continue;
    mine[key] = { revision:(other?.revision ?? 0) + 1, keys };
    dirty = true;
  }
  if (!active()) return;
  if (dirty) {
    const contents = JSON.stringify(mine);
    if (new TextEncoder().encode(contents).byteLength > MAX_SIZE || !validOrder("projects", mine.projects?.keys ?? [])) {
      throw new Error("The shortcut list exceeds the sync limit.");
    }
    await workspace.write(path,contents);
  }
  if (!active()) return;
  // The user may have reordered again while writeFile was pending.
  const now = readLocal().pending;
  for (const name of fields) if (now[name]) delete pull[name];
  apply(pull);
  acknowledge(publish);
  return { published:dirty, received:Object.keys(pull) };
}
