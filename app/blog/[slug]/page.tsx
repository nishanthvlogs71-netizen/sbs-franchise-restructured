import { notFound } from "next/navigation";

// Dynamic route for /blog/<slug>.
// The SBS website has no blog content yet, so every slug currently shows the
// custom 404 page (app/not-found.tsx). Replace notFound() with real post
// rendering when blog content is added.
export default function BlogPostPage() {
  notFound();
}
