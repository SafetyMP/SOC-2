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

end ReleaseEvidence
open ReleaseEvidence

def main : IO Unit := do
  let reviews : List (String × Review) :=
    [("matched", .candidate), ("stale", .stale), ("self", .author), ("missing", .missing)]
  let builds : List (String × Build) :=
    [("direct", .direct), ("squash", .squash), ("unmapped", .unmapped)]
  let deployments : List (String × Deployment) :=
    [("same", .same), ("changed", .changed), ("missing", .missing)]
  for (name, r) in reviews do
    for (origin, b) in builds do
      for (artifact, d) in deployments do
        IO.println s!"{name} {origin} {artifact} {supported r b d}"
