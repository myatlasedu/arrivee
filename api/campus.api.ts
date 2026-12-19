import { getPage, http, type Paged, type PageQuery } from "@/lib/http";
import type { Campus, Gate } from "@/store/setup.store";

// Campuses (schools.Campus) and their gates (arrivee_gate)

type CampusDto = {
  id: number; name: string; address: string; latitude: string | null; longitude: string | null;
  /** A short-lived link to show it, and the storage key it's saved as */
  logo: string; logo_key: string; vr_link: string | null;
};
type GateDto = { id: number; campus: number; name: string };

/** The campus fields the server keeps */
export type CampusFields = Pick<Campus, "name" | "address" | "lat" | "lng" | "logoKey" | "vr">;

const toCampus = (dto: CampusDto, gates: Gate[]): Campus => ({
  id: String(dto.id), name: dto.name, address: dto.address, gates,
  lat: dto.latitude ?? "", lng: dto.longitude ?? "", logo: dto.logo || undefined, logoKey: dto.logo_key, vr: dto.vr_link ?? "",
});

const toGate = (dto: GateDto): Gate => ({ id: String(dto.id), name: dto.name });

const campusBody = (fields: Partial<CampusFields>) => ({
  name: fields.name?.trim(),
  address: fields.address?.trim(),
  latitude: fields.lat === undefined ? undefined : fields.lat.trim() || null,
  longitude: fields.lng === undefined ? undefined : fields.lng.trim() || null,
  vr_link: fields.vr === undefined ? undefined : fields.vr.trim() || null,
});

/** Every campus with its gates. Academic years and grades are added by the school loader. */
export async function listCampuses(): Promise<Campus[]> {
  const [campuses, gates] = await Promise.all([http.get<CampusDto[]>("/arrivee/campuses/"), http.get<GateDto[]>("/arrivee/gates/")]);
  return campuses.data.map((dto) => toCampus(dto, gates.data.filter((gate) => gate.campus === dto.id).map(toGate)));
}

/** Just each campus's id and name, for campus pickers and filters that don't need its gates */
export async function listCampusNames() {
  const { data } = await http.get<CampusDto[]>("/arrivee/campuses/");
  return data.map((dto) => ({ id: String(dto.id), name: dto.name }));
}

/** One page of campuses with their gates, searched by name or address */
export async function pageCampuses(query: PageQuery): Promise<Paged<Campus>> {
  const [page, gates] = await Promise.all([getPage<CampusDto, CampusDto>("/arrivee/campuses/", query, (d) => d), http.get<GateDto[]>("/arrivee/gates/")]);
  return { count: page.count, results: page.results.map((dto) => toCampus(dto, gates.data.filter((gate) => gate.campus === dto.id).map(toGate))) };
}

/** A new campus; the server gives it a first gate */
export async function createCampus(name: string, address: string): Promise<Campus> {
  const { data } = await http.post<CampusDto>("/arrivee/campuses/", campusBody({ name, address }));
  const gates = await http.get<GateDto[]>("/arrivee/gates/");
  return toCampus(data, gates.data.filter((gate) => gate.campus === data.id).map(toGate));
}

export async function updateCampus(id: string, fields: CampusFields) {
  await http.patch(`/arrivee/campuses/${id}/`, { ...campusBody(fields), logo_key: fields.logoKey ?? "" });
}

export async function deleteCampus(id: string) {
  await http.delete(`/arrivee/campuses/${id}/`);
}

export async function createGate(campusId: string, name: string): Promise<Gate> {
  const { data } = await http.post<GateDto>("/arrivee/gates/", { campus: Number(campusId), name });
  return toGate(data);
}

export async function renameGate(id: string, name: string) {
  await http.patch(`/arrivee/gates/${id}/`, { name: name.trim() });
}

/** The server moves the gate's guards to another gate of the campus */
export async function deleteGate(id: string) {
  await http.delete(`/arrivee/gates/${id}/`);
}
