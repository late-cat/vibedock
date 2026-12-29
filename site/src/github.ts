import { repoOf, safeUrl } from './format';

type Repo = { name: string; description: string | null; homepage: string | null; has_pages: boolean; html_url: string; owner: { login: string } };

/** What a public GitHub repository already says about a game, as the start of a listing. Nothing is sent but its name. */
export async function readRepo(link: string) {
  const repo = repoOf(link);
  if (!repo) throw new Error('Paste a link like https://github.com/you/your-game');
  const r = await fetch(`https://api.github.com/repos/${repo}`, { headers: { accept: 'application/vnd.github+json' } }).catch(() => null);
  if (r?.status === 404) throw new Error('GitHub does not know that repository, or it is private.');
  if (!r?.ok) throw new Error('GitHub did not answer. You can fill in the listing yourself.');
  return listingFrom(await r.json() as Repo);
}

export function listingFrom(repo: Repo) {
  const words = repo.name.replace(/[-_]+/g, ' ').trim();
  const pages = `https://${repo.owner.login.toLowerCase()}.github.io/${repo.name}/`;
  return {
    title: words.charAt(0).toUpperCase() + words.slice(1),
    about: repo.description ?? '',
    url: safeUrl(repo.homepage ?? '') ?? (repo.has_pages ? pages : ''),
    source: repo.html_url,
  };
}
