// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SatchelPanel } from '../src/ui/SatchelPanel';
import { SOMA_SPECIMEN } from '../src/content/somaFieldwork';

it('shows equipment and custody, ignores retired materials and closes', () => {
  const onClose = vi.fn();
  const props = { onClose, satchel: { [SOMA_SPECIMEN]: 1, material_bamboo_cane: 4 } };
  const panel = render(<SatchelPanel {...props} open={false} />);
  expect(panel.container.textContent).toBe('');
  panel.rerender(<SatchelPanel {...props} open />);
  expect(screen.getByText(/Unlimited arrows/)).toBeTruthy();
  expect(screen.getByText(/Protected Soma/)).toBeTruthy();
  expect(screen.queryByText(/bamboo/i)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledOnce();
});
