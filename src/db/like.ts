/** So that what someone types is matched as text, not as a pattern. */
export const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");
