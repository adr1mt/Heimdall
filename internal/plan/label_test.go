package plan

import (
	"path/filepath"
	"strings"
	"testing"
)

// withLabel gives check p1 of validExam the label line written as is.
func withLabel(line string) string {
	return strings.Replace(validExam, `        description: "Se identifica"`,
		"        description: \"Se identifica\"\n        "+line, 1)
}

func TestLabelTravelsInPlan(t *testing.T) {
	p, err := Load(project(t, withLabel(`label: "Nombre del equipo"`), validInventory))
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	for _, s := range p.Students {
		if got := s.Checks[0].Label; got != "Nombre del equipo" {
			t.Errorf("%s: label=%q", s.ID, got)
		}
		if got := s.Checks[1].Label; got != "" {
			t.Errorf("%s: check without label got %q", s.ID, got)
		}
	}
}

func TestLabelAtTheLimit(t *testing.T) {
	label := strings.Repeat("ñ", MaxLabel) // characters, not bytes
	if _, err := Load(project(t, withLabel(`label: "`+label+`"`), validInventory)); err != nil {
		t.Fatalf("label of %d characters rejected: %v", MaxLabel, err)
	}
}

func TestLabelRejected(t *testing.T) {
	for _, tc := range []struct{ name, line, want string }{
		{"too long", `label: "` + strings.Repeat("a", MaxLabel+1) + `"`, "el máximo es 40"},
		{"secret reference", `label: "Clave ${AULA_PASSWORD}"`, "referencias ${...}"},
		{"student reference", `label: "Zona ${student.user}"`, "referencias ${...}"},
		{"multiline", `label: "Primera\nsegunda"`, "más de una línea"},
		{"block multiline", "label: |\n          Primera\n          segunda", "más de una línea"},
		{"leading space", `label: " DNS"`, "espacios"},
		{"trailing space", `label: "DNS "`, "espacios"},
		{"empty", `label: ""`, "está vacío"},
		{"not a string", `label: [a, b]`, "label"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dir := project(t, withLabel(tc.line), validInventory)
			for name, err := range map[string]error{
				"Load":      func() error { _, err := Load(dir); return err }(),
				"CheckExam": CheckExam(filepath.Join(dir, ExamFile)),
			} {
				if err == nil || !strings.Contains(err.Error(), tc.want) || !strings.Contains(err.Error(), "examen.yaml:") {
					t.Fatalf("%s: error=%v, want %q with file and line", name, err, tc.want)
				}
			}
		})
	}
}

func TestLabelErrorPointsAtTheCheck(t *testing.T) {
	_, err := Load(project(t, withLabel(`label: "`+strings.Repeat("a", 41)+`"`), validInventory))
	if err == nil || !strings.Contains(err.Error(), "examen.yaml:8:") {
		t.Fatalf("error=%v, want examen.yaml:8", err)
	}
}

// An exam without label resolves exactly as before: no field is filled in.
func TestNoLabelChangesNothing(t *testing.T) {
	p, err := Load(project(t, validExam, validInventory))
	if err != nil {
		t.Fatal(err)
	}
	for _, s := range p.Students {
		for _, c := range s.Checks {
			if c.Label != "" {
				t.Fatalf("%s/%s: label=%q", s.ID, c.ID, c.Label)
			}
		}
	}
}
