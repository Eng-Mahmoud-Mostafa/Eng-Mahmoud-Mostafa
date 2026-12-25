// Saves the public contribution calendar to data/contributions.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url);
const { login } = JSON.parse(readFileSync(new URL('config.json', root), 'utf8'));
const token = process.env.GITHUB_TOKEN || execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{
  totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}`;
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-cards' },
  body: JSON.stringify({ query, variables: { login } }),
  signal: AbortSignal.timeout(20000),
});
const json = await res.json();
if (!res.ok || json.errors || !json.data?.user) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors ?? json)}`);
const cal = json.data.user.contributionsCollection.contributionCalendar;
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const weeks = cal.weeks.map(w => w.contributionDays.map(d => [d.date, d.contributionCount, levels.indexOf(d.contributionLevel)]));
writeFileSync(new URL('data/contributions.json', root), JSON.stringify({ total: cal.totalContributions, weeks }));
console.log(`${cal.totalContributions} contributions, ${weeks.length} weeks`);
