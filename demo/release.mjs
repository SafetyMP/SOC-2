// Normalized, operator-qualified evidence. This module neither fetches nor authenticates records.
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SHA = /^(?!0{40}$)[a-f0-9]{40}$/;
const DIGEST = /^(?!0{64}$)[a-f0-9]{64}$/;
const WHEN = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
const text = pattern => value => typeof value === "string" && pattern.test(value);
const time = value => text(WHEN)(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value.replace("Z", ".000Z");
const oneOf = (...options) => value => options.includes(value);
const optional = test => value => value === null || test(value);
const list = test => values => Array.isArray(values) && values.length <= 50 &&
  Array.from(values).every(test);
const record = shape => value => value !== null && typeof value === "object" &&
  Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === Object.keys(shape).length &&
  Object.entries(shape).every(([key, test]) => Object.hasOwn(value, key) && test(value[key]));

const placeholder = /^(unknown|missing|tbd|none|null|undefined|redacted|unavailable|n[._-]?a|anonymous|unverified)$/i;
const id = value => text(ID)(value) && !placeholder.test(value);
const sha = text(SHA), digest = text(DIGEST);
const source = { repository: id, pr: id };
const target = { repository: id, release: id, environment: id };
const validPacket = record({
  schema: oneOf("release-v1"), ...target, pr: id, candidate: sha, author: id,
  authority: optional(record({ ...source, candidate: sha, eligible: list(id), reference: id })),
  reviews: list(record({ ...source, commit: sha, reviewer: id, at: time,
    state: oneOf("approved", "dismissed", "changes-requested"), reference: id })),
  build: optional(record({ ...target, at: time, commit: sha, sha256: digest, reference: id,
    mapping: optional(record({ ...source, at: time, candidate: sha, result: sha, reference: id,
      equivalent: oneOf(true, false) })) })),
  deployment: optional(record({ ...target, at: time, sha256: digest, reference: id })),
});

const matches = (record, scope, fields) => fields.every(field => record[field] === scope[field]);
const distinct = values => new Set(values.map(value => value.toLowerCase())).size === values.length;
const issue = (status, detail) => ({ status, detail });
const conflict = detail => issue("conflict", detail);
const missing = detail => issue("missing", detail);
const matched = detail => issue("matched", detail);

function approvals(p) {
  const { reviews, authority } = p;
  if (!authority) return missing("Obtain the reviewer roster for this candidate.");
  if (!matches(authority, p, ["repository", "pr", "candidate"]) || !distinct(authority.eligible))
    return conflict("Resolve the roster scope or duplicate reviewer identities.");
  if (!distinct(reviews.map(r => r.reviewer)) || !distinct(reviews.map(r => r.reference)))
    return conflict("Reconcile duplicate people or review records.");
  for (const r of reviews) {
    if (!matches(r, p, ["repository", "pr"]) || r.commit !== p.candidate)
      return conflict("An approval belongs to another revision or request. Obtain a current review.");
    if (r.reviewer.toLowerCase() === p.author.toLowerCase())
      return conflict("The author cannot count as an independent reviewer.");
    if (!authority.eligible.includes(r.reviewer) || r.state !== "approved")
      return conflict("Obtain effective approvals from authorized reviewers.");
    if (p.build?.mapping && r.at >= p.build.mapping.at)
      return conflict("A review did not precede the squash. Reconcile the timeline.");
    if (p.build && r.at >= p.build.at)
      return conflict("A review did not precede the build. Reconcile the timeline.");
  }
  if (!reviews.length) return missing("Obtain two independent approvals for the candidate.");
  if (reviews.length < 2) return missing("Obtain the second independent approval for the candidate.");
  return matched("At least two distinct authorized reviewers approved the candidate.");
}

function lineage(p) {
  const b = p.build;
  if (!b) return missing("Supply the build record and artifact digest.");
  if (!matches(b, p, Object.keys(target))) return conflict("Resolve the build scope mismatch.");
  if (b.commit === p.candidate)
    return b.mapping ? conflict("Remove the conflicting merge claim after checking the direct build.")
      : matched("The build used the candidate revision directly.");
  const m = b.mapping;
  if (!m) return missing("A different commit was built. Obtain a verified squash mapping.");
  if (!matches(m, p, ["repository", "pr", "candidate"]) || m.result !== b.commit || m.at >= b.at || !m.equivalent)
    return conflict("Reconcile the squash mapping and reviewed content.");
  return matched("The supplied squash record links the candidate to the built commit.");
}

function deployed(p) {
  if (!p.deployment) return missing("Obtain the deployment record for this release.");
  if (!matches(p.deployment, p, Object.keys(target))) return conflict("Resolve the deployment scope mismatch.");
  if (!p.build) return missing("Obtain the build digest for comparison.");
  if (p.deployment.at <= p.build.at) return conflict("Resolve the deployment and build timestamps.");
  if (p.deployment.sha256 !== p.build.sha256)
    return conflict("The deployed bytes differ. Identify the artifact that actually shipped.");
  return matched("The deployed SHA-256 matches the build digest.");
}

export function assessRelease(packet) {
  if (!validPacket(packet)) throw new Error("Expected a sanitized release-v1 packet.");
  const checks = [
    { label: "Independent approval", owner: "Review lead", ...approvals(packet) },
    { label: "Build origin", owner: "Build owner", ...lineage(packet) },
    { label: "Deployed artifact", owner: "Release owner", ...deployed(packet) },
  ];
  const supported = checks.every(c => c.status === "matched");
  // Closed vocabulary. No input value is interpolated into the customer text.
  const customer = supported
    ? "For this update, the records link two independent approvals to the file listed in the delivery record. They do not establish which file reached you or certify compliance."
    : "We cannot yet confirm that two independent reviewers approved the file listed in the delivery record. Additional evidence is needed.";
  const internal = [
    "PRIVATE · Release evidence workpaper · release-v1",
    [packet.repository, packet.pr, packet.release, packet.environment].join(" / "),
    "Candidate " + packet.candidate,
    "Roster " + (packet.authority?.reference ?? "missing"),
    "Review records " + (packet.reviews.map(r => r.reference).join(", ") || "missing"),
    "Build " + (packet.build?.reference ?? "missing"),
    "Squash mapping " + (packet.build?.mapping?.reference ?? "none"),
    "Deployment " + (packet.deployment?.reference ?? "missing"),
    ...checks.map(c => [c.owner, c.status, c.detail].join(" · ")),
    "Verify source authenticity, reviewer identity and completeness before sharing any draft.",
  ].join("\n");
  return { supported, checks, customer, internal };
}

// Re-evaluate both packets independently. Earlier facts cannot fill a current gap.
export function compareRelease(previous, current, priorReply = "unknown") {
  if (!oneOf("sent", "unsent", "unknown")(priorReply)) throw Error("Invalid prior reply state.");
  const prior = assessRelease(previous);
  const result = assessRelease(current);
  if (!prior.supported) throw Error("The earlier packet must support the confirmation.");
  if (!matches(current, previous, ["repository", "pr", "release", "environment", "candidate", "author"]))
    throw Error("Cannot compare different release scopes.");

  // A revised build and deployment can agree with each other yet identify
  // different bytes from the earlier confirmation of the same release.
  const continuity = !current.deployment
    ? missing("Obtain the deployed digest before relying on the earlier reply.")
    : current.deployment.sha256 !== previous.deployment.sha256
      ? conflict("Reconcile the two deployed digests for this release with the recipient.")
      : matched("Both deployment records identify the same bytes.");
  const checks = [...result.checks, { label: "Artifact continuity", owner: "Release owner", ...continuity }];
  const supported = result.supported && continuity.status === "matched";
  const followUp = !supported;
  // A delivery assertion routes the follow-up. It cannot change the evidence.
  const disposition = supported ? "retain" : {
    sent: "correct", unsent: "hold", unknown: "verify",
  }[priorReply];
  const action = {
    retain: "The records agree. No correction is needed based on this comparison.",
    correct: "Review the correction with the team before sending it to the original recipient.",
    hold: "Keep the draft on hold until the team confirms which file the delivery record should list.",
    verify: "Check whether anyone sent the earlier reply. If a confirmation went out, review a correction with the team.",
  }[disposition];
  const customer = {
    retain: result.customer,
    correct: "Please set aside our earlier confirmation for this update. We cannot currently verify that two independent reviewers approved the file listed in the delivery record.",
    hold: "We are still checking whether two independent reviewers approved the file listed in the delivery record. We need to confirm the delivery details first.",
    verify: "If you received confirmation for this update, please set it aside. We cannot currently verify that two independent reviewers approved the file listed in the delivery record.",
  }[disposition];
  const internal = [
    "PRIVATE · Same-release comparison",
    "Earlier reply (operator supplied) · " + priorReply,
    action,
    ...result.checks.map(c => c.label + " · matched → " + c.status),
    "Artifact continuity · " + continuity.status + " · Release owner · " + continuity.detail,
    "Earlier deployed SHA-256 " + previous.deployment.sha256,
    "Current deployed SHA-256 " + (current.deployment?.sha256 ?? "missing"),
    "", "Earlier packet", prior.internal,
    "", "Current packet", result.internal,
  ].join("\n");
  return { supported, checks, followUp, disposition, action, customer, internal };
}

export function releaseExample({ review = "stale", build = "direct", deployment = "same" } = {}) {
  if (!oneOf("stale", "matched", "self", "missing")(review) ||
      !oneOf("direct", "squash", "unmapped")(build) ||
      !oneOf("same", "changed", "missing")(deployment)) throw new Error("Unknown release example.");
  const target = { repository: "cedarline", release: "REL-204", environment: "production" };
  const source = { repository: target.repository, pr: "PR-42" };
  const candidate = "b".repeat(40), commit = build === "direct" ? candidate : "c".repeat(40);
  // SHA-256 of dispatch.txt containing exactly route=2 or route=3 (no newline).
  const original = "4e23910cc575a27420817ddb71f23af7f329cc1f34731d3232367a6b2ca6fa04";
  const changed = "f634496b63d748925610caebcd2fbf1233df9014c3db681af1f6bec05a256c57";
  const reviews = [
    { ...source, reference: "R-1", state: "approved", reviewer: "Alice", commit: candidate, at: "2026-06-18T08:00:00Z" },
  ];
  if (review !== "missing") reviews.push({ ...source, reference: "R-2", state: "approved",
    reviewer: review === "self" ? "Dana" : "Bob", commit: review === "stale" ? "a".repeat(40) : candidate,
    at: "2026-06-18T09:00:00Z" });
  return {
    schema: "release-v1", ...target, ...source, author: "Dana", candidate,
    authority: { ...source, candidate, eligible: ["Alice", "Bob", "Dana"], reference: "A-1" },
    reviews,
    build: { ...target, commit, reference: "B-1", at: "2026-06-18T10:00:00Z", sha256: original,
      mapping: build === "squash" ? { ...source, candidate, result: commit, at: "2026-06-18T09:30:00Z", equivalent: true, reference: "M-1" } : null },
    deployment: deployment === "missing" ? null : { ...target, reference: "D-1",
      at: "2026-06-18T11:00:00Z", sha256: deployment === "changed" ? changed : original },
  };
}
