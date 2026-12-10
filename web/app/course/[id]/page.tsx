import { notFound } from "next/navigation";

import { CourseView } from "@/components/course-view";
import { parseId } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id, "C");
  if (!id) notFound();
  return <CourseView id={id} />;
}
