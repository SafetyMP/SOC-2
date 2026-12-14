# Release evidence

[Documentation](../README.md) · [Architecture](../reference/architecture.md) · [Input contract](#input-contract)

Use the offline reviewer to check a single release or compare an earlier supported packet with a new account of the same delivery. The [comparison tests](../../demo/release.test.mjs) cover records that agree individually but identify different files. Set the prior reply state only after checking the correspondence.

## Review a sanitized packet offline

Use Node.js 22 in a checkout. The [local command](../../scripts/review-release.mjs) reads a single UTF-8 JSON packet of at most 65,536 bytes. There are no dependencies to install, network calls, GitHub tokens, database writes or upload forms. It uses the [same evaluator](../../demo/release.mjs) as the public example. It never imports a report, adds sample facts to a packet or changes the three GitHub configuration checks.

Try a deliberately stale synthetic approval in a private scratch directory outside all Git checkouts. Exit 2 is expected for this example.

```sh
scratch=$(mktemp -d)
scratch=$(cd "$scratch" && pwd -P)
node scripts/review-release.mjs --example > "$scratch/example.json"
node scripts/review-release.mjs "$scratch/example.json" "$scratch/drafts"
```

For real use, replace the entire packet with independently verified, sanitized records. Never reuse sample fields. Give the command absolute paths without symbolic links or parent-directory shortcuts. Keep the input and output parent private and outside repositories. The output directory must be new. Use a trusted filesystem under your control.

| Exit | Meaning |
| --- | --- |
| 0 | All three links are supported by the supplied records. |
| 2 | Missing or conflicting evidence. Read the workpaper. |
| 1 | Invalid packet, unsafe path or I/O error. Disregard any partial output. |

Both drafts stay local under a new private directory. **internal.txt** contains the release scope, evidence references, candidate, input fingerprint, findings and responsible roles. **customer-draft.txt** uses one of two fixed paragraphs. It contains no supplied identifiers. Keep both private until a human checks the source records and the recipient. Place the reviewed reply in the correct customer thread for this single deployment. No message is sent.

## Recheck an earlier draft

[Try the revised records](https://safetymp.github.io/SOC-2/?release-review=matched&release-deployment=changed&release-compare=prior&release-rebuilt=yes#release). The earlier packet identifies `route=2` and the new one identifies `route=3`. Each has matching build and deployment records. Clear **Compare with Priya’s earlier draft** to see the single-packet result. Select it again to see why the release owner needs to identify which file reached Eastbank. Choose **No deployment record** to see the difference between a conflict and a missing record.

For the offline version, pass the earlier supported packet first and the current packet second. The example below uses a stale review in the second packet. Expect exit 2.

```bash
scratch=$(mktemp -d)
scratch=$(cd "$scratch" && pwd -P)
node scripts/review-release.mjs --example-supported > "$scratch/earlier.json"
node scripts/review-release.mjs --example > "$scratch/current.json"
node scripts/review-release.mjs --compare "$scratch/earlier.json" "$scratch/current.json" "$scratch/comparison"
```

The same path, size and schema checks apply to each file. Order comes from the operator. Verify which packet informed the earlier draft and that both describe the same delivery. The earlier packet must support the claim. Repository, PR, release, environment, candidate and author must match exactly. A different scope or unsupported earlier packet returns exit 1 without writing drafts. Review a different release separately.

The command evaluates the current packet independently. It carries no old approvals forward. Keeping the claim requires all three current checks and the same deployed digest as before. The workpaper records the transitions, both packet fingerprints and the two deployment digests when available. A missing or conflicting link returns exit 2. Hold the old draft and check the sent record. If a confirmation went out, review the conditional correction in `customer-draft.txt` with the release owner before sharing. A discrepancy does not establish which packet is accurate, whether a customer received a file or whether anyone sent a message. Nothing is sent automatically.

## Route the reply

The [customer case](https://safetymp.github.io/SOC-2/) asks whether to stand by an answer when a later record identifies a different file. Compare the records and try three histories for the same evidence. Use the optional flag with the scratch files above to reproduce the reply routing privately.

```sh
node scripts/review-release.mjs --compare --prior-reply sent "$scratch/earlier.json" "$scratch/current.json" "$scratch/sent-review"
```

| Earlier reply | If the claim loses support |
| --- | --- |
| `sent` | Review a correction for the original recipient. |
| `unsent` | Hold the earlier draft and prepare an interim update. |
| `unknown` or omitted | Check what went out before using the conditional correction. |

If the evidence still supports the claim, all three states keep the same scoped confirmation. It covers approval of the file listed in the delivery record. Determining what arrived requires independent evidence from the recipient. The operator must verify communication history. Supplying the flag cannot change an evidence check or the exit status for a valid comparison.

[OpenSSF Scorecard](https://github.com/ossf/scorecard/blob/main/docs/checks.md#code-review) examines project review practices. [Cosign](https://github.com/sigstore/cosign) can verify signatures against an expected identity or key. This narrower workflow starts with qualified records and checks whether a particular assurance still holds. Authenticate sources separately.

## Input contract

Run `node scripts/review-release.mjs --example` to see the complete field layout. The command rejects additional or duplicate keys, escaped tokens and invalid values. IDs use 1–64 ASCII letters, digits, dots, underscores or hyphens, starting with a letter or digit. Use consistent pseudonyms. Never supply credentials, personal details, raw patches, free text or URLs. Common placeholder IDs such as `unknown` are rejected. The operator still has to exclude unresolved identities.

| Record | Qualification and linkage |
| --- | --- |
| Scope | Use `schema` equal to `release-v1`. Identify the repository, PR, release, environment, candidate and author. Candidate and commit values are full lowercase 40-digit Git hex IDs. |
| Authority | Supply the approved roster reference and eligible people for the exact repository, PR and candidate. Use null if unavailable. Verify eligibility at review time and identity independence outside this tool. |
| Reviews | Supply the effective record for each person, with a unique reference, reviewer, repository, PR, commit, state and time. Use an empty list for no reviews. Provide at most 50 reviewers and 50 eligible people. Consolidate aliases before import. Resolve superseded reviews and dismissals from the complete history. The evaluator rejects duplicate people or references, including case-only duplicates. A stale, self, unauthorized, dismissed or changes-requested entry blocks the claim. Two different eligible non-author approvals of the exact candidate are required. |
| Build | Supply the repository, release, environment, reference, timestamp, commit and SHA-256 digest. For a direct build set mapping to null. For a squash, supply the source repository, PR, candidate, resulting commit, merge time, reference and a qualified equivalent-content declaration. Only true with matching endpoints is supported. Use null for an unavailable build or mapping. Other merge strategies require a separate policy. |
| Deployment | Supply the repository, release, environment, reference, timestamp and measured artifact SHA-256, or null if unknown. Verify that this record describes the actual delivered artifact. Both digests must be 64 lowercase hex digits and equal. A filename is insufficient. |

Use UTC second timestamps such as `2026-06-18T10:00:00Z`. Both approvals must strictly precede the build, and also precede the merge for a squash. The squash must precede the build and the deployment must follow it. Equal timestamps cannot establish order. The direct path makes no assertion about merge time. Each evidence type has its own reference namespace.

The operator supplies identity resolution, source authentication, completeness and the qualified squash relationship. This tool compares those assertions. It does not authenticate signatures, recalculate digests on a production host, infer code equivalence, enforce GitHub policy or authorize a release. Use a signed provenance verifier when custody matters. The [FidusGate review](https://github.com/SafetyMP/FidusGate) also distinguishes exact revision and reviewer independence from downstream effects. Its raw snapshots are outside this input format.

## Comparison and checks

The [configuration collector](../../sensors/github_assessment.py) does not read individual deployments. The [earlier workpaper](../../demo/model.mjs) checks two distinct reviewers before the merge on a linked PR. Hold that timeline fixed and substitute a single deployed byte. The timeline still supports its original review finding. The release review withholds the broader artifact claim.

The [tests](../../demo/release.test.mjs) exercise the original 36 synthetic combinations. Nine meet the new reviewer condition alone. Only two also connect the build and unchanged deployment. These counts describe the authored matrix, not customer error rates. The [Lean model](../../lean/ReleaseEvidence.lean) proves the finite exercise admits only a matched review, a direct or qualified squash path and unchanged bytes. The model also shows why a revised build and deployment can pass independently while failing continuity. The replay checks 48 current examples and 96 same-release comparisons against JavaScript, assuming an earlier supported packet of the same scope. The finite reply model also establishes that only an unsupported claim with an earlier sent confirmation routes to a correction. The JavaScript replay checks all three reply states per comparison. The proof does not establish parser correctness, evidence authenticity or correctness for arbitrary imports.

```sh
node --test demo/release.test.mjs
./scripts/check-lean.sh
```

A credible baseline is a signed artifact verifier plus a structured response template. Compare the same unseen cases on unsupported confirmations, necessary holds, omitted follow-up, disclosure of internal references and time to a usable reply. A clean synthetic run alone cannot establish a practical advantage.

## Browser simulation

Start with the [Eastbank email](https://safetymp.github.io/SOC-2/). Open **Technical · Inspect and change the evidence** in the attachment to vary reviewer independence, the connection between versions, the prepared file and the delivery listing. Preview a reply and expand **Technical evidence for this reply** in the private note. Compare the source records and choose a follow-up. The exercise updates the evidence in place and asks for a fresh decision.

## How Priya chooses what to reopen

The [inbox model](../../demo/reply.mjs) runs the same release comparison separately for each of three fictional deliveries. Eastbank’s evidence and correspondence are editable. Brook Foods has matching records. Field Market has a draft and lacks a current delivery listing. Each comparison covers only one delivery. This simulation does not monitor email or discover other customers.

The exercise counts an unresolved answer left alone as a missed issue. It counts reopening a supported answer as a needless review. The same comparison supplies the reference result for all three plans. That makes the tradeoff easy to inspect, but cannot measure the tool’s accuracy against actual customer outcomes.

Assume a full review takes 15 minutes. The third plan adds the chosen preparation time for all three comparisons and includes a full review of each unresolved answer. Gathering the evidence can erase the advantage. Give a reviewer unseen cases with independently checked answers to test whether a checklist could do the same work for less.

## Separate technical exercises

The [release review](https://safetymp.github.io/SOC-2/#release) tests a single customer claim. It uses synthetic records for Eastbank. The [June timeline](https://safetymp.github.io/SOC-2/#case) shows a separate version of the same fictional release. Its quarter register spans multiple changes. Never combine their records.

1. Set **Second approval** to **Bob approved candidate B**. Two independent reviewers now cover B.
2. Select the verified squash link. The commit ID changes, but the qualified mapping still connects the reviewed content to the build.
3. Select **One byte changed**. The filename stays the same. The contents change from `route=2` to `route=3` with no trailing newline. The customer draft withdraws confirmation. Check the full SHA-256 values and the internal request for the release owner.
4. Switch to an earlier approval and remove the deployment record. Both gaps need follow-up. The reply never includes the internal references.
