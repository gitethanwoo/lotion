import { simpleGit, SimpleGit, CloneOptions } from "simple-git";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { randomUUID } from "crypto";

/**
 * Git operations for Lotion
 * All operations are performed in temporary directories
 */

export interface CloneResult {
  localPath: string;
  headSha: string;
}

export interface FileContent {
  path: string;
  content: string;
}

/**
 * Create a temporary directory for git operations
 */
async function createTempDir(): Promise<string> {
  const tmpBase = os.tmpdir();
  const dirName = `lotion-${randomUUID()}`;
  const dirPath = path.join(tmpBase, dirName);
  await fs.mkdir(dirPath, { recursive: true });
  return dirPath;
}

/**
 * Clean up a temporary directory
 */
export async function cleanupTempDir(dirPath: string): Promise<void> {
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Build authenticated remote URL
 */
function buildAuthUrl(remoteUrl: string, token: string): string {
  // Convert https://github.com/user/repo to https://oauth2:token@github.com/user/repo
  const url = new URL(remoteUrl);
  url.username = "oauth2";
  url.password = token;
  return url.toString();
}

/**
 * Clone a repository (shallow, single branch)
 */
export async function cloneRepo(
  remoteUrl: string,
  token: string,
  branch: string = "main"
): Promise<CloneResult> {
  const localPath = await createTempDir();
  const authUrl = buildAuthUrl(remoteUrl, token);

  const git = simpleGit();

  const cloneOptions: CloneOptions = {
    "--depth": 1,
    "--single-branch": null,
    "--branch": branch,
  };

  await git.clone(authUrl, localPath, cloneOptions);

  const repoGit = simpleGit(localPath);
  const headSha = await repoGit.revparse(["HEAD"]);

  return {
    localPath,
    headSha: headSha.trim(),
  };
}

/**
 * Get the current HEAD SHA
 */
export async function getHeadSha(localPath: string): Promise<string> {
  const git = simpleGit(localPath);
  const sha = await git.revparse(["HEAD"]);
  return sha.trim();
}

/**
 * Get the remote HEAD SHA without cloning
 */
export async function getRemoteHeadSha(
  remoteUrl: string,
  token: string,
  branch: string = "main"
): Promise<string> {
  const authUrl = buildAuthUrl(remoteUrl, token);
  const git = simpleGit();

  const result = await git.listRemote(["--refs", authUrl, `refs/heads/${branch}`]);
  const match = result.match(/^([a-f0-9]+)/);
  if (!match) {
    throw new Error(`Could not find branch ${branch}`);
  }
  return match[1];
}

/**
 * Find all markdown files in a repository
 */
export async function findMarkdownFiles(localPath: string): Promise<string[]> {
  const files: string[] = [];

  async function walk(dir: string, relativePath: string = ""): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = path.join(relativePath, entry.name);

      // Skip hidden directories and node_modules
      if (entry.name.startsWith(".") || entry.name === "node_modules") {
        continue;
      }

      if (entry.isDirectory()) {
        await walk(fullPath, relPath);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        // Normalize path to use forward slashes and start with /
        const normalizedPath = "/" + relPath.replace(/\\/g, "/");
        files.push(normalizedPath);
      }
    }
  }

  await walk(localPath);
  return files;
}

/**
 * Read a file from the repository
 */
export async function readFile(
  localPath: string,
  filePath: string
): Promise<string> {
  // Remove leading slash for joining
  const relativePath = filePath.startsWith("/") ? filePath.slice(1) : filePath;
  const fullPath = path.join(localPath, relativePath);
  return fs.readFile(fullPath, "utf-8");
}

/**
 * Write a file to the repository
 */
export async function writeFile(
  localPath: string,
  filePath: string,
  content: string
): Promise<void> {
  const relativePath = filePath.startsWith("/") ? filePath.slice(1) : filePath;
  const fullPath = path.join(localPath, relativePath);

  // Ensure directory exists
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, "utf-8");
}

/**
 * Delete a file from the repository
 */
export async function deleteFile(
  localPath: string,
  filePath: string
): Promise<void> {
  const relativePath = filePath.startsWith("/") ? filePath.slice(1) : filePath;
  const fullPath = path.join(localPath, relativePath);
  await fs.unlink(fullPath);
}

/**
 * Pull latest changes (fetch + reset for serverless where we clone fresh)
 */
export async function pullRepo(localPath: string): Promise<string> {
  const git = simpleGit(localPath);
  await git.pull();
  return getHeadSha(localPath);
}

/**
 * Commit and push changes
 */
export async function commitAndPush(
  localPath: string,
  token: string,
  message: string,
  files: string[]
): Promise<string> {
  const git = simpleGit(localPath);

  // Add specified files
  for (const file of files) {
    const relativePath = file.startsWith("/") ? file.slice(1) : file;
    await git.add(relativePath);
  }

  // Check if there are changes to commit
  const status = await git.status();
  if (status.staged.length === 0) {
    return getHeadSha(localPath);
  }

  // Commit
  await git.commit(message);

  // Get remote URL and add token
  const remotes = await git.getRemotes(true);
  const origin = remotes.find((r) => r.name === "origin");
  if (!origin?.refs.push) {
    throw new Error("No origin remote found");
  }

  // Push with token auth
  const authUrl = buildAuthUrl(origin.refs.push, token);
  await git.push(authUrl);

  return getHeadSha(localPath);
}

/**
 * Check if remote has moved (for conflict detection)
 */
export async function hasRemoteMoved(
  remoteUrl: string,
  token: string,
  lastKnownSha: string,
  branch: string = "main"
): Promise<boolean> {
  const currentSha = await getRemoteHeadSha(remoteUrl, token, branch);
  return currentSha !== lastKnownSha;
}
