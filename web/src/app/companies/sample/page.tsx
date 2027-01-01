import { redirect } from "next/navigation";

// The old work check sample. Links sent after sales calls now open the sample brief.
export default function SamplePage() {
  redirect("/companies#brief");
}
