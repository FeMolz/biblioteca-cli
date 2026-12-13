import { ERROR_MSG } from "../constants/errors.js";

export function parseInput(rawInput) {
  let trimmed = String(rawInput ?? "").trim();
  if (trimmed === '') return null;

  const firstSpaceIndex = trimmed.indexOf(" ");

  if (firstSpaceIndex === -1) {
    const command = trimmed.toUpperCase();

    return { command, args: [] };
  } else {
    const command = trimmed.slice(0, firstSpaceIndex).toUpperCase();
    
    const rawArgs = trimmed.slice(firstSpaceIndex + 1).trim();
    const args = rawArgs.split(",").map((item) => item.trim());

    if (args.includes("")) return { error: ERROR_MSG.EMPTY_ARG_IN_LIST };

    return { command, args };
  }
}