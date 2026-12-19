import { http } from "@/lib/http";
import { linkFields, useSetup, type Data } from "@/store/setup.store";

// The school's admissions journey on keyed-backend (arrivee_journey): the builder's draft, and what families get
// once it's published (arrivee_journey_version). The draft is exactly what Export JSON gives: {stages, steps}.

export type JourneyDraft = Pick<Data, "name" | "template" | "stages" | "steps">;
export type JourneyState = { published: { number: number; publishedAt: string } | null; unpublishedChanges: boolean };

type JourneyDto = {
  name: string; template: string; draft: Pick<Data, "stages" | "steps"> | null; draft_updated_at: string | null;
  published: { number: number; published_at: string } | null; unpublished_changes: boolean;
};

const toState = (d: JourneyDto): JourneyState => ({
  published: d.published && { number: d.published.number, publishedAt: d.published.published_at }, unpublishedChanges: d.unpublished_changes,
});

/** Puts the saved draft in the builder; a school with none yet saves the journey it has now */
export async function loadJourney() {
  const { data } = await http.get<JourneyDto>("/arrivee/journey/");
  if (!data.draft) {
    const { name, template, stages, steps } = useSetup.getState();
    return saveJourney({ name, template, stages, steps });
  }
  useSetup.getState().sync((d) => {
    d.name = data.name || d.name;
    d.template = data.template || d.template;
    d.stages = data.draft!.stages;
    d.steps = linkFields(data.draft!.steps);
  });
  return toState(data);
}

export async function saveJourney(j: JourneyDraft) {
  const { data } = await http.patch<JourneyDto>("/arrivee/journey/", { name: j.name, template: j.template ?? "standard", draft: { stages: j.stages, steps: j.steps } });
  return toState(data);
}

/** Families who start from now on get the saved draft. Refused, with the first problem, while a needed step or linked field is missing. */
export async function publishJourney() {
  const { data } = await http.post<JourneyDto>("/arrivee/journey/publish/");
  return toState(data);
}
