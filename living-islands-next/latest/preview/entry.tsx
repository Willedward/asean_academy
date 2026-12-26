// Preview-only entry: mounts the Living Islands preview into the artifact page.
import "katex/dist/katex.min.css";
import { createRoot } from "react-dom/client";

import { LivingIslandsPreview } from "@/living-islands/preview/living-islands-preview";

const el = document.getElementById("li-root");
if (el) createRoot(el).render(<LivingIslandsPreview />);
