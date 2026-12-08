import Lean

namespace WorkflowInventory

structure Row where
  id : Nat
  activeFile : Bool
  deriving Lean.ToJson

/-- A definitive observation requires the advertised number of distinct IDs.
    The collector supplies the active-file predicate from each validated row. -/
def complete (total : Nat) (rows : List Row) : Prop :=
  rows.length = total ∧ (rows.map Row.id).Nodup ∧ rows.all (fun r => r.id > 0) = true

instance (total : Nat) (rows : List Row) : Decidable (complete total rows) := by
  unfold complete
  infer_instance

def assess (total : Nat) (rows : List Row) : Option Bool :=
  if complete total rows then some (rows.any Row.activeFile) else none

theorem definitive_iff (total : Nat) (rows : List Row) (observed : Bool) :
    assess total rows = some observed ↔
      complete total rows ∧ rows.any Row.activeFile = observed := by
  by_cases h : complete total rows <;> simp [assess, h]

theorem absence_requires_every_row (total : Nat) (rows : List Row)
    (h : assess total rows = some false) :
    complete total rows ∧ ∀ r ∈ rows, r.activeFile = false := by
  obtain ⟨coverage, absent⟩ := (definitive_iff ..).mp h
  exact ⟨coverage, by simpa using absent⟩

def exampleCase (total : Nat) (rows : List Row) : Lean.Json :=
  Lean.Json.mkObj [("total", Lean.toJson total), ("rows", Lean.toJson rows),
    ("expected", Lean.toJson (assess total rows))]

/-- Cover empty and short listings, duplicate and distinct IDs, active and
    inactive rows, and declared totals below, at and above the actual length. -/
def cases : List Lean.Json := Id.run do
  let choices := [0, 1, 2].flatMap fun id => [false, true].map (Row.mk id)
  let rows := [[]] ++ choices.map ([·]) ++ choices.flatMap (fun a => choices.map ([a, ·]))
  return [0, 1, 2, 3].flatMap fun total => rows.map (exampleCase total)

end WorkflowInventory

def main : IO Unit := IO.println (Lean.toJson WorkflowInventory.cases).compress
