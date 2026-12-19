import { getPage, http, type PageQuery } from "@/lib/http";
import { COUNSELLOR_TYPES, fullName, type CounsellorType, type Member, type Role } from "@/store/setup.store";

/** A staff member as the lists show them: the server also names their campus and gate */
export type Staff = Member & { campusName: string; gateName: string };
/** What the add and edit form sends */
export type StaffBody = Omit<Member, "id" | "state" | "name">;

// Counsellors, gate guards and reception: a common.User with the Staff role, its staff.Staff row (role
// ADMISSION_COUNSELLOR, VISITOR_MANAGER or RECEPTION) and its staff.StaffProfile

type StaffDto = {
  id: number; kind: Role; email: string; campus: number; campus_name: string; gate_name: string; honorific: string;
  first_name: string; middle_name: string; last_name: string; phone_number: string; employee_id: string;
  staff_type: number | null; gate: number | null; photo: string; photo_key: string; gender: string; joining_date: string | null;
  languages: string[];
};

/** keyed-backend staff.StaffType numbers for COUNSELLOR_TYPES */
const STAFF_TYPE_NUMBER: Record<CounsellorType, number> = { "Admission Counsellor": 11, "Admission Manager": 13, "Head of Admissions": 12 };
const staffTypeLabel = (value: number | null) => COUNSELLOR_TYPES.find((label) => STAFF_TYPE_NUMBER[label] === value);

const toStaff = (dto: StaffDto): Staff => {
  const parts = { first: dto.first_name, middle: dto.middle_name, last: dto.last_name };
  return {
    id: String(dto.id), role: dto.kind, state: "Invited", name: fullName(parts), ...parts,
    honorific: dto.honorific || undefined, email: dto.email, mobile: dto.phone_number, campusId: String(dto.campus), campusName: dto.campus_name, gateName: dto.gate_name,
    gateId: dto.gate ? String(dto.gate) : undefined, staffType: staffTypeLabel(dto.staff_type), employeeId: dto.employee_id,
    photo: dto.photo || undefined, photoKey: dto.photo_key, gender: dto.gender || undefined, joined: dto.joining_date ?? undefined, languages: dto.languages,
  };
};

const staffBody = (member: StaffBody) => ({
  kind: member.role, email: member.email?.trim().toLowerCase(), campus: Number(member.campusId),
  honorific: member.honorific ?? "", first_name: member.first?.trim() ?? "", middle_name: member.middle?.trim() ?? "",
  last_name: member.last?.trim() ?? "", phone_number: member.mobile.replace(/[\s-]/g, ""), employee_id: member.employeeId ?? "",
  staff_type: member.staffType ? STAFF_TYPE_NUMBER[member.staffType] : null, gate: member.gateId ? Number(member.gateId) : null,
  // The storage key from the upload API; "" removes the photo
  photo_key: member.photoKey ?? "", gender: member.gender ?? "", joining_date: member.joined || null, languages: member.languages ?? [],
});

export async function listStaff() {
  const { data } = await http.get<StaffDto[]>("/arrivee/staff/");
  return data.map(toStaff);
}

/** One page of one kind of staff (filters.kind: counsellor, guard or reception), searched by name, phone, id or email */
export const pageStaff = (query: PageQuery) => getPage<StaffDto, Staff>("/arrivee/staff/", query, toStaff);

/** Creates their login too, with the default password */
export async function createStaff(member: StaffBody) {
  const { data } = await http.post<StaffDto>("/arrivee/staff/", staffBody(member));
  return toStaff(data);
}

export async function updateStaff(id: string, member: StaffBody) {
  await http.patch(`/arrivee/staff/${id}/`, staffBody(member));
}

/** Their login is removed too */
export async function deleteStaff(id: string) {
  await http.delete(`/arrivee/staff/${id}/`);
}
