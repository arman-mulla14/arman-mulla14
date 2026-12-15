import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const OUTPUT_PATH = path.join(__dirname, 'data', 'github.json');
const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const OVERVIEW_QUERY = `
query ProfileOverview($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      contributionYears
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
            weekday
          }
        }
      }
    }
  }
}
`;

const REPOS_QUERY = `
query ProfileRepos($login: String!, $after: String) {
  user(login: $login) {
    repositories(
      first: 100
      after: $after
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        stargazerCount
        forkCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const YEAR_COMMITS_QUERY = `
query YearContributions($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      restrictedContributionsCount
    }
  }
}
`;

async function graphqlRequest(token, query, variables) {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'arman-github-profile-cards'
    },
    body: JSON.stringify({ query, variables })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub GraphQL HTTP ${response.status}: ${text}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    const messages = payload.errors.map((err) => err.message).join('; ');
    throw new Error(`GitHub GraphQL error: ${messages}`);
  }

  return payload.data;
}

function mapContributionLevel(level) {
  switch (level) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    default:
      return 0;
  }
}

function computeStreaks(days) {
  if (!days.length) {
    return {
      currentStreak: { length: 0, startDate: null, endDate: null },
      longestStreak: { length: 0, startDate: null, endDate: null }
    };
  }

  let longest = { length: 0, startDate: null, endDate: null };
  let run = { length: 0, startDate: null, endDate: null };

  for (const day of days) {
    if (day.count > 0) {
      if (run.length === 0) {
        run = { length: 1, startDate: day.date, endDate: day.date };
      } else {
        run.length += 1;
        run.endDate = day.date;
      }
      if (run.length >= longest.length) {
        longest = { ...run };
      }
    } else {
      run = { length: 0, startDate: null, endDate: null };
    }
  }

  // Current streak: check up to today; allow today to be 0 if yesterday was active.
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx -= 1;
  }

  let currentLength = 0;
  let currentEnd = null;
  let currentStart = null;
  while (idx >= 0 && days[idx].count > 0) {
    if (currentEnd === null) {
      currentEnd = days[idx].date;
    }
    currentStart = days[idx].date;
    currentLength += 1;
    idx -= 1;
  }

  return {
    currentStreak: {
      length: currentLength,
      startDate: currentStart,
      endDate: currentEnd
    },
    longestStreak: longest
  };
}

async function fetchAllRepos(token, login) {
  const nodes = [];
  let after = null;
  let totalCount = 0;

  while (true) {
    const data = await graphqlRequest(token, REPOS_QUERY, { login, after });
    const repoConn = data.user?.repositories;
    if (!repoConn) break;
    totalCount = repoConn.totalCount;
    nodes.push(...(repoConn.nodes || []));
    if (!repoConn.pageInfo?.hasNextPage) break;
    after = repoConn.pageInfo.endCursor;
  }

  return { totalCount, nodes };
}

async function fetchTotalCommits(token, login, years, fallbackCommits) {
  if (!years?.length) return fallbackCommits;
  let sum = 0;
  for (const year of years) {
    const from = `${year}-01-01T00:00:00Z`;
    const to = `${year}-12-31T23:59:59Z`;
    const data = await graphqlRequest(token, YEAR_COMMITS_QUERY, { login, from, to });
    const cc = data.user?.contributionsCollection;
    if (cc) {
      sum += (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
    }
  }
  return Math.max(sum, fallbackCommits);
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN found; skipping GitHub API fetch (cards will use sample data if no cached data exists).');
    process.exit(0);
  }

  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const login = config.username;
  if (!login) {
    throw new Error('profile/config.json is missing "username".');
  }

  console.log(`Fetching public GitHub GraphQL data for "${login}"...`);
  const overviewData = await graphqlRequest(token, OVERVIEW_QUERY, { login });
  const user = overviewData.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" was not found.`);
  }

  const cc = user.contributionsCollection;
  const fallbackCommits = (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
  const [reposResult, totalCommits] = await Promise.all([
    fetchAllRepos(token, login),
    fetchTotalCommits(token, login, cc.contributionYears || [], fallbackCommits)
  ]);

  let totalStars = 0;
  const languageSizes = new Map();

  for (const repo of reposResult.nodes) {
    totalStars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const langName = edge.node?.name;
      if (!langName) continue;
      const prev = languageSizes.get(langName) || { name: langName, size: 0, color: edge.node.color || null };
      prev.size += edge.size || 0;
      languageSizes.set(langName, prev);
    }
  }

  const languages = Array.from(languageSizes.values())
    .filter((entry) => entry.size > 0)
    .sort((a, b) => b.size - a.size);

  const weeks = (cc.contributionCalendar?.weeks || []).map((week) =>
    (week.contributionDays || []).map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: mapContributionLevel(day.contributionLevel),
      weekday: day.weekday
    }))
  );

  const flatDays = weeks.flat();
  const streaks = computeStreaks(flatDays);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    followers: user.followers?.totalCount ?? 0,
    stats: {
      commits: totalCommits,
      prs: user.pullRequests?.totalCount ?? cc.totalPullRequestContributions ?? 0,
      issues: user.issues?.totalCount ?? cc.totalIssueContributions ?? 0,
      stars: totalStars,
      repos: reposResult.totalCount
    },
    languages,
    calendar: {
      totalContributions: cc.contributionCalendar?.totalContributions ?? 0,
      weeks,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak
    }
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data to ${path.relative(ROOT_DIR, OUTPUT_PATH)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
