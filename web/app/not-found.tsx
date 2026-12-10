import Link from "next/link";

import { PageHead } from "@/components/board";

export default function NotFound() {
  return (
    <PageHead title="Nothing chalked here" kicker="404">
      This part of the board is blank. <Link className="link" href="/courses">All courses</Link> lists every course.
    </PageHead>
  );
}
