export const g = (name, from, to, body) => ({ name, from, to, body });
export const m = (name, slug, group, gens, extra = {}) => ({ name, slug, group, gens, ...extra });
