// Builds the statistics cards from public GitHub data. Run by .github/workflows/profile.yml.
// Usage: GITHUB_TOKEN=... node scripts/cards.mjs <output folder>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LOGIN = process.env.PROFILE_LOGIN || "nguyentankhiem1610";
const TOKEN = process.env.GITHUB_TOKEN;
const OUT = process.argv[2] || "dist";
const headers = { authorization: `Bearer ${TOKEN}`, "user-agent": "profile-cards", accept: "application/vnd.github+json" };

async function graphql(query, variables = {}) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST", headers, body: JSON.stringify({ query, variables: { login: LOGIN, ...variables } }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body)}`);
  return body.data.user;
}

async function loadRepos() {
  const repos = [];
  let after = null;
  do {
    const { repositories: page } = await graphql(
      `query($login:String!,$after:String){user(login:$login){repositories(first:100,after:$after,ownerAffiliations:OWNER,privacy:PUBLIC){
        pageInfo{hasNextPage endCursor}
        nodes{nameWithOwner isFork stargazerCount forkCount languages(first:30,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}}}`,
      { after });
    repos.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return repos;
}

async function loadProfile() {
  const user = await graphql(`query($login:String!){user(login:$login){createdAt
    pullRequests{totalCount} merged:pullRequests(states:MERGED){totalCount} issues{totalCount}
    repositoryDiscussions{totalCount} answers:repositoryDiscussionComments(onlyAnswers:true){totalCount}
    repositoriesContributedTo(includeUserRepositories:true,contributionTypes:[COMMIT,PULL_REQUEST,ISSUE,PULL_REQUEST_REVIEW]){totalCount}}}`);
  let contributions = 0, reviews = 0;
  // contributionsCollection covers at most one year per request.
  for (let y = new Date(user.createdAt).getUTCFullYear(); y <= new Date().getUTCFullYear(); y++) {
    const { contributionsCollection: c } = await graphql(
      `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){
        totalPullRequestReviewContributions contributionCalendar{totalContributions}}}}`,
      { from: `${y}-01-01T00:00:00Z`, to: `${y}-12-31T23:59:59Z` });
    contributions += c.contributionCalendar.totalContributions;
    reviews += c.totalPullRequestReviewContributions;
  }
  return { ...user, contributions, reviews };
}

// GitHub answers 202 while it is still counting, so every repository is asked once per round.
// Returns null when any repository has no answer, so the card never shows a partial total.
async function loadLinesChanged(repos) {
  let total = 0;
  let waiting = repos.map((r) => r.nameWithOwner);
  for (let round = 0; round < 8 && waiting.length; round++) {
    if (round) await new Promise((r) => setTimeout(r, 10000));
    const answers = await Promise.all(waiting.map(async (name) => {
      const res = await fetch(`https://api.github.com/repos/${name}/stats/contributors`, { headers });
      if (res.status === 204) return { name, stats: [] };
      return { name, stats: res.status === 200 ? await res.json() : null };
    }));
    waiting = answers.filter((a) => !a.stats).map((a) => a.name);
    for (const { stats } of answers) {
      const mine = stats?.find((s) => s.author?.login?.toLowerCase() === LOGIN.toLowerCase());
      for (const week of mine?.weeks ?? []) total += week.a + week.d;
    }
  }
  if (waiting.length) console.log(`::warning::No line counts for ${waiting.join(", ")}`);
  return waiting.length ? null : total;
}

const themes = {
  dark: { bg: "#0d1117", line: "#30363d", text: "#f0f6fc", muted: "#9198a1", accent: "#ff6b8b" },
  light: { bg: "#ffffff", line: "#d1d9e0", text: "#1f2328", muted: "#59636e", accent: "#cf3a62" },
};
const W = 415, PAD = 22;
const num = (n) => n.toLocaleString("en-US");
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

const card = (title, height, body, c) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" role="img" aria-label="${esc(title)}">
<style>text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif;font-size:14px}</style>
<rect x=".5" y=".5" width="${W - 1}" height="${height - 1}" rx="8" fill="${c.bg}" stroke="${c.line}"/>
<text x="${PAD}" y="36" fill="${c.accent}" style="font-size:16px;font-weight:600">${esc(title)}</text>
${body}
</svg>
`;

const rowsCard = (title, rows, height, c) => card(title, height, rows.map(([label, value], i) => {
  const y = 68 + i * 27;
  return `<text x="${PAD}" y="${y}" fill="${c.muted}">${esc(label)}</text><text x="${W - PAD}" y="${y}" text-anchor="end" fill="${c.text}" style="font-weight:600;font-variant-numeric:tabular-nums">${esc(value)}</text>`;
}).join("\n"), c);

function languagesCard(title, langs, height, c) {
  const total = langs.reduce((sum, l) => sum + l.size, 0) || 1;
  const width = W - 2 * PAD;
  let x = PAD;
  const bar = langs.map((l) => {
    const w = (l.size / total) * width;
    const rect = `<rect x="${x.toFixed(2)}" y="54" width="${w.toFixed(2)}" height="10" fill="${l.color}"/>`;
    x += w;
    return rect;
  }).join("");
  const half = Math.ceil(langs.length / 2);
  const legend = langs.map((l, i) => {
    const lx = PAD + (i < half ? 0 : 192), y = 95 + (i % half) * 27;
    const share = (l.size / total) * 100;
    return `<circle cx="${lx + 5}" cy="${y - 5}" r="5" fill="${l.color}"/><text x="${lx + 18}" y="${y}" fill="${c.text}">${esc(l.name)} <tspan fill="${c.muted}">${share < 0.1 ? "&lt;0.1" : share.toFixed(1)}%</tspan></text>`;
  }).join("\n");
  return card(title, height, `<clipPath id="b"><rect x="${PAD}" y="54" width="${width}" height="10" rx="5"/></clipPath><g clip-path="url(#b)">${bar}</g>\n${legend}`, c);
}

function countLanguages(repos) {
  const byName = new Map();
  for (const { languages } of repos)
    for (const { size, node } of languages.edges) {
      const l = byName.get(node.name) ?? { name: node.name, color: node.color || "#8b949e", size: 0 };
      l.size += size;
      byName.set(node.name, l);
    }
  return [...byName.values()].sort((a, b) => b.size - a.size);
}

const repos = await loadRepos();
const own = repos.filter((r) => !r.isFork);
const profile = await loadProfile();
const lines = await loadLinesChanged(repos);
const languages = countLanguages(own);
const top = languages.slice(0, 7);
const rest = languages.slice(7).reduce((sum, l) => sum + l.size, 0);
if (rest) top.push({ name: "Other", color: "#8b949e", size: rest });

const prs = profile.pullRequests.totalCount, merged = profile.merged.totalCount;
const overview = [
  ["Stars", num(own.reduce((s, r) => s + r.stargazerCount, 0))],
  ["Forks", num(own.reduce((s, r) => s + r.forkCount, 0))],
  ["All-time contributions", num(profile.contributions)],
  ...(lines === null ? [] : [["Lines of code changed", num(lines)]]),
  ["Public repositories", num(repos.length)],
  ["Repositories with contributions", num(profile.repositoriesContributedTo.totalCount)],
];
const activity = [
  ["Pull requests opened", num(prs)],
  ["Pull requests merged", prs ? `${num(merged)} (${Math.round((merged / prs) * 100)}%)` : "0"],
  ["Pull requests reviewed", num(profile.reviews)],
  ["Issues opened", num(profile.issues.totalCount)],
  ["Discussions started", num(profile.repositoryDiscussions.totalCount)],
  ["Discussions answered", num(profile.answers.totalCount)],
];
const all = languages.slice(0, 20);
const allHeight = 95 + Math.ceil(all.length / 2) * 27;

mkdirSync(OUT, { recursive: true });
for (const [theme, c] of Object.entries(themes)) {
  const save = (name, svg) => writeFileSync(join(OUT, `${name}-${theme}.svg`), svg);
  save("overview", rowsCard("GitHub statistics", overview, 224, c));
  save("languages", languagesCard("Languages used (by file size)", top, 224, c));
  save("activity", rowsCard("Pull requests and discussions", activity, Math.max(224, allHeight), c));
  save("all-languages", languagesCard("All languages", all, Math.max(224, allHeight), c));
}
console.log(JSON.stringify({ overview, activity, languages: all.map((l) => l.name) }));
