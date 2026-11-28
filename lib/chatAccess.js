export function assignedLocationId(user, session) {
  return String(user?.locationId || session.locationId || session.locationIds?.[0] || "");
}

export function targetIsAllowed(session, currentUser, target) {
  if (!target || String(target._id) === String(session.userId)) return false;
  if (target.companyId && String(target.companyId) !== String(session.companyId)) return false;

  const myLocation = assignedLocationId(currentUser, session);
  const theirLocation = String(target.locationId || "");

  if (session.role === "admin") return target.role === "manager";
  if (session.role === "manager") {
    return target.role === "admin"
      || (target.role === "staff" && Boolean(myLocation) && theirLocation === myLocation)
      || (target.role === "manager" && Boolean(myLocation) && Boolean(theirLocation) && theirLocation !== myLocation);
  }
  return session.role === "staff"
    && (target.role === "staff" || target.role === "manager")
    && Boolean(myLocation)
    && theirLocation === myLocation;
}
