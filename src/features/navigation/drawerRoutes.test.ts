import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { DRAWER_ROUTES } from './drawerRoutes';

function routeFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return routeFiles(full, `${prefix}${name}/`);
    if (!/\.tsx?$/.test(name) || name.startsWith('_')) return [];
    return [`${prefix}${name.replace(/(\.native|\.web)?\.tsx?$/, '')}`];
  });
}

describe('drawer routes', () => {
  it('declares every route file of app/(app)/(drawer)', () => {
    const dir = path.join(__dirname, '..', '..', '..', 'app', '(app)', '(drawer)');
    expect([...new Set(routeFiles(dir))].sort()).toEqual([...DRAWER_ROUTES].sort());
  });
});
