function hasRole(member, roleId) {
  if (!member || !roleId) return false;
  const roles = member.roles?.cache;
  return Boolean(roles?.has?.(roleId));
}

function hasPermission(member, permission) {
  if (!member || !permission) return false;
  return Boolean(member.permissions?.has?.(permission));
}

function isOwner(userId, ownerIds = []) {
  if (!userId || !Array.isArray(ownerIds)) return false;
  return ownerIds.map(String).includes(String(userId));
}

function canRunCommand({ userId, ownerIds = [], member, permission } = {}) {
  if (isOwner(userId, ownerIds)) return true;
  if (!permission) return false;
  return hasPermission(member, permission);
}

module.exports = { hasRole, hasPermission, isOwner, canRunCommand };
