/**
 * Themes that are temporarily switched off. They stay in the registry so the
 * code keeps compiling, but they can't be picked, previewed or served.
 * Remove a slug from this set to bring the theme back.
 */
export const THEMES_UNDER_REPAIR = new Set<string>(['lota'])

export const isThemeUnderRepair = (slug: string) => THEMES_UNDER_REPAIR.has(slug)
