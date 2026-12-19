import { redirect } from "next/navigation";
import { JOURNEY_PATH } from "@/lib/setup-sections";

// The admissions team starts at the journey builder
export default function AdmissionHome() {
  redirect(JOURNEY_PATH);
}
