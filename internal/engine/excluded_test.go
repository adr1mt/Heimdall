package engine

import (
	"context"
	"fmt"
	"reflect"
	"testing"

	"heimdall/internal/model"
	"heimdall/internal/plan"
)

// TestExcludedStudentDoesNotMoveTheOthersDenominator is the acceptance of
// excluded: true. The excluded student appears in the report with no grade,
// and everybody else is measured against the same total as always.
func TestExcludedStudentDoesNotMoveTheOthersDenominator(t *testing.T) {
	present := withUser(student("alu1"), "alu1")
	excluded := plan.StudentPlan{ID: "alu2", Name: "alu2", Excluded: true}
	dial, _ := dialerFor(map[string]Session{"alu1": echoSession()}, nil)

	alone := Run(context.Background(), testPlan(present), Options{
		RunID: "R1", Secrets: secrets, Dial: dial, Concurrency: 2,
	})
	together := Run(context.Background(), testPlan(present, excluded), Options{
		RunID: "R2", Secrets: secrets, Dial: dial, Concurrency: 2,
	})

	if a, b := find(t, alone, "alu1").Score, find(t, together, "alu1").Score; !reflect.DeepEqual(a, b) {
		t.Errorf("la nota de alu1 cambió con un compañero excluded: %s vs %s", show(b), show(a))
	}

	out := find(t, together, "alu2")
	if out.Status != model.StudentExcluded {
		t.Errorf("estado del excluido = %q", out.Status)
	}
	if out.Score.Final != nil || out.Score.Provisional != nil {
		t.Errorf("el alumno excluido tiene nota: %+v", out.Score)
	}
	if out.Score.Total != find(t, together, "alu1").Score.Total {
		t.Errorf("el excluido se mide sobre un total distinto: %v", out.Score.Total)
	}
	if len(out.Checks) != 0 {
		t.Errorf("el alumno excluido trae %d comprobaciones", len(out.Checks))
	}
}

// A check without a command cannot leave the PLAN (ADR-0051). If one reached
// the engine anyway, it is an engine error, never a grade, and nothing is
// dialled for it.
func TestCheckWithoutCommandIsAnEngineError(t *testing.T) {
	sp := withUser(student("alu1"), "alu1")
	sp.Checks[0].Cmd = nil
	dial, _ := dialerFor(map[string]Session{"alu1": echoSession()}, nil)

	run := Run(context.Background(), testPlan(sp), Options{
		RunID: "R1", Secrets: secrets, Dial: dial, Concurrency: 2,
	})

	c := find(t, run, "alu1").Checks[0]
	if c.Status != model.Unevaluated || c.Cause != model.CauseEngineError {
		t.Errorf("sin comando = %s/%s, se esperaba UNEVALUATED/ENGINE_ERROR", c.Status, c.Cause)
	}
	if c.Execution != nil {
		t.Errorf("una comprobación sin comando registró una ejecución: %+v", c.Execution)
	}
}

// show prints a score with its two nullable grades resolved, so a failure
// message says 100 and not an address.
func show(s model.Score) string {
	grade := func(p *int) string {
		if p == nil {
			return "sin nota"
		}
		return fmt.Sprint(*p)
	}
	return fmt.Sprintf("obtenido %v de %v (evaluable %v), provisional %s, final %s, %s",
		s.Obtained, s.Total, s.Evaluable, grade(s.Provisional), grade(s.Final), s.Status)
}
