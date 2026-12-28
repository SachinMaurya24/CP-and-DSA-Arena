import fs from "node:fs";
import path from "node:path";

export interface BackendInfo {
  mode: "github" | "local";
  repo: string | null;
  branch: string;
}

interface GitHubConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const GITHUB_API = "https://api.github.com";

function getGitHubConfig(): GitHubConfig | null {
  const token = process.env.GITHUB_TOKEN?.trim();
  const owner = process.env.GITHUB_OWNER?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";

  if (!token || !owner || !repo) {
    return null;
  }
  return { token, owner, repo, branch };
}

export function getBackendInfo(): BackendInfo {
  const gh = getGitHubConfig();
  if (gh) {
    return {
      mode: "github",
      repo: `${gh.owner}/${gh.repo}`,
      branch: gh.branch,
    };
  }
  return {
    mode: "local",
    repo: null,
    branch: "local",
  };
}

async function ghFetch(
  gh: GitHubConfig,
  endpoint: string,
  init?: RequestInit
): Promise<Response> {
  const res = await fetch(`${GITHUB_API}${endpoint}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${gh.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "cp-leaderboard-backend/1.0",
      ...(init?.headers ?? {}),
    },
  });
  return res;
}

function readLocalJson<T>(fileName: string, fallback: T): T {
  try {
    const fullPath = path.join(DATA_DIR, fileName);
    if (!fs.existsSync(fullPath)) return fallback;
    const raw = fs.readFileSync(fullPath, "utf-8").trim();
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(fileName: string, data: unknown): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const targetPath = path.join(DATA_DIR, fileName);
  const tempPath = path.join(DATA_DIR, `.${fileName}.${Date.now()}.tmp`);
  const content = `${JSON.stringify(data, null, 2)}\n`;
  fs.writeFileSync(tempPath, content, "utf-8");
  fs.renameSync(tempPath, targetPath);
}

/**
 * Reads a JSON file from data/<fileName>.
 * In GitHub mode, fetches the latest committed version from the configured branch,
 * falling back to local disk if unavailable.
 */
export async function readDataJson<T>(fileName: string, fallback: T): Promise<T> {
  const gh = getGitHubConfig();
  if (!gh) {
    return readLocalJson(fileName, fallback);
  }

  try {
    const res = await ghFetch(
      gh,
      `/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/data/${encodeURIComponent(fileName)}?ref=${encodeURIComponent(gh.branch)}`,
      {
        headers: {
          Accept: "application/vnd.github.raw+json",
        },
      }
    );

    if (res.status === 404) {
      return readLocalJson(fileName, fallback);
    }
    if (!res.ok) {
      console.warn(`[storage] GitHub read failed for ${fileName} (${res.status}), falling back to local.`);
      return readLocalJson(fileName, fallback);
    }

    const text = await res.text();
    if (!text.trim()) return fallback;
    return JSON.parse(text) as T;
  } catch (err) {
    console.warn(`[storage] GitHub read error for ${fileName}, falling back to local:`, err);
    return readLocalJson(fileName, fallback);
  }
}

/**
 * Commits multiple data/*.json files in a single atomic Git commit via the GitHub Git Data API.
 * Retries once on fast-forward conflict.
 */
async function commitFilesToGitHub(
  gh: GitHubConfig,
  files: Record<string, unknown>,
  commitMessage: string
): Promise<void> {
  const repoBase = `/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}`;

  for (let attempt = 1; attempt <= 2; attempt++) {
    // 1. Get branch HEAD ref
    const refRes = await ghFetch(gh, `${repoBase}/git/ref/heads/${encodeURIComponent(gh.branch)}`);
    if (!refRes.ok) {
      throw new Error(`GitHub ref lookup failed (${refRes.status}): ${await refRes.text()}`);
    }
    const refData = (await refRes.json()) as { object: { sha: string } };
    const parentCommitSha = refData.object.sha;

    // 2. Get base commit tree SHA
    const commitRes = await ghFetch(gh, `${repoBase}/git/commits/${parentCommitSha}`);
    if (!commitRes.ok) {
      throw new Error(`GitHub commit lookup failed (${commitRes.status}): ${await commitRes.text()}`);
    }
    const commitData = (await commitRes.json()) as { tree: { sha: string } };
    const baseTreeSha = commitData.tree.sha;

    // 3. Create blobs for each file in parallel
    const entries = await Promise.all(
      Object.entries(files).map(async ([fileName, payload]) => {
        const content = `${JSON.stringify(payload, null, 2)}\n`;
        const blobRes = await ghFetch(gh, `${repoBase}/git/blobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, encoding: "utf-8" }),
        });
        if (!blobRes.ok) {
          throw new Error(`GitHub blob creation failed for ${fileName} (${blobRes.status})`);
        }
        const blobData = (await blobRes.json()) as { sha: string };
        return {
          path: `data/${fileName}`,
          mode: "100644" as const,
          type: "blob" as const,
          sha: blobData.sha,
        };
      })
    );

    // 4. Create new tree
    const treeRes = await ghFetch(gh, `${repoBase}/git/trees`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: entries,
      }),
    });
    if (!treeRes.ok) {
      throw new Error(`GitHub tree creation failed (${treeRes.status}): ${await treeRes.text()}`);
    }
    const treeData = (await treeRes.json()) as { sha: string };

    // 5. Create commit
    const newCommitRes = await ghFetch(gh, `${repoBase}/git/commits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: commitMessage,
        tree: treeData.sha,
        parents: [parentCommitSha],
      }),
    });
    if (!newCommitRes.ok) {
      throw new Error(`GitHub commit creation failed (${newCommitRes.status}): ${await newCommitRes.text()}`);
    }
    const newCommitData = (await newCommitRes.json()) as { sha: string };

    // 6. Fast-forward branch ref
    const updateRefRes = await ghFetch(
      gh,
      `${repoBase}/git/refs/heads/${encodeURIComponent(gh.branch)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sha: newCommitData.sha, force: false }),
      }
    );

    if (updateRefRes.ok) {
      return;
    }

    if (updateRefRes.status === 422 && attempt < 2) {
      continue;
    }
    throw new Error(`GitHub ref update failed (${updateRefRes.status}): ${await updateRefRes.text()}`);
  }
}

/**
 * Persists one or more data/*.json files.
 * - In GitHub mode: commits atomically to GitHub (and best-effort mirrors locally if writable).
 * - In local mode: writes atomically to data/*.json on disk.
 */
export async function writeDataFiles(
  files: Record<string, unknown>,
  commitMessage: string
): Promise<BackendInfo> {
  const gh = getGitHubConfig();

  if (gh) {
    await commitFilesToGitHub(gh, files, commitMessage);
    // Best-effort local mirror (ignored on read-only serverless filesystems like Vercel)
    for (const [fileName, payload] of Object.entries(files)) {
      try {
        writeLocalJson(fileName, payload);
      } catch {
        // Expected on read-only serverless FS
      }
    }
    return getBackendInfo();
  }

  for (const [fileName, payload] of Object.entries(files)) {
    writeLocalJson(fileName, payload);
  }
  return getBackendInfo();
}

/**
 * Optionally triggers the GitHub Actions sync workflow in the background.
 */
export async function triggerGitHubSyncWorkflow(): Promise<boolean> {
  const gh = getGitHubConfig();
  if (!gh) return false;
  try {
    const res = await ghFetch(
      gh,
      `/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/actions/workflows/sync-stats.yml/dispatches`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: gh.branch }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
