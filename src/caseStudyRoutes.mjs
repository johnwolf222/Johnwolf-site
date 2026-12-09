// Canonical routes use approved content IDs, not artwork or display names.
export function caseStudyId(project, entries) {
  if (!project) return null;
  if (entries.some(item => item.id === project.id)) return project.id;
  const name = String(project.name || '').trim().toLowerCase();
  if (name === 'nurusa') return entries.some(item => item.id === 'nurush') ? 'nurush' : null;
  return entries.find(item => item.name.toLowerCase() === name)?.id || null;
}
export function readCaseRoute(href, entries) {
  const url = new URL(href);
  if (url.hash.startsWith('#work/')) {
    const id = url.hash.slice(6);
    if (id === 'all') return {name:'All case studies'};
    return entries.find(item => item.id === id) || null;
  }
  const legacy = url.searchParams.get('case-study');
  return legacy ? entries.find(item => item.id === legacy) || null : null;
}
export function caseRouteUrl(href, project, entries) {
  const url = new URL(href);
  url.searchParams.delete('case-study');
  url.hash = project ? 'work/' + (caseStudyId(project, entries) || 'all') : 'work';
  return url;
}
