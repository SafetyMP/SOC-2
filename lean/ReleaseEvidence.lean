/- Finite model of the release example. Assumes evidence and scope identifiers
   have been authenticated and normalized. Does not model source authenticity,
   JSON parsing, identity resolution, or human approval of a communication. -/
namespace ReleaseEvidence

inductive Review where | stale | candidate | author | missing
  deriving DecidableEq
inductive Build where | direct | squash | unmapped
  deriving DecidableEq
inductive Deployment where | same | changed | missing
  deriving DecidableEq

def approvals (r : Review) : Nat := match r with
  | .candidate => 2
  | _ => 1

def traced (b : Build) : Bool := match b with
  | .direct | .squash => true
  | .unmapped => false

def supported (r : Review) (b : Build) (d : Deployment) : Bool :=
  decide (2 ≤ approvals r) && traced b && decide (d = .same)

theorem scoped_release (r : Review) (b : Build) (d : Deployment) :
    supported r b d = true ↔
      r = .candidate ∧ (b = .direct ∨ b = .squash) ∧ d = .same := by
  cases r <;> cases b <;> cases d <;> decide

theorem changed_never_supported (r : Review) (b : Build) :
    supported r b .changed = false := by simp [supported]

-- The earlier packet supports the same release and records the original file.
-- In the revisedBuild case the new build and deployment match each other.
inductive Latest where | original | replaced | revisedBuild | missing
  deriving DecidableEq

def currentFile : Latest → Deployment
  | .original | .revisedBuild => .same
  | .replaced => .changed
  | .missing => .missing

def retain (r : Review) (b : Build) (f : Latest) : Bool :=
  supported r b (currentFile f) && decide (f = .original)

theorem retain_only_with_original (r : Review) (b : Build) (f : Latest) :
    retain r b f = true ↔
      r = .candidate ∧ (b = .direct ∨ b = .squash) ∧ f = .original := by
  cases r <;> cases b <;> cases f <;> decide

example : supported .candidate .direct (currentFile .revisedBuild) = true ∧
    retain .candidate .direct .revisedBuild = false := by decide

-- Reply status can route a follow-up but cannot authorize a confirmation.
inductive PriorReply where | sent | unsent | unknown
  deriving DecidableEq

def disposition (keep : Bool) (p : PriorReply) : String :=
  if keep then "retain"
  else match p with
    | .sent => "correct"
    | .unsent => "hold"
    | .unknown => "verify"

theorem retain_iff_supported (keep : Bool) (p : PriorReply) :
    disposition keep p = "retain" ↔ keep = true := by
  cases keep <;> cases p <;> decide

theorem correction_iff_sent_and_unsupported (keep : Bool) (p : PriorReply) :
    disposition keep p = "correct" ↔ keep = false ∧ p = .sent := by
  cases keep <;> cases p <;> decide

end ReleaseEvidence
open ReleaseEvidence

def main : IO Unit := do
  let reviews : List (String × Review) :=
    [("matched", .candidate), ("stale", .stale), ("self", .author), ("missing", .missing)]
  let builds : List (String × Build) :=
    [("direct", .direct), ("squash", .squash), ("unmapped", .unmapped)]
  let deployments : List (String × Latest) :=
    [("same", .original), ("changed", .replaced), ("missing", .missing), ("revised", .revisedBuild)]
  for (name, r) in reviews do
    for (origin, b) in builds do
      for (artifact, d) in deployments do
        let keep := retain r b d
        IO.println s!"{name} {origin} {artifact} {supported r b (currentFile d)} {keep} {disposition keep .sent} {disposition keep .unsent} {disposition keep .unknown}"
