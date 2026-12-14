import { redirect } from "next/navigation";

// /dashboard rimanda a sua volta a login, creazione azienda o onboarding.
export default function HomePage() {
  redirect("/dashboard");
}
