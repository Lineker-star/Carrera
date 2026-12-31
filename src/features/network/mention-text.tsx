import { Link } from "@/i18n/navigation";
import { splitMentions } from "@/lib/mentions";

/** Text of a post or comment, with mentions of public profiles as links. */
export function MentionText({
  text,
  handles,
}: {
  text: string;
  handles: readonly string[];
}) {
  return splitMentions(text, handles).map((p, i) =>
    p.handle ? (
      <Link
        key={i}
        href={`/u/${p.handle}`}
        className="font-medium text-brand-text hover:underline"
      >
        {p.text}
      </Link>
    ) : (
      p.text
    ),
  );
}
