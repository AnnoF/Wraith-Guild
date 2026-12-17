import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

// Le tutoriel vit dans docs/tutoriel/README.md (lisible aussi sur GitHub) ;
// les captures sont dans public/tutoriel/. On le rend ici côté serveur, en
// réécrivant les chemins d'images relatifs vers l'URL publique.
function loadTutorial(): string {
  const file = path.join(process.cwd(), "docs", "tutoriel", "README.md");
  const markdown = fs.readFileSync(file, "utf-8").replaceAll("../../public/tutoriel/", "/tutoriel/");
  const html = marked.parse(markdown, { gfm: true, async: false }) as string;
  // Ancres identiques à celles de GitHub, pour que le sommaire fonctionne.
  return html.replace(/<(h[23])>(.*?)<\/\1>/g, (_m, tag: string, inner: string) => {
    const id = inner
      .replace(/<[^>]+>/g, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s+/g, "-");
    return `<${tag} id="${id}">${inner}</${tag}>`;
  });
}

export default function AidePage() {
  return <article className="tutorial-content" dangerouslySetInnerHTML={{ __html: loadTutorial() }} />;
}
