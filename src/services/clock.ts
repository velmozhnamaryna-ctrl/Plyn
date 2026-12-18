/** Current time. A module of its own so tests can control "now". */
export const clock = {
  now: (): Date => new Date(),
};
