import { getPage, http, type PageQuery } from "@/lib/http";
import { STAGES, type CambridgeStage, type Grade } from "@/store/setup.store";

// Grades per campus, in order (arrivee_grade)

type GradeDto = { id: number; campus: number; name: string; label: string; stage: string; order: number; is_active: boolean };

export type GradeFields = Omit<Grade, "id">;

/** The server's stage keys, in the same order as STAGES */
const STAGE_KEYS = ["early_years", "primary", "lower_secondary", "upper_secondary", "advanced"];
export const stageLabel = (key: string): CambridgeStage => STAGES[STAGE_KEYS.indexOf(key)] ?? "Primary";
export const stageKey = (label: CambridgeStage) => STAGE_KEYS[STAGES.indexOf(label)]!;

const toGrade = (dto: GradeDto): Grade => ({
  id: String(dto.id), name: dto.name, label: dto.label, stage: stageLabel(dto.stage), active: dto.is_active,
});

const gradeBody = (campusId: string, grade: GradeFields) => ({
  campus: Number(campusId), name: grade.name.trim(), label: grade.label.trim(), stage: stageKey(grade.stage), is_active: grade.active,
});

/** Every grade, already in each campus's order, each with the id of its campus */
export async function listGrades() {
  const { data } = await http.get<GradeDto[]>("/arrivee/grades/");
  return data.map((dto) => ({ campusId: String(dto.campus), grade: toGrade(dto) }));
}

/** One page of grades in each campus's order, searched by name, label or campus */
export const pageGrades = (query: PageQuery) =>
  getPage<GradeDto, { campusId: string; grade: Grade }>("/arrivee/grades/", query, (dto) => ({ campusId: String(dto.campus), grade: toGrade(dto) }));

/** Added at the end of the campus's list */
export async function createGrade(campusId: string, grade: GradeFields) {
  const { data } = await http.post<GradeDto>("/arrivee/grades/", gradeBody(campusId, grade));
  return toGrade(data);
}

export async function updateGrade(id: string, campusId: string, grade: GradeFields) {
  await http.patch(`/arrivee/grades/${id}/`, gradeBody(campusId, grade));
}

/** gradeIds: every grade of the campus, in the new order */
export async function reorderGrades(campusId: string, gradeIds: string[]) {
  await http.post("/arrivee/grades/reorder/", { campus: Number(campusId), grade_ids: gradeIds.map(Number) });
}

export async function deleteGrade(id: string) {
  await http.delete(`/arrivee/grades/${id}/`);
}
