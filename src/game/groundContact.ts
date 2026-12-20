// Field coordinates address tile indices. Caravan and archery coordinates
// already address a continuous ground point, so only the field adds half a cell.
export const groundY = (d: number, z = 0) => Math.round(d - z);
export const fieldFoot = (row: number, size: number) => groundY((row + .5) * size);
export const uprightFoot = { x: .5, y: 1 } as const;
