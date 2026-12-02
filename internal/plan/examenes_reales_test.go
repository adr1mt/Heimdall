package plan

import (
	"testing"
)

// The RA2 exam of docs/design/01-TRADUCCION-EXAMENES.md, translated to the
// format of 02-FORMATO.md. The PLAN has to resolve it whole: every check, for
// every student, with its assertion ready to evaluate.
func TestRealExamsPlanCompletely(t *testing.T) {
	cases := []struct {
		name     string
		dir      string
		checks   int
		weight   float64
		students int // evaluable
	}{
		{"E2 · RA2 servicios de red", "../../testdata/formato", 8, 9, 2},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			p, err := Load(c.dir)
			if err != nil {
				t.Fatalf("Load: %v", err)
			}
			if p.Summary.CheckCount != c.checks || p.Summary.TotalWeight != c.weight {
				t.Errorf("plan = %d comprobaciones y peso %v, se esperaba %d y %v",
					p.Summary.CheckCount, p.Summary.TotalWeight, c.checks, c.weight)
			}

			evaluable := 0
			for _, s := range p.Students {
				if s.Excluded {
					continue
				}
				evaluable++
				if len(s.Checks) != c.checks {
					t.Fatalf("el alumno %q tiene %d comprobaciones y el plan %d",
						s.ID, len(s.Checks), c.checks)
				}
				for _, check := range s.Checks {
					// Every check must be ready to run: a command on a
					// machine, and exactly one thing to compare.
					if len(check.Cmd) == 0 || check.Target.IP == "" {
						t.Errorf("%s/%s no tiene comando o máquina", s.ID, check.ID)
					}
					if n := countAssertions(Check{
						Contains: check.Contains, NotContains: check.NotContains,
						Equals: check.Equals, ExitCode: check.ExitCode, Near: check.Near,
					}); n != 1 {
						t.Errorf("%s/%s tiene %d aserciones", s.ID, check.ID, n)
					}
					for _, arg := range check.Cmd {
						if containsSecretRef(arg) {
							t.Errorf("%s/%s lleva una referencia sin sustituir", s.ID, check.ID)
						}
					}
				}
			}
			if evaluable != c.students {
				t.Errorf("alumnos evaluables = %d, se esperaba %d", evaluable, c.students)
			}
		})
	}
}
