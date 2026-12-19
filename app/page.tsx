import { redirect } from "next/navigation";

// ponytail: no home screen yet, everyone starts at sign in
export default function Home() {
  redirect("/login");
}
