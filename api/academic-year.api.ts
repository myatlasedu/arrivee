import { getPage, http, type PageQuery } from "@/lib/http";
import type { AcademicYear } from "@/store/setup.store";

// Academic years per campus (arrivee_academic_year)

type YearDto = {
  id: number; campus: number; campus_name: string; name: string; from_date: string; to_date: string;
  is_active: boolean; is_admission_closed: boolean; is_admission_fee_accepted: boolean;
};

export type YearFields = Omit<AcademicYear, "id">;
/** A year as the list shows it: the server names its campus too */
export type YearRow = AcademicYear & { campusId: string; campusName: string };

const toYear = (dto: YearDto): AcademicYear => ({
  id: String(dto.id), name: dto.name, from: dto.from_date, to: dto.to_date,
  active: dto.is_active, admissionClosed: dto.is_admission_closed, feeAccepted: dto.is_admission_fee_accepted,
});

const yearBody = (campusId: string, year: YearFields) => ({
  campus: Number(campusId), name: year.name.trim(), from_date: year.from, to_date: year.to,
  is_active: year.active, is_admission_closed: year.admissionClosed, is_admission_fee_accepted: year.feeAccepted,
});

/** Every year, each with the id of its campus */
export async function listYears() {
  const { data } = await http.get<YearDto[]>("/arrivee/academic-years/");
  return data.map((dto) => ({ campusId: String(dto.campus), year: toYear(dto) }));
}

/** One page of years, searched by year or campus name; filters: campus (an id) and status (open, closed or inactive) */
export const pageYears = (query: PageQuery) =>
  getPage<YearDto, YearRow>("/arrivee/academic-years/", query, (dto) => ({ ...toYear(dto), campusId: String(dto.campus), campusName: dto.campus_name }));

export async function createYear(campusId: string, year: YearFields) {
  const { data } = await http.post<YearDto>("/arrivee/academic-years/", yearBody(campusId, year));
  return toYear(data);
}

/** Also moves the year to another campus when campusId changes */
export async function updateYear(id: string, campusId: string, year: YearFields) {
  await http.patch(`/arrivee/academic-years/${id}/`, yearBody(campusId, year));
}

export async function deleteYear(id: string) {
  await http.delete(`/arrivee/academic-years/${id}/`);
}
