"use client";

import { JOURNEY_PATH } from "@/lib/setup-sections";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, Loading03Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { fieldGroup, fieldInput, Heading, primary, secondary, textButton } from "@/components/auth/ui";
import { zodRule } from "@/lib/form";
import { cn } from "@/lib/utils";
import { campusSchema, ROLES, schoolSchema, type Campus, type SchoolSetupInput } from "@/schemas/school.schema";
import { createSchool } from "@/services/auth.service";


const emptyCampus: Campus = { name: "", area: "" };
const problemLine = "mt-2 min-h-5 text-small text-error";

/** After the code is verified: step 1 the school, step 2 its campuses */
export function SchoolSetup({ setupToken }: { setupToken: string }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [serverError, setServerError] = useState<string>();
  const [removed, setRemoved] = useState<{ index: number; campus: Campus }>();
  const { register, handleSubmit, trigger, getValues, control, formState } = useForm<SchoolSetupInput>({
    defaultValues: { schoolName: "", city: "", name: "", role: "", campuses: [emptyCampus] },
  });
  const { errors, isSubmitting } = formState;
  const campuses = useFieldArray({ control, name: "campuses" });

  const field = (name: keyof typeof schoolSchema) =>
    register(name, {
      validate: zodRule(schoolSchema[name]),
      // Continue isn't a submit, so re-check by hand once a field has shown an error
      onChange: () => errors[name] && trigger(name),
    });

  const next = async () => {
    if (await trigger(["schoolName", "city", "name", "role"])) setStep(2);
  };

  const removeCampus = (index: number) => {
    setRemoved({ index, campus: getValues(`campuses.${index}`) });
    campuses.remove(index);
  };

  const undoRemove = () => {
    if (!removed) return;
    campuses.insert(removed.index, removed.campus);
    setRemoved(undefined);
  };

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    try {
      const campusList = values.campuses.map((campus) => ({ name: campus.name.trim(), area: campus.area.trim() }));
      await createSchool(setupToken, values.schoolName.trim(), values.city.trim(), campusList);
      // ponytail: your name and role aren't stored on the server yet; the set-up page loads the school
      router.push(JOURNEY_PATH);
    } catch (e) {
      setServerError((e as Error).message);
    }
  });

  if (step === 1) {
    const problem =
      errors.schoolName?.message ?? errors.city?.message ?? errors.name?.message ?? errors.role?.message;
    return (
      <>
        <Heading title="Tell us about your school">Step 1 of 2</Heading>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
          noValidate
          className="mt-8 flex w-full max-w-100 flex-col"
        >
          <div className={fieldGroup}>
            <div>
              <label htmlFor="schoolName" className="sr-only">School name</label>
              <input id="schoolName" autoComplete="organization" autoFocus placeholder="School name"
                aria-invalid={!!errors.schoolName} aria-describedby="school-problem" className={fieldInput}
                {...field("schoolName")} />
            </div>
            <div>
              <label htmlFor="city" className="sr-only">City</label>
              <input id="city" autoComplete="address-level2" placeholder="City"
                aria-invalid={!!errors.city} aria-describedby="school-problem" className={fieldInput}
                {...field("city")} />
            </div>
            <div>
              <label htmlFor="name" className="sr-only">Your name</label>
              <input id="name" autoComplete="name" placeholder="Your name"
                aria-invalid={!!errors.name} aria-describedby="school-problem" className={fieldInput}
                {...field("name")} />
            </div>
            <div className="relative">
              <label htmlFor="role" className="sr-only">Your role</label>
              <select id="role" aria-invalid={!!errors.role} aria-describedby="school-problem"
                className={cn(fieldInput, "appearance-none pr-12 invalid:text-fg-muted")} required
                {...field("role")}>
                <option value="" disabled>Your role</option>
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              <HugeiconsIcon icon={ArrowDown01Icon} aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-fg-muted" />
            </div>
          </div>

          <p id="school-problem" role="alert" className={problemLine}>{problem}</p>

          <button type="submit" className={cn(primary, "mt-4")}>Continue</button>
        </form>
      </>
    );
  }

  return (
    <>
      <Heading title="Add your campuses">Step 2 of 2. Add every campus your school runs.</Heading>
      <form onSubmit={onSubmit} noValidate className="mt-8 flex w-full max-w-100 flex-col gap-4">
        {campuses.fields.map((c, i) => {
          const err = errors.campuses?.[i];
          const problemId = `campus-${c.id}-problem`;
          return (
            <fieldset key={c.id} disabled={isSubmitting} aria-labelledby={`campus-${c.id}-title`} className="flex flex-col">
              <div className="mb-1 flex min-h-11 items-center justify-between">
                <span id={`campus-${c.id}-title`} className="text-small font-semibold text-fg">Campus {i + 1}</span>
                {campuses.fields.length > 1 && (
                  <button type="button" onClick={() => removeCampus(i)} className={cn(textButton, "text-small font-normal text-fg-muted")}>
                    Remove
                  </button>
                )}
              </div>
              <div className={fieldGroup}>
                <div>
                  <label htmlFor={`campus-${c.id}-name`} className="sr-only">Campus {i + 1} name</label>
                  <input id={`campus-${c.id}-name`} placeholder="Campus name"
                    aria-invalid={!!err?.name} aria-describedby={problemId} className={fieldInput}
                    {...register(`campuses.${i}.name`, { validate: zodRule(campusSchema.name) })} />
                </div>
                <div>
                  <label htmlFor={`campus-${c.id}-area`} className="sr-only">Campus {i + 1} area</label>
                  <input id={`campus-${c.id}-area`} placeholder="Area"
                    aria-invalid={!!err?.area} aria-describedby={problemId} className={fieldInput}
                    {...register(`campuses.${i}.area`, { validate: zodRule(campusSchema.area) })} />
                </div>
              </div>
              <p id={problemId} role="alert" className={problemLine}>
                {err?.name?.message ?? err?.area?.message}
              </p>
            </fieldset>
          );
        })}

        {removed && (
          <p role="status" className="flex flex-wrap items-center justify-center text-small text-fg-muted">
            {removed.campus.name.trim() || `Campus ${removed.index + 1}`} removed.
            <button type="button" onClick={undoRemove} className={textButton}>Undo</button>
          </p>
        )}

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            setRemoved(undefined);
            campuses.append(emptyCampus);
          }}
          className={secondary}
        >
          <HugeiconsIcon icon={PlusSignIcon} className="size-5" aria-hidden />
          Add another campus
        </button>

        <p role="alert" className={cn(problemLine, "mt-0 text-center")}>{serverError}</p>

        <div className="flex gap-3">
          <button type="button" onClick={() => setStep(1)} disabled={isSubmitting} className={secondary}>
            Back
          </button>
          <button type="submit" disabled={isSubmitting} className={cn(primary, "mt-0 flex-1")}>
            {isSubmitting && <HugeiconsIcon icon={Loading03Icon} className="size-5 animate-spin" aria-hidden />}
            {isSubmitting ? "Finishing setup…" : "Finish setup"}
          </button>
        </div>
      </form>
    </>
  );
}
