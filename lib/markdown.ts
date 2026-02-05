/**
 * Markdown utilities for handling frontmatter and content
 */

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;

export interface MarkdownFile {
  frontmatter: string | null;
  body: string;
}

/**
 * Split a markdown file into frontmatter and body
 * Preserves frontmatter verbatim for round-tripping
 */
export function splitFrontmatter(content: string): MarkdownFile {
  const match = content.match(FRONTMATTER_REGEX);

  if (!match) {
    return {
      frontmatter: null,
      body: content,
    };
  }

  const frontmatter = match[1];
  const body = content.slice(match[0].length);

  return {
    frontmatter,
    body,
  };
}

/**
 * Join frontmatter and body back into a markdown file
 */
export function joinFrontmatter(
  frontmatter: string | null,
  body: string
): string {
  if (!frontmatter) {
    return body;
  }

  return `---\n${frontmatter}\n---\n\n${body}`;
}

/**
 * Parse frontmatter YAML to an object
 * This is a simple parser for basic frontmatter
 */
export function parseFrontmatter(
  frontmatter: string
): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  const lines = frontmatter.split("\n");

  let currentKey: string | null = null;
  let inArray = false;
  let arrayValues: string[] = [];

  for (const line of lines) {
    // Skip empty lines
    if (!line.trim()) continue;

    // Check if this is an array item
    if (inArray && line.match(/^\s+-\s+/)) {
      const value = line.replace(/^\s+-\s+/, "").trim();
      arrayValues.push(value);
      continue;
    }

    // If we were in an array, save it
    if (inArray && currentKey) {
      result[currentKey] = arrayValues;
      inArray = false;
      arrayValues = [];
    }

    // Check for key: value or key:
    const keyMatch = line.match(/^(\w+):\s*(.*)/);
    if (keyMatch) {
      currentKey = keyMatch[1];
      const value = keyMatch[2].trim();

      if (value) {
        // Simple string value
        result[currentKey] = value;
      } else {
        // Could be an array, check next lines
        inArray = true;
        arrayValues = [];
      }
    }
  }

  // Handle trailing array
  if (inArray && currentKey) {
    result[currentKey] = arrayValues;
  }

  return result;
}

/**
 * Normalize path to always start with / and use forward slashes
 */
export function normalizePath(path: string): string {
  // Convert backslashes to forward slashes
  let normalized = path.replace(/\\/g, "/");

  // Ensure it starts with /
  if (!normalized.startsWith("/")) {
    normalized = "/" + normalized;
  }

  // Remove trailing slashes
  normalized = normalized.replace(/\/+$/, "");

  return normalized;
}

/**
 * Get the directory part of a path
 */
export function dirname(path: string): string {
  const lastSlash = path.lastIndexOf("/");
  if (lastSlash <= 0) return "/";
  return path.slice(0, lastSlash);
}

/**
 * Get the filename part of a path
 */
export function basename(path: string): string {
  const lastSlash = path.lastIndexOf("/");
  return path.slice(lastSlash + 1);
}

/**
 * Get filename without extension
 */
export function basenameWithoutExt(path: string): string {
  const name = basename(path);
  const lastDot = name.lastIndexOf(".");
  if (lastDot === -1) return name;
  return name.slice(0, lastDot);
}
