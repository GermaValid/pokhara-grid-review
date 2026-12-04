const key = "pokhara:report-role";
const roles = new Set(["a", "b", "c"]);
let active = "a";
try {
  const saved = localStorage.getItem(key);
  if (roles.has(saved)) active = saved;
} catch {
  // The role can still be changed during this visit.
}

export function currentRole() {
  return active;
}

export function chooseRole(role) {
  if (!roles.has(role) || role === active) return;
  active = role;
  try { localStorage.setItem(key, role); } catch {}
  document.dispatchEvent(new CustomEvent("pokhara:role", { detail: role }));
}

export function onRoleChange(listener) {
  document.addEventListener("pokhara:role", event => listener(event.detail));
}
